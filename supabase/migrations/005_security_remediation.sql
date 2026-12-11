-- ============================================================================
-- Migración 005: Remediación Crítica de Ciberseguridad (Auditoría iCLOM)
--   1. Auditoría forense con IP + bloqueo de descarga directa en Storage
--   2. MFA obligatorio (TOTP AAL2) para roles directivos (owner, partner)
--   3. Revocación inmediata de sesiones y refresh tokens al desactivar usuario
--   4. Invitaciones de un solo uso, caducidad estricta 48h y vínculo por email
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. AUDITORÍA DE DOCUMENTOS CON IP Y BLOQUEO DE STORAGE DIRECTO
-- ----------------------------------------------------------------------------
ALTER TABLE public.document_access_logs
  ADD COLUMN IF NOT EXISTS client_ip text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS user_agent text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS delivery_mode text NOT NULL DEFAULT 'server_watermarked_pdf';

-- Bloquear lectura directa de objetos en los buckets confidenciales por clientes autenticados:
-- Todo PDF debe entregarse exclusivamente vía Edge Function `vault-signed-url` con marca de agua en servidor.
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND cmd IN ('SELECT', 'ALL')
      AND (
        qual ILIKE '%vault-negotiation%'
        OR qual ILIKE '%vault-legal%'
        OR qual ILIKE '%vault-engineering%'
        OR qual ILIKE '%vault-rd%'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

-- Política explícita restrictiva: ningún usuario autenticado puede descargar directamente archivos limpios
-- de los buckets vault-*; únicamente service_role (Edge Functions) puede leer los binarios originales.
DROP POLICY IF EXISTS vault_deny_direct_client_read ON storage.objects;
CREATE POLICY vault_deny_direct_client_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id NOT IN ('vault-negotiation', 'vault-legal', 'vault-engineering', 'vault-rd')
  );

-- ----------------------------------------------------------------------------
-- 2. MFA OBLIGATORIO PARA ROLES DIRECTIVOS Y REVOCACIÓN INMEDIATA DE SESIONES
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS mfa_enforced boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS mfa_enrolled_at timestamptz,
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz;

UPDATE public.profiles
SET mfa_enforced = true
WHERE role IN ('owner', 'partner');

-- Asegurar que cualquier owner o partner tenga mfa_enforced = true automáticamente
CREATE OR REPLACE FUNCTION public.enforce_executive_mfa_flag()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IN ('owner', 'partner') THEN
    NEW.mfa_enforced := true;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_executive_mfa_flag ON public.profiles;
CREATE TRIGGER trg_enforce_executive_mfa_flag
  BEFORE INSERT OR UPDATE OF role ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_executive_mfa_flag();

-- Función auxiliar para validar AAL2 en políticas RLS cuando el directivo ya tiene TOTP verificado
CREATE OR REPLACE FUNCTION public.has_valid_mfa_session()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN false
    WHEN EXISTS (
      SELECT 1
      FROM public.profiles p
      JOIN auth.mfa_factors f ON f.user_id = p.id AND f.status = 'verified' AND f.factor_type = 'totp'
      WHERE p.id = auth.uid() AND p.mfa_enforced = true
    ) THEN COALESCE(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    ELSE true
  END;
$$;

-- Función privilegiada para purgar todas las sesiones y refresh tokens de un usuario revocado
CREATE OR REPLACE FUNCTION public.revoke_user_sessions(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  DELETE FROM auth.refresh_tokens WHERE user_id::text = p_user_id::text;
  DELETE FROM auth.sessions WHERE user_id = p_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.revoke_user_sessions(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_user_sessions(uuid) TO service_role;

-- Trigger de seguridad en profiles: si is_active cambia de true -> false,
-- registra revoked_at y elimina inmediatamente sesiones y refresh tokens en auth.*
CREATE OR REPLACE FUNCTION public.on_profile_deactivated_revoke_sessions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF OLD.is_active = true AND NEW.is_active = false THEN
    NEW.revoked_at := now();
    PERFORM public.revoke_user_sessions(NEW.id);
  ELSIF OLD.is_active = false AND NEW.is_active = true THEN
    NEW.revoked_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profile_deactivated_revoke_sessions ON public.profiles;
CREATE TRIGGER trg_profile_deactivated_revoke_sessions
  BEFORE UPDATE OF is_active ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.on_profile_deactivated_revoke_sessions();

-- Tabla inmutable de auditoría de eventos de seguridad (revocaciones, MFA, invitaciones)
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  client_ip text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_time
  ON public.security_audit_logs (created_at DESC);

ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS security_audit_logs_select_owner ON public.security_audit_logs;
CREATE POLICY security_audit_logs_select_owner ON public.security_audit_logs
  FOR SELECT TO authenticated
  USING (public.current_user_role() = 'owner');

DROP TRIGGER IF EXISTS trg_security_audit_logs_immutable ON public.security_audit_logs;
CREATE TRIGGER trg_security_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.security_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_mutation();

-- ----------------------------------------------------------------------------
-- 3. ENDURECIMIENTO DE INVITACIONES: UN SOLO USO, 48 HORAS, LIGADO AL EMAIL
-- ----------------------------------------------------------------------------
ALTER TABLE public.invitations
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '48 hours'),
  ADD COLUMN IF NOT EXISTS consumed_at timestamptz,
  ADD COLUMN IF NOT EXISTS consumed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Normalizar correos existentes a minúsculas sin espacios
UPDATE public.invitations
SET email = lower(btrim(email))
WHERE email <> lower(btrim(email));

-- Restricción: correo siempre normalizado en minúsculas
DO $$ BEGIN
  ALTER TABLE public.invitations
    ADD CONSTRAINT chk_invitations_email_normalized
    CHECK (email = lower(btrim(email)));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Restricción para nuevas invitaciones: caducidad máxima estricta de 48 horas
DO $$ BEGIN
  ALTER TABLE public.invitations
    ADD CONSTRAINT chk_invitations_max_48h
    CHECK (expires_at <= created_at + interval '48 hours' + interval '1 minute') NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Evitar múltiples invitaciones pendientes simultáneas para el mismo correo
CREATE UNIQUE INDEX IF NOT EXISTS idx_invitations_unique_pending_email
  ON public.invitations (lower(email))
  WHERE status = 'pending';

-- Endurecer permisos EXECUTE
REVOKE EXECUTE ON FUNCTION public.has_valid_mfa_session() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_valid_mfa_session() TO authenticated, service_role;
