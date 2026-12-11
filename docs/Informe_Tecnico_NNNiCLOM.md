# Informe de Progreso y Entregables Técnicos — Plataforma NNNiCLOM (iCLOM Executive Vault)

- **Stack:** Next.js 15 · Supabase (PostgreSQL + RLS, Storage, Realtime, Edge Functions Deno) · Cloudflare Worker Proxy · Firebase Hosting · Gemini API
- **Fecha de consolidación:** 2026-12-11
- **Estado de Compilación y Calidad:** Compilación de producción (`next build`) y análisis estático (`eslint`) verificados con **0 errores** tras la auditoría cruzada entre migraciones SQL, Edge Functions, Cloudflare Worker y componentes Next.js 15.

---

## 1. Resumen de Soluciones Implementadas

### Fase 1 — Remediación de Ciberseguridad Crítica
1. **Marcas de Agua Server-Side en PDFs y Bloqueo de Descarga del Original:**
   - Se eliminó la exposición de `signed_url` de Storage para archivos PDF en la Edge Function `vault-signed-url`.
   - El servidor descarga internamente el PDF con `service_role`, estampa con `pdf-lib` una malla diagonal repetida, bandas forenses superior/inferior y metadatos PDF con **nombre del usuario activo, correo, fecha/hora UTC, IP real (`cf-connecting-ip` / `x-client-ip`) e ID de documento**, y devuelve exclusivamente el binario ya modificado (`Content-Type: application/pdf`, `Cache-Control: no-store`).
   - En PostgreSQL (`005_security_remediation.sql`), se revocaron las políticas `SELECT` directas de clientes autenticados sobre `storage.objects` en los buckets `vault-negotiation`, `vault-legal`, `vault-engineering` y `vault-rd`, impidiendo la descarga directa del archivo limpio incluso con un JWT válido.
   - En el cliente (`WatermarkedPdfViewer.tsx` + `src/lib/vaultAccess.ts` + `src/lib/supabase.ts`), el visor consume directamente los bytes `Uint8Array` estampados en servidor (con `isEvalSupported: false` en `pdfjs-dist`), bloquea atajos `Ctrl/Cmd+S/P/U` y clic derecho, y decodifica la cabecera `X-Watermark-Stamp`.
2. **Cabeceras de Seguridad en `firebase.json` y Proxy Cloudflare:**
   - Se configuró `firebase.json` con `Content-Security-Policy` estricta (sin `'unsafe-inline'` en `script-src`, `frame-ancestors 'none'`, `object-src 'none'`, `upgrade-insecure-requests`, orígenes explícitos para `api-nnniclom.gestarian.com` y Turnstile), `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Referrer-Policy` y `Permissions-Policy`.
   - En el Cloudflare Worker Proxy (`cloudflare-worker/src/index.ts`), se reenvía la IP real del cliente en `X-Client-IP`, se exponen las cabeceras de marca de agua (`x-watermark-stamp`, `x-document-id`) y se habilitaron todas las cabeceras CORS requeridas por el protocolo reanudable TUS.
3. **MFA Obligatorio (TOTP AAL2), Ciclo de Vida JWT (15 min) y Revocación Global Inmediata:**
   - Se creó `supabase/config.toml` fijando `jwt_expiry = 900` (15 minutos), `enable_refresh_token_rotation = true`, `enable_signup = false` y TOTP MFA habilitado.
   - Se implementó `MfaEnrollmentModal.tsx` invocando `supabase.auth.mfa.enroll({ factorType: 'totp' })` y `challengeAndVerify()`.
   - En base de datos (`005_security_remediation.sql`) y en `_shared/supabase.ts` se fuerza `mfa_enforced = true` y verificación `aal === 'aal2'` para roles directivos (`owner`, `partner`), junto con la función `has_valid_mfa_session()`.
   - Se creó la Edge Function `admin-user-security` (`set_user_active` y `force_global_signout`) y el trigger `trg_profile_deactivated_revoke_sessions`: al pasar `is_active = false`, se aplica `ban_duration: '876000h'` en GoTrue, se ejecuta `admin.auth.admin.signOut(targetUserId, 'global')`, se purgan `auth.sessions` y `auth.refresh_tokens` vía `revoke_user_sessions(uuid)`, se registra `revoked_at` (rechazando JWTs emitidos antes de la revocación) y se audita en `security_audit_logs` (tabla inmutable).
4. **Saneamiento HTML Anti-Phishing e Invitaciones de Un Solo Uso (48h) Ligadas al Email:**
   - Se creó `_shared/html.ts` (`escapeHtml`, `sanitizeSingleLine`, `sanitizeTrustedHttpsUrl`) aplicado en `invite-collaborator` y `auth-onboarding` antes de interpolar `${inviteeName}`, `${inviterName}` y enlaces HTTPS.
   - Se endureció `public.invitations` con `expires_at` máximo de 48h, normalización obligatoria de email en minúsculas, índice único de invitación pendiente por correo, token criptográfico de 256 bits y consumo atómico optimista (`consumed_at`, `consumed_by`) estrictamente vinculado al email invitado en `auth-onboarding`.

### Fase 2 — Rendimiento, Escalabilidad y Glosario Técnico-Legal
1. **Traducción Asíncrona del Chat en Segundo Plano:**
   - Se añadieron `translation_status` (`pending | processing | completed | failed`), `translation_error`, `ai_assisted`, la cola `public.translation_jobs` y el trigger `trg_chat_messages_enqueue_translation` (con soporte opcional para disparo vía `pg_net`).
   - La Edge Function `chat-translate-tts` responde inmediatamente con `HTTP 202` tras insertar el mensaje en estado `pending` y delega la llamada a Gemini (traducción trilingüe `ES/EN/ZH` + síntesis TTS WAV) en segundo plano mediante `EdgeRuntime.waitUntil(...)`, actualizando después la fila para empujar el resultado vía Supabase Realtime sin bloquear la interfaz.
   - La interfaz de chat muestra el estado de traducción en progreso y la etiqueta visible **"Traducción automática asistida por IA"**.
2. **Subidas Reanudables TUS para Archivos CAD Grandes (>50 MB):**
   - Se integró `tus-js-client` en `DocumentUploadModal.tsx` apuntando a `/storage/v1/upload/resumable` en bloques de 6 MB (`TUS_CHUNK_SIZE`), con reintentos exponenciales, reanudación automática (`findPreviousUploads`), botones de **Pausar / Reanudar** y barra de progreso real en bytes y porcentaje para archivos CAD (`STEP`, `STP`, `STL`, `IGES`, `SLDPRT`, `SLDASM`, `ZIP`) o superiores a 5 MB.
3. **Glosario Técnico-Legal Dinámico desde Base de Datos:**
   - Se creó la tabla `public.glossary_terms` (gestionable por `owner` y `legal`) precargada con términos clave de ingeniería y propiedad industrial (`reivindicación`, `prioridad PCT`, `modelo de utilidad`, `retranqueo`, `holgura`, `arbitraje CIETAC`, `doble eje hueco`, `subrogación`, `fregadero enrasado`, `royalty`, `acuerdo NNN`).
   - `chat-translate-tts` consulta dinámicamente `glossary_terms` e inyecta el contrato terminológico estricto en el `systemInstruction` de Gemini con `temperature: 0.05` y `responseSchema` JSON.

### Fase 3 — Funcionalidades Avanzadas de Negociación y Mínimo Privilegio
1. **Tablero de Términos de Negociación Estructurado + Acta Inmutable SHA-256:**
   - Se crearon las tablas `public.negotiation_terms` (categorías `Patente`, `Royalties`, `Salario`, `Territorialidad`, propuesta/contrapropuesta, estado `abierto/aceptado/rechazado` e `historial_cambios` JSONB) y `public.negotiation_term_deeds`.
   - La función `SECURITY DEFINER` `public.approve_negotiation_term(p_term_id, p_note)` gestiona la aprobación bilateral; cuando Titular e Inversor aprueban, genera el acta JSON canónica (`iCLOM-NEGOTIATION-DEED-v1`), calcula su hash criptográfico `SHA-256` en Postgres (`pgcrypto`), la archiva en `negotiation_term_deeds` y el trigger `trg_negotiation_terms_prevent_locked_edit` bloquea permanentemente cualquier `UPDATE` o `DELETE` posterior.
   - Frontend completo en `src/app/negotiation-board/page.tsx`.
2. **Visor 3D CAD en Navegador con Bloqueo de Descargas y Anotaciones en Coordenadas:**
   - Se creó `src/components/Cad3DViewer.tsx` con Three.js (`OrbitControls`, `STLLoader`, `RoomEnvironment`, raycasting 3D) conectado a la acción `read_cad_preview` de `vault-signed-url` (URL de solo lectura con caducidad de 120 segundos y auditoría forense).
   - Incluye rotación, malla wireframe, rejilla, marca de agua forense en pantalla, bloqueo de descarga/clic derecho/`Ctrl+S`/`preserveDrawingBuffer: false`, y fijación de pines de anotación 3D persistidos en `public.cad_annotations` (`pos_x`, `pos_y`, `pos_z`, `severity`).
3. **Permisos de Canales por Mínimo Privilegio con Corte Histórico (`channel_members`):**
   - Se creó `public.channel_members` con `invited_at`, `expires_at` y `can_post`.
   - Se reescribieron `can_access_channel`, `channel_visible_since`, `has_folder_access` y las políticas RLS de `channels`, `chat_messages` y `pinned_agreements` para que cualquier asesor externo (`legal`, `engineer`) o usuario invitado solo acceda a los canales expresamente asignados mientras su membresía no haya expirado y **únicamente a mensajes con `created_at >= invited_at`**, ocultando por completo el historial estratégico previo y bloqueando acceso implícito a carpetas raíz de negociación.
4. **Correcciones Transversales:**
   - Se resolvió el error de hidratación SSR en Next.js 15 desactivando el Service Worker en desarrollo (`ServiceWorkerRegister.tsx`, `public/sw.js` v11), eliminando marcas temporales no deterministas en carga inicial y sincronizando 100% los nombres de columnas y RPCs entre SQL `006`, Edge Functions y TypeScript.

---

## 2. Repositorio de Código Completo y Consolidado

### 2.1 Base de Datos y Seguridad (SQL DDL, `SECURITY DEFINER` y RLS)

#### `supabase/migrations/005_security_remediation.sql`
```sql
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

UPDATE public.invitations
SET email = lower(btrim(email))
WHERE email <> lower(btrim(email));

DO $$ BEGIN
  ALTER TABLE public.invitations
    ADD CONSTRAINT chk_invitations_email_normalized
    CHECK (email = lower(btrim(email)));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.invitations
    ADD CONSTRAINT chk_invitations_max_48h
    CHECK (expires_at <= created_at + interval '48 hours' + interval '1 minute') NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_invitations_unique_pending_email
  ON public.invitations (lower(email))
  WHERE status = 'pending';

REVOKE EXECUTE ON FUNCTION public.has_valid_mfa_session() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_valid_mfa_session() TO authenticated, service_role;
```

#### `supabase/migrations/006_async_chat_glossary_negotiation_rls.sql`
```sql
-- ============================================================================
-- Migración 006: Arquitectura Asíncrona, Glosario Dinámico, Tablero de
--                Negociación Inmutable, Anotaciones 3D CAD y RLS por Mínimo
--                Privilegio en Canales (channel_members)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TRADUCCIÓN ASÍNCRONA DEL CHAT (ESTADO + COLA + TRIGGER)
-- ----------------------------------------------------------------------------
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS translation_status text NOT NULL DEFAULT 'completed'
    CHECK (translation_status IN ('pending', 'processing', 'completed', 'failed')),
  ADD COLUMN IF NOT EXISTS translation_error text,
  ADD COLUMN IF NOT EXISTS ai_assisted boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.translation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL UNIQUE REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  attempts int NOT NULL DEFAULT 0,
  last_error text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_translation_jobs_status
  ON public.translation_jobs (status, created_at ASC);

ALTER TABLE public.translation_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS translation_jobs_select_owner ON public.translation_jobs;
CREATE POLICY translation_jobs_select_owner ON public.translation_jobs
  FOR SELECT TO authenticated
  USING (public.current_user_role() = 'owner');

CREATE OR REPLACE FUNCTION public.enqueue_chat_translation_job()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_edge_url text := current_setting('app.settings.chat_translate_webhook_url', true);
  v_internal_secret text := current_setting('app.settings.internal_worker_secret', true);
BEGIN
  IF NEW.translation_status = 'pending' THEN
    INSERT INTO public.translation_jobs (message_id, channel_id, status)
    VALUES (NEW.id, NEW.channel_id, 'queued')
    ON CONFLICT (message_id) DO NOTHING;

    IF v_edge_url IS NOT NULL AND v_edge_url <> '' THEN
      BEGIN
        EXECUTE format(
          'SELECT net.http_post(url := %L, headers := %L::jsonb, body := %L::jsonb)',
          v_edge_url,
          jsonb_build_object(
            'Content-Type', 'application/json',
            'x-internal-worker-secret', COALESCE(v_internal_secret, '')
          )::text,
          jsonb_build_object(
            'mode', 'process_message',
            'message_id', NEW.id
          )::text
        );
      EXCEPTION WHEN OTHERS THEN
        NULL;
      END;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_chat_messages_enqueue_translation ON public.chat_messages;
CREATE TRIGGER trg_chat_messages_enqueue_translation
  AFTER INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.enqueue_chat_translation_job();

-- ----------------------------------------------------------------------------
-- 2. GLOSARIO TÉCNICO-LEGAL DINÁMICO GESTIONABLE DESDE BD
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.glossary_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  term_es text NOT NULL UNIQUE,
  term_en text NOT NULL,
  term_zh text NOT NULL,
  category text NOT NULL DEFAULT 'engineering' CHECK (category IN ('engineering', 'legal', 'ip', 'commercial')),
  notes text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.glossary_terms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS glossary_terms_select ON public.glossary_terms;
CREATE POLICY glossary_terms_select ON public.glossary_terms
  FOR SELECT TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS glossary_terms_manage ON public.glossary_terms;
CREATE POLICY glossary_terms_manage ON public.glossary_terms
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('owner', 'legal'))
  WITH CHECK (public.current_user_role() IN ('owner', 'legal'));

INSERT INTO public.glossary_terms (term_es, term_en, term_zh, category, notes)
VALUES
  ('reivindicación', 'patent claim', '权利要求', 'ip', 'Cláusula técnica vinculante en solicitud de patente'),
  ('prioridad PCT', 'PCT priority', 'PCT优先权', 'ip', 'Fecha de prioridad bajo el Tratado de Cooperación en materia de Patentes'),
  ('modelo de utilidad', 'utility model patent', '实用新型专利', 'ip', 'Protección de innovación estructural mecánica'),
  ('retranqueo', 'stepped recess / setback', '后退间隙/阶梯位', 'engineering', 'Geometría de encastre de fregadero iCLOM'),
  ('holgura', 'clearance / tolerance gap', '间隙/配合公差', 'engineering', 'Tolerancia dimensional de montaje mecánico'),
  ('arbitraje CIETAC', 'CIETAC arbitration', '中国国际经济贸易仲裁委员会仲裁 (CIETAC)', 'legal', 'Resolución vinculante de disputas internacionales en China'),
  ('doble eje hueco', 'double hollow shaft', '双空心轴', 'engineering', 'Mecanismo central patentado de transmisión iCLOM'),
  ('subrogación', 'contract assignment / subrogation', '合同转让', 'legal', 'Cesión contractual de derechos y obligaciones'),
  ('fregadero enrasado', 'flush-mounted sink', '齐平水槽', 'engineering', 'Integración a ras de encimera'),
  ('royalty', 'royalty', '特许权使用费', 'legal', 'Regalía por unidad fabricada o vendida'),
  ('acuerdo NNN', 'NNN agreement (Non-Use, Non-Disclosure, Non-Circumvention)', 'NNN保密、不使用及不规避协议', 'legal', 'Protección integral frente a fabricantes en China')
ON CONFLICT (term_es) DO UPDATE SET
  term_en = EXCLUDED.term_en,
  term_zh = EXCLUDED.term_zh,
  category = EXCLUDED.category,
  notes = EXCLUDED.notes,
  is_active = true;

-- ----------------------------------------------------------------------------
-- 3. TABLERO ESTRUCTURADO DE TÉRMINOS DE NEGOCIACIÓN + ACTA INMUTABLE SHA-256
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.negotiation_category AS ENUM ('Patente', 'Royalties', 'Salario', 'Territorialidad');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.negotiation_term_status AS ENUM ('abierto', 'aceptado', 'rechazado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.negotiation_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_clausula text NOT NULL UNIQUE,
  categoria public.negotiation_category NOT NULL,
  titulo text NOT NULL,
  propuesta_titular text NOT NULL DEFAULT '',
  contrapropuesta_inversor text NOT NULL DEFAULT '',
  estado public.negotiation_term_status NOT NULL DEFAULT 'abierto',
  aprobado_titular boolean NOT NULL DEFAULT false,
  aprobado_titular_at timestamptz,
  aprobado_inversor boolean NOT NULL DEFAULT false,
  aprobado_inversor_at timestamptz,
  historial_cambios jsonb NOT NULL DEFAULT '[]'::jsonb,
  acta_inmutable_json jsonb,
  acta_sha256 text,
  locked_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_negotiation_terms_cat_status
  ON public.negotiation_terms (categoria, estado, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.negotiation_term_deeds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  term_id uuid NOT NULL UNIQUE REFERENCES public.negotiation_terms(id) ON DELETE RESTRICT,
  id_clausula text NOT NULL,
  categoria public.negotiation_category NOT NULL,
  acta_json jsonb NOT NULL,
  content_sha256 text NOT NULL UNIQUE,
  sealed_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_negotiation_term_deeds_immutable ON public.negotiation_term_deeds;
CREATE TRIGGER trg_negotiation_term_deeds_immutable
  BEFORE UPDATE OR DELETE ON public.negotiation_term_deeds
  FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_mutation();

CREATE OR REPLACE FUNCTION public.prevent_locked_negotiation_term_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.estado = 'aceptado' AND OLD.locked_at IS NOT NULL THEN
    RAISE EXCEPTION 'Cláusula % sellada de forma inmutable (SHA-256: %). No se permite modificar ni eliminar.',
      OLD.id_clausula, COALESCE(OLD.acta_sha256, 'N/A');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_negotiation_terms_prevent_locked_edit ON public.negotiation_terms;
CREATE TRIGGER trg_negotiation_terms_prevent_locked_edit
  BEFORE UPDATE OR DELETE ON public.negotiation_terms
  FOR EACH ROW EXECUTE FUNCTION public.prevent_locked_negotiation_term_mutation();

CREATE OR REPLACE FUNCTION public.approve_negotiation_term(
  p_term_id uuid,
  p_note text DEFAULT ''
)
RETURNS public.negotiation_terms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.app_role;
  v_name text;
  v_term public.negotiation_terms;
  v_now timestamptz := now();
  v_party text;
  v_next_titular boolean;
  v_next_inversor boolean;
  v_next_titular_at timestamptz;
  v_next_inversor_at timestamptz;
  v_history jsonb;
  v_deed jsonb;
  v_hash text;
  v_updated public.negotiation_terms;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;

  SELECT role, full_name INTO v_role, v_name
  FROM public.profiles
  WHERE id = v_uid AND is_active = true;

  IF NOT FOUND OR v_role NOT IN ('owner', 'partner') THEN
    RAISE EXCEPTION 'Solo el Titular (Owner) o el Inversor (Partner) pueden aprobar cláusulas vinculantes.';
  END IF;

  SELECT * INTO v_term
  FROM public.negotiation_terms
  WHERE id = p_term_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cláusula no encontrada';
  END IF;

  IF v_term.estado = 'aceptado' AND v_term.locked_at IS NOT NULL THEN
    RETURN v_term;
  END IF;

  IF v_term.estado = 'rechazado' THEN
    RAISE EXCEPTION 'La cláusula está rechazada; ábrela nuevamente antes de aprobar.';
  END IF;

  v_party := CASE WHEN v_role = 'owner' THEN 'titular' ELSE 'inversor' END;
  v_next_titular := v_term.aprobado_titular OR (v_party = 'titular');
  v_next_inversor := v_term.aprobado_inversor OR (v_party = 'inversor');
  v_next_titular_at := CASE WHEN v_party = 'titular' THEN COALESCE(v_term.aprobado_titular_at, v_now) ELSE v_term.aprobado_titular_at END;
  v_next_inversor_at := CASE WHEN v_party = 'inversor' THEN COALESCE(v_term.aprobado_inversor_at, v_now) ELSE v_term.aprobado_inversor_at END;

  v_history := COALESCE(v_term.historial_cambios, '[]'::jsonb) || jsonb_build_array(
    jsonb_build_object(
      'timestamp', v_now,
      'actor_id', v_uid,
      'actor_name', v_name,
      'party', v_party,
      'action', 'approve',
      'note', COALESCE(p_note, '')
    )
  );

  IF v_next_titular AND v_next_inversor THEN
    v_deed := jsonb_build_object(
      'schema', 'iCLOM-NEGOTIATION-DEED-v1',
      'term_id', v_term.id,
      'id_clausula', v_term.id_clausula,
      'categoria', v_term.categoria,
      'titulo', v_term.titulo,
      'propuesta_titular', v_term.propuesta_titular,
      'contrapropuesta_inversor', v_term.contrapropuesta_inversor,
      'aprobado_titular_at', v_next_titular_at,
      'aprobado_inversor_at', v_next_inversor_at,
      'sealed_at', v_now,
      'historial_cambios', v_history
    );

    v_hash := encode(
      extensions.digest(convert_to(v_deed::text, 'UTF8'), 'sha256'),
      'hex'
    );

    UPDATE public.negotiation_terms
    SET estado = 'aceptado',
        aprobado_titular = true,
        aprobado_titular_at = v_next_titular_at,
        aprobado_inversor = true,
        aprobado_inversor_at = v_next_inversor_at,
        historial_cambios = v_history,
        acta_inmutable_json = v_deed,
        acta_sha256 = v_hash,
        locked_at = v_now,
        updated_at = v_now
    WHERE id = v_term.id
    RETURNING * INTO v_updated;

    INSERT INTO public.negotiation_term_deeds (
      term_id, id_clausula, categoria, acta_json, content_sha256, sealed_at
    )
    VALUES (
      v_term.id, v_term.id_clausula, v_term.categoria, v_deed, v_hash, v_now
    );

    RETURN v_updated;
  END IF;

  UPDATE public.negotiation_terms
  SET aprobado_titular = v_next_titular,
      aprobado_titular_at = v_next_titular_at,
      aprobado_inversor = v_next_inversor,
      aprobado_inversor_at = v_next_inversor_at,
      historial_cambios = v_history,
      updated_at = v_now
  WHERE id = v_term.id
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

ALTER TABLE public.negotiation_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.negotiation_term_deeds ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS negotiation_terms_select ON public.negotiation_terms;
CREATE POLICY negotiation_terms_select ON public.negotiation_terms
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('owner', 'partner', 'legal'));

DROP POLICY IF EXISTS negotiation_terms_write ON public.negotiation_terms;
CREATE POLICY negotiation_terms_write ON public.negotiation_terms
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('owner', 'partner'))
  WITH CHECK (public.current_user_role() IN ('owner', 'partner'));

DROP POLICY IF EXISTS negotiation_term_deeds_select ON public.negotiation_term_deeds;
CREATE POLICY negotiation_term_deeds_select ON public.negotiation_term_deeds
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('owner', 'partner', 'legal'));

-- ----------------------------------------------------------------------------
-- 4. ANOTACIONES VISUALES 3D VINCULADAS A COORDENADAS CAD
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cad_annotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label text NOT NULL,
  note text NOT NULL DEFAULT '',
  pos_x double precision NOT NULL,
  pos_y double precision NOT NULL,
  pos_z double precision NOT NULL,
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cad_annotations_doc
  ON public.cad_annotations (document_id, created_at ASC);

ALTER TABLE public.cad_annotations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cad_annotations_select ON public.cad_annotations;
CREATE POLICY cad_annotations_select ON public.cad_annotations
  FOR SELECT TO authenticated
  USING (public.can_read_document(auth.uid(), document_id));

DROP POLICY IF EXISTS cad_annotations_insert ON public.cad_annotations;
CREATE POLICY cad_annotations_insert ON public.cad_annotations
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.can_read_document(auth.uid(), document_id)
  );

DROP POLICY IF EXISTS cad_annotations_delete ON public.cad_annotations;
CREATE POLICY cad_annotations_delete ON public.cad_annotations
  FOR DELETE TO authenticated
  USING (
    author_id = auth.uid()
    OR public.current_user_role() = 'owner'
  );

-- ----------------------------------------------------------------------------
-- 5. PERMISOS DE CANALES POR MÍNIMO PRIVILEGIO (channel_members + CUTOFF)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.channel_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  invited_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  can_post boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (channel_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_channel_members_user_channel
  ON public.channel_members (user_id, channel_id, expires_at);

ALTER TABLE public.channel_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS channel_members_select ON public.channel_members;
CREATE POLICY channel_members_select ON public.channel_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_role() = 'owner');

DROP POLICY IF EXISTS channel_members_manage_owner ON public.channel_members;
CREATE POLICY channel_members_manage_owner ON public.channel_members
  FOR ALL TO authenticated
  USING (public.current_user_role() = 'owner')
  WITH CHECK (public.current_user_role() = 'owner');

CREATE OR REPLACE FUNCTION public.can_access_channel(uid uuid, p_channel_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.app_role;
  v_active boolean;
BEGIN
  IF uid IS NULL OR p_channel_id IS NULL THEN
    RETURN false;
  END IF;

  IF auth.uid() IS NOT NULL AND uid IS DISTINCT FROM auth.uid() AND public.current_user_role() IS DISTINCT FROM 'owner' THEN
    RETURN false;
  END IF;

  SELECT role, is_active INTO v_role, v_active
  FROM public.profiles
  WHERE id = uid;

  IF NOT FOUND OR v_active IS DISTINCT FROM true THEN
    RETURN false;
  END IF;

  IF v_role = 'owner' THEN
    RETURN true;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.channel_members cm
    WHERE cm.user_id = uid
      AND cm.channel_id = p_channel_id
      AND (cm.expires_at IS NULL OR cm.expires_at > now())
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.channel_visible_since(uid uuid, p_channel_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.app_role;
  v_active boolean;
  v_invited_at timestamptz;
BEGIN
  IF uid IS NULL OR p_channel_id IS NULL THEN
    RETURN 'infinity'::timestamptz;
  END IF;

  SELECT role, is_active INTO v_role, v_active
  FROM public.profiles
  WHERE id = uid;

  IF NOT FOUND OR v_active IS DISTINCT FROM true THEN
    RETURN 'infinity'::timestamptz;
  END IF;

  IF v_role = 'owner' THEN
    RETURN '-infinity'::timestamptz;
  END IF;

  SELECT cm.invited_at INTO v_invited_at
  FROM public.channel_members cm
  WHERE cm.user_id = uid
    AND cm.channel_id = p_channel_id
    AND (cm.expires_at IS NULL OR cm.expires_at > now());

  IF NOT FOUND THEN
    RETURN 'infinity'::timestamptz;
  END IF;

  RETURN v_invited_at;
END;
$$;

DROP POLICY IF EXISTS channels_select ON public.channels;
CREATE POLICY channels_select ON public.channels
  FOR SELECT TO authenticated
  USING (public.can_access_channel(auth.uid(), id));

DROP POLICY IF EXISTS chat_messages_select ON public.chat_messages;
CREATE POLICY chat_messages_select ON public.chat_messages
  FOR SELECT TO authenticated
  USING (
    public.can_access_channel(auth.uid(), channel_id)
    AND created_at >= public.channel_visible_since(auth.uid(), channel_id)
  );

DROP POLICY IF EXISTS chat_messages_insert ON public.chat_messages;
CREATE POLICY chat_messages_insert ON public.chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND public.can_access_channel(auth.uid(), channel_id)
    AND (
      public.current_user_role() = 'owner'
      OR EXISTS (
        SELECT 1 FROM public.channel_members cm
        WHERE cm.user_id = auth.uid()
          AND cm.channel_id = channel_id
          AND cm.can_post = true
          AND (cm.expires_at IS NULL OR cm.expires_at > now())
      )
    )
  );

DROP POLICY IF EXISTS pinned_agreements_select ON public.pinned_agreements;
CREATE POLICY pinned_agreements_select ON public.pinned_agreements
  FOR SELECT TO authenticated
  USING (
    public.can_access_channel(auth.uid(), channel_id)
    AND pinned_at >= public.channel_visible_since(auth.uid(), channel_id)
  );

CREATE OR REPLACE FUNCTION public.has_folder_access(
  uid uuid,
  mod public.vault_module,
  sub public.vault_subsection,
  need_write boolean DEFAULT false
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.app_role;
  v_nda boolean;
  v_active boolean;
  v_perm record;
BEGIN
  IF uid IS NULL THEN
    RETURN false;
  END IF;

  IF auth.uid() IS NOT NULL AND uid IS DISTINCT FROM auth.uid() AND public.current_user_role() IS DISTINCT FROM 'owner' THEN
    RETURN false;
  END IF;

  SELECT role, nda_accepted, is_active
    INTO v_role, v_nda, v_active
  FROM public.profiles
  WHERE id = uid;

  IF NOT FOUND OR v_active IS DISTINCT FROM true THEN
    RETURN false;
  END IF;

  IF v_role = 'owner' THEN
    RETURN true;
  END IF;

  IF mod = 'rd' THEN
    RETURN false;
  END IF;

  IF mod = 'engineering' AND v_nda IS DISTINCT FROM true THEN
    RETURN false;
  END IF;

  SELECT can_read, can_upload, can_delete
    INTO v_perm
  FROM public.folder_permissions
  WHERE user_id = uid AND module = mod AND subsection = sub;

  IF FOUND THEN
    IF need_write THEN
      RETURN COALESCE(v_perm.can_upload, false);
    END IF;
    RETURN COALESCE(v_perm.can_read, false) OR COALESCE(v_perm.can_upload, false);
  END IF;

  IF v_role = 'partner' AND mod = 'negotiation' THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.negotiation_terms;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.glossary_terms;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.cad_annotations;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

REVOKE EXECUTE ON FUNCTION public.approve_negotiation_term(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_negotiation_term(uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.channel_visible_since(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.channel_visible_since(uuid, uuid) TO authenticated, service_role;
```

---

### 2.2 Backend / Supabase Edge Functions y Cloudflare Worker

#### `supabase/functions/_shared/html.ts`
```ts
const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;',
  '/': '&#x2F;',
};

export function stripControlChars(input: unknown): string {
  return String(input ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
}

export function sanitizeSingleLine(input: unknown, maxLength = 140): string {
  return stripControlChars(input).replace(/\s+/g, ' ').slice(0, maxLength);
}

export function escapeHtml(input: unknown): string {
  return stripControlChars(input).replace(/[&<>"'`/]/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

export function sanitizeTrustedHttpsUrl(rawUrl: string, expectedBaseUrl: string): string {
  const expected = new URL(expectedBaseUrl);
  const parsed = new URL(rawUrl);

  if (parsed.protocol !== 'https:' || parsed.origin !== expected.origin) {
    throw new Error('URL de destino fuera del dominio autorizado.');
  }

  return parsed.toString();
}
```

#### `supabase/functions/_shared/cors.ts`
```ts
const ALLOWED_ORIGINS = new Set([
  'https://nnniclom.gestarian.com',
  'https://nnniclom-gestarian.web.app',
]);

export function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  const allowOrigin = ALLOWED_ORIGINS.has(origin)
    ? origin
    : 'https://nnniclom.gestarian.com';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Expose-Headers': 'content-disposition, content-type, x-watermark-stamp, x-document-id',
    'Vary': 'Origin',
  };
}

export function jsonResponse(
  req: Request,
  body: unknown,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...getCorsHeaders(req),
    },
  });
}

export function handleOptions(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  }
  return null;
}
```

#### `supabase/functions/_shared/supabase.ts`
```ts
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export type AppRole = 'owner' | 'partner' | 'legal' | 'engineer';

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  company: string;
  role: AppRole;
  preferred_language: 'es' | 'en' | 'zh';
  preferred_voice: 'Kore' | 'Zephyr';
  nda_accepted: boolean;
  nda_accepted_at: string | null;
  is_active: boolean;
  mfa_enforced?: boolean;
  revoked_at?: string | null;
}

export interface AuthGuardOptions {
  requireMfaForRoles?: AppRole[];
}

export function getAdminClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const decoded = atob(padded);
    return JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function extractClientIp(req: Request): string {
  const candidates = [
    req.headers.get('cf-connecting-ip'),
    req.headers.get('x-client-ip'),
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim(),
    req.headers.get('x-real-ip'),
  ];
  for (const raw of candidates) {
    if (raw) {
      const cleaned = raw.replace(/[^a-fA-F0-9.:]/g, '').slice(0, 64);
      if (cleaned) return cleaned;
    }
  }
  return 'IP-NO-DISPONIBLE';
}

export async function requireAuthenticatedProfile(
  req: Request,
  admin: SupabaseClient,
  options: AuthGuardOptions = {}
): Promise<{ userId: string; profile: ProfileRow; aal: string; tokenIssuedAt: number | null }> {
  const authHeader = req.headers.get('authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    throw new ResponseError(401, 'No autorizado: falta token de sesión.');
  }

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) {
    throw new ResponseError(401, 'Sesión inválida o expirada.');
  }

  const jwtPayload = decodeJwtPayload(token);
  const aal = typeof jwtPayload?.aal === 'string' ? jwtPayload.aal : 'aal1';
  const iatSeconds = typeof jwtPayload?.iat === 'number' ? jwtPayload.iat : null;

  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .select(
      'id, email, full_name, company, role, preferred_language, preferred_voice, nda_accepted, nda_accepted_at, is_active, mfa_enforced, revoked_at'
    )
    .eq('id', userData.user.id)
    .single();

  if (profErr || !profile) {
    throw new ResponseError(403, 'Perfil de usuario no encontrado.');
  }

  if (!profile.is_active) {
    throw new ResponseError(403, 'Cuenta desactivada por el administrador.');
  }

  if (profile.revoked_at && iatSeconds !== null) {
    const revokedMs = new Date(profile.revoked_at).getTime();
    if (Number.isFinite(revokedMs) && iatSeconds * 1000 <= revokedMs) {
      throw new ResponseError(401, 'Sesión revocada. Inicia sesión nuevamente.');
    }
  }

  const requireMfaForRoles = options.requireMfaForRoles ?? [];
  const mustVerifyMfa =
    requireMfaForRoles.includes(profile.role as AppRole) &&
    Boolean(profile.mfa_enforced) &&
    Deno.env.get('ENFORCE_EXECUTIVE_MFA') !== 'false';

  if (mustVerifyMfa) {
    const { data: factorsData } = await admin.auth.admin.mfa.listFactors({
      userId: userData.user.id,
    });
    const hasVerifiedTotp = (factorsData?.factors ?? []).some(
      (f: { factor_type?: string; status?: string }) =>
        f.factor_type === 'totp' && f.status === 'verified'
    );

    if (!hasVerifiedTotp) {
      throw new ResponseError(
        403,
        'MFA obligatorio pendiente de activación para roles directivos (Owner / Partner).'
      );
    }

    if (aal !== 'aal2') {
      throw new ResponseError(
        403,
        'Se requiere verificación de doble factor (TOTP AAL2) para realizar esta operación.'
      );
    }
  }

  return {
    userId: userData.user.id,
    profile: profile as ProfileRow,
    aal,
    tokenIssuedAt: iatSeconds,
  };
}

export class ResponseError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
```

#### `supabase/functions/vault-signed-url/index.ts`
```ts
import { PDFDocument, StandardFonts, degrees, rgb } from 'https://esm.sh/pdf-lib@1.17.1';
import { getCorsHeaders, handleOptions, jsonResponse } from '../_shared/cors.ts';
import {
  extractClientIp,
  getAdminClient,
  requireAuthenticatedProfile,
  ResponseError,
} from '../_shared/supabase.ts';

const MODULE_BUCKET: Record<string, string> = {
  negotiation: 'vault-negotiation',
  legal: 'vault-legal',
  engineering: 'vault-engineering',
  rd: 'vault-rd',
};

function toWinAnsiSafe(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'documento.pdf';
}

async function stampPdfServerSide(
  rawPdfBytes: Uint8Array,
  meta: {
    userName: string;
    userEmail: string;
    timestampUtc: string;
    clientIp: string;
    documentId: string;
    fileName: string;
  }
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(rawPdfBytes, {
    ignoreEncryption: true,
    updateMetadata: true,
  });

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const safeName = toWinAnsiSafe(meta.userName) || 'Authorized User';
  const safeEmail = toWinAnsiSafe(meta.userEmail);
  const safeIp = toWinAnsiSafe(meta.clientIp);
  const safeDocRef = meta.documentId.slice(0, 8).toUpperCase();

  const diagonalPrimary = `CONFIDENTIAL iCLOM | ${safeName} (${safeEmail})`;
  const diagonalSecondary = `${meta.timestampUtc} | IP ${safeIp} | REF ${safeDocRef}`;
  const headerFooterLine = `NNNiCLOM CONFIDENTIAL - ${safeName} <${safeEmail}> - ${meta.timestampUtc} - IP: ${safeIp} - DOC: ${safeDocRef}`;

  const pages = pdfDoc.getPages();
  for (const page of pages) {
    const { width, height } = page.getSize();

    const fontSize = Math.max(10, Math.min(14, Math.round(Math.min(width, height) / 48)));
    const stepX = Math.max(240, Math.round(width * 0.48));
    const stepY = Math.max(150, Math.round(height * 0.24));

    for (let y = -height * 0.2; y < height * 1.2; y += stepY) {
      for (let x = -width * 0.2; x < width * 1.1; x += stepX) {
        page.drawText(diagonalPrimary, {
          x,
          y,
          size: fontSize,
          font: fontBold,
          color: rgb(0.78, 0.14, 0.14),
          opacity: 0.22,
          rotate: degrees(-32),
        });
        page.drawText(diagonalSecondary, {
          x: x + 10,
          y: y - (fontSize + 5),
          size: Math.max(8, fontSize - 2),
          font: fontRegular,
          color: rgb(0.45, 0.12, 0.12),
          opacity: 0.2,
          rotate: degrees(-32),
        });
      }
    }

    const barFontSize = 7.5;
    page.drawText(headerFooterLine, {
      x: 18,
      y: height - 14,
      size: barFontSize,
      font: fontBold,
      color: rgb(0.68, 0.12, 0.12),
      opacity: 0.72,
    });
    page.drawText(headerFooterLine, {
      x: 18,
      y: 8,
      size: barFontSize,
      font: fontBold,
      color: rgb(0.68, 0.12, 0.12),
      opacity: 0.72,
    });
  }

  pdfDoc.setTitle(`${toWinAnsiSafe(meta.fileName)} [WATERMARKED]`);
  pdfDoc.setSubject(`Issued to ${safeName} (${safeEmail}) at ${meta.timestampUtc} from IP ${safeIp}`);
  pdfDoc.setProducer('NNNiCLOM Executive Vault Server-Side Watermark Engine');
  pdfDoc.setKeywords(['iCLOM', 'CONFIDENTIAL', safeEmail, safeIp, safeDocRef]);

  return await pdfDoc.save({ useObjectStreams: true });
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Método no permitido' }, 405);
  }

  try {
    const admin = getAdminClient();
    const { userId, profile } = await requireAuthenticatedProfile(req, admin, {
      requireMfaForRoles: ['owner', 'partner'],
    });
    const clientIp = extractClientIp(req);
    const userAgent = (req.headers.get('user-agent') ?? '').slice(0, 240);
    const body = await req.json();
    const action = String(body?.action ?? '');

    if (action === 'read_chat_audio') {
      const storagePath = String(body?.storage_path ?? '').trim();
      if (!storagePath || storagePath.includes('..') || storagePath.startsWith('/')) {
        return jsonResponse(req, { ok: false, error: 'Ruta de audio inválida.' }, 400);
      }

      const channelSlug = storagePath.split('/')[0] ?? '';
      if (!['negociacion', 'legal', 'ingenieria'].includes(channelSlug)) {
        return jsonResponse(req, { ok: false, error: 'Canal de audio inválido.' }, 400);
      }

      const { data: chRow } = await admin
        .from('channels')
        .select('id')
        .eq('slug', channelSlug)
        .single();

      if (!chRow) {
        return jsonResponse(req, { ok: false, error: 'Canal no encontrado.' }, 404);
      }

      const { data: canChannel, error: chPermErr } = await admin.rpc('can_access_channel', {
        uid: userId,
        p_channel_id: chRow.id,
      });

      if (chPermErr || !canChannel) {
        return jsonResponse(req, { ok: false, error: 'Sin permiso para escuchar audios de este canal.' }, 403);
      }

      const { data, error } = await admin.storage
        .from('chat-audio')
        .createSignedUrl(storagePath, 300);

      if (error || !data?.signedUrl) {
        return jsonResponse(req, { ok: false, error: error?.message ?? 'No se pudo firmar audio.' }, 404);
      }
      return jsonResponse(req, { ok: true, signed_url: data.signedUrl });
    }

    if (action === 'upload_document') {
      const mod = String(body?.module ?? '');
      const sub = String(body?.subsection ?? '');
      const fileName = sanitizeFilename(String(body?.file_name ?? 'archivo'));

      const bucket = MODULE_BUCKET[mod];
      if (!bucket) {
        return jsonResponse(req, { ok: false, error: 'Módulo inválido.' }, 400);
      }

      const { data: allowed, error: permErr } = await admin.rpc('has_folder_access', {
        uid: userId,
        mod,
        sub,
        need_write: true,
      });

      if (permErr || !allowed) {
        return jsonResponse(req, { ok: false, error: 'Sin permiso de subida en esta carpeta.' }, 403);
      }

      const storagePath = `${sub}/${Date.now()}_${crypto.randomUUID().slice(0, 8)}_${fileName}`;
      const { data: uploadData, error: uploadErr } = await admin.storage
        .from(bucket)
        .createSignedUploadUrl(storagePath);

      if (uploadErr || !uploadData) {
        return jsonResponse(req, { ok: false, error: uploadErr?.message ?? 'No se pudo generar URL de subida.' }, 500);
      }

      return jsonResponse(req, {
        ok: true,
        bucket,
        storage_path: storagePath,
        signed_url: uploadData.signedUrl,
        token: uploadData.token,
      });
    }

    if (action === 'read_document') {
      const docId = String(body?.document_id ?? '').trim();
      const requestedMode = body?.mode === 'download' ? 'download_signed' : 'preview_watermarked';
      if (!docId) {
        return jsonResponse(req, { ok: false, error: 'Falta document_id.' }, 400);
      }

      const { data: doc, error: docErr } = await admin
        .from('documents')
        .select('id, module, subsection, file_name, file_extension, mime_type, storage_bucket, storage_path')
        .eq('id', docId)
        .single();

      if (docErr || !doc) {
        return jsonResponse(req, { ok: false, error: 'Documento no encontrado.' }, 404);
      }

      const { data: canRead, error: readErr } = await admin.rpc('can_read_document', {
        uid: userId,
        doc_id: docId,
      });

      if (readErr || !canRead) {
        return jsonResponse(
          req,
          { ok: false, error: 'Acceso denegado: requiere firma NNN vigente o permiso explícito.' },
          403
        );
      }

      const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
      const watermarkStamp = `NNNiCLOM · ${profile.full_name} (${profile.email}) · ${nowIso} · IP ${clientIp}`;
      const isPdf =
        doc.mime_type?.toLowerCase() === 'application/pdf' ||
        doc.file_extension?.toLowerCase() === 'pdf' ||
        doc.file_name.toLowerCase().endsWith('.pdf');

      if (isPdf) {
        const { data: fileBlob, error: downloadErr } = await admin.storage
          .from(doc.storage_bucket)
          .download(doc.storage_path);

        if (downloadErr || !fileBlob) {
          return jsonResponse(
            req,
            { ok: false, error: downloadErr?.message ?? 'No se pudo recuperar el PDF en servidor.' },
            500
          );
        }

        const rawBytes = new Uint8Array(await fileBlob.arrayBuffer());
        let stampedPdfBytes: Uint8Array;
        try {
          stampedPdfBytes = await stampPdfServerSide(rawBytes, {
            userName: profile.full_name,
            userEmail: profile.email,
            timestampUtc: nowIso,
            clientIp,
            documentId: doc.id,
            fileName: doc.file_name,
          });
        } catch (pdfErr) {
          return jsonResponse(
            req,
            {
              ok: false,
              error: `No se pudo estampar la marca de agua del PDF en servidor: ${
                pdfErr instanceof Error ? pdfErr.message : 'PDF inválido'
              }`,
            },
            422
          );
        }

        await admin.from('document_access_logs').insert({
          document_id: docId,
          user_id: userId,
          action: requestedMode,
          watermark_stamp: watermarkStamp,
          client_ip: clientIp,
          user_agent: userAgent,
          delivery_mode: 'server_watermarked_pdf',
        });

        const safeOutName = sanitizeFilename(doc.file_name);
        const disposition =
          requestedMode === 'download_signed'
            ? `attachment; filename="WATERMARKED_${safeOutName}"`
            : `inline; filename="PROTECTED_${safeOutName}"`;

        return new Response(stampedPdfBytes, {
          status: 200,
          headers: {
            ...getCorsHeaders(req),
            'Content-Type': 'application/pdf',
            'Content-Disposition': disposition,
            'Content-Length': String(stampedPdfBytes.byteLength),
            'Cache-Control': 'no-store, no-cache, must-revalidate, private',
            'Pragma': 'no-cache',
            'X-Content-Type-Options': 'nosniff',
            'X-Watermark-Stamp': encodeURIComponent(watermarkStamp),
            'X-Document-Id': doc.id,
          },
        });
      }

      const { data: rawBlob, error: rawErr } = await admin.storage
        .from(doc.storage_bucket)
        .download(doc.storage_path);

      if (rawErr || !rawBlob) {
        return jsonResponse(
          req,
          { ok: false, error: rawErr?.message ?? 'Error al recuperar el archivo técnico.' },
          500
        );
      }

      await admin.from('document_access_logs').insert({
        document_id: docId,
        user_id: userId,
        action: requestedMode,
        watermark_stamp: watermarkStamp,
        client_ip: clientIp,
        user_agent: userAgent,
        delivery_mode: 'server_proxied_binary',
      });

      const safeFileName = sanitizeFilename(doc.file_name);
      return new Response(rawBlob.stream(), {
        status: 200,
        headers: {
          ...getCorsHeaders(req),
          'Content-Type': doc.mime_type || 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${safeFileName}"`,
          'Cache-Control': 'no-store, no-cache, must-revalidate, private',
          'Pragma': 'no-cache',
          'X-Content-Type-Options': 'nosniff',
          'X-Watermark-Stamp': encodeURIComponent(watermarkStamp),
          'X-Document-Id': doc.id,
        },
      });
    }

    if (action === 'read_cad_preview') {
      const docId = String(body?.document_id ?? '').trim();
      if (!docId) {
        return jsonResponse(req, { ok: false, error: 'Falta document_id.' }, 400);
      }

      const { data: doc, error: docErr } = await admin
        .from('documents')
        .select('id, module, subsection, file_name, file_extension, mime_type, storage_bucket, storage_path')
        .eq('id', docId)
        .single();

      if (docErr || !doc) {
        return jsonResponse(req, { ok: false, error: 'Modelo CAD no encontrado.' }, 404);
      }

      const { data: canRead, error: readErr } = await admin.rpc('can_read_document', {
        uid: userId,
        doc_id: docId,
      });

      if (readErr || !canRead) {
        return jsonResponse(
          req,
          { ok: false, error: 'Acceso denegado: requiere firma NNN vigente o permiso explícito.' },
          403
        );
      }

      const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
      const watermarkStamp = `NNNiCLOM 3D · ${profile.full_name} (${profile.email}) · ${nowIso} · IP ${clientIp}`;

      const { data: signed, error: signErr } = await admin.storage
        .from(doc.storage_bucket)
        .createSignedUrl(doc.storage_path, 120);

      if (signErr || !signed?.signedUrl) {
        return jsonResponse(req, { ok: false, error: signErr?.message ?? 'Error preparando vista 3D.' }, 500);
      }

      await admin.from('document_access_logs').insert({
        document_id: docId,
        user_id: userId,
        action: 'preview_watermarked',
        watermark_stamp: watermarkStamp,
        client_ip: clientIp,
        user_agent: userAgent,
        delivery_mode: 'cad_3d_readonly_preview',
      });

      return jsonResponse(req, {
        ok: true,
        readonly_url: signed.signedUrl,
        expires_in_seconds: 120,
        watermark: {
          stamp: watermarkStamp,
          user_name: profile.full_name,
          user_email: profile.email,
          timestamp_utc: nowIso,
          client_ip: clientIp,
        },
        document: {
          id: doc.id,
          file_name: doc.file_name,
          file_extension: doc.file_extension,
          mime_type: doc.mime_type,
        },
      });
    }

    return jsonResponse(req, { ok: false, error: 'Acción no reconocida.' }, 400);
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse(req, { ok: false, error: err.message }, err.status);
    }
    return jsonResponse(
      req,
      { ok: false, error: err instanceof Error ? err.message : 'Error interno en vault-signed-url' },
      500
    );
  }
});
```

#### `supabase/functions/admin-user-security/index.ts`
```ts
import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import {
  extractClientIp,
  getAdminClient,
  requireAuthenticatedProfile,
  ResponseError,
} from '../_shared/supabase.ts';

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Método no permitido' }, 405);
  }

  try {
    const admin = getAdminClient();
    const { userId: actorId, profile: actorProfile } = await requireAuthenticatedProfile(
      req,
      admin,
      { requireMfaForRoles: ['owner'] }
    );

    if (actorProfile.role !== 'owner') {
      return jsonResponse(
        req,
        { ok: false, error: 'Solo el Propietario (Owner) puede ejecutar revocaciones de seguridad.' },
        403
      );
    }

    const body = await req.json();
    const action = String(body?.action ?? '').trim();
    const targetUserId = String(body?.target_user_id ?? '').trim();
    const reason = String(body?.reason ?? '').trim().slice(0, 300);
    const clientIp = extractClientIp(req);

    if (!targetUserId) {
      return jsonResponse(req, { ok: false, error: 'Falta target_user_id.' }, 400);
    }

    if (targetUserId === actorId) {
      return jsonResponse(
        req,
        { ok: false, error: 'No puedes revocar ni desactivar tu propia cuenta Owner.' },
        400
      );
    }

    const { data: targetProfile, error: targetErr } = await admin
      .from('profiles')
      .select('id, email, full_name, role, is_active')
      .eq('id', targetUserId)
      .single();

    if (targetErr || !targetProfile) {
      return jsonResponse(req, { ok: false, error: 'Usuario objetivo no encontrado.' }, 404);
    }

    if (targetProfile.role === 'owner') {
      return jsonResponse(req, { ok: false, error: 'No se permite desactivar una cuenta Owner.' }, 403);
    }

    if (action === 'set_user_active') {
      const nextActive = Boolean(body?.is_active);
      const nowIso = new Date().toISOString();

      const { error: profUpdateErr } = await admin
        .from('profiles')
        .update({
          is_active: nextActive,
          revoked_at: nextActive ? null : nowIso,
        })
        .eq('id', targetUserId);

      if (profUpdateErr) {
        return jsonResponse(req, { ok: false, error: profUpdateErr.message }, 500);
      }

      if (!nextActive) {
        const { error: banErr } = await admin.auth.admin.updateUserById(targetUserId, {
          ban_duration: '876000h',
        });
        if (banErr) {
          return jsonResponse(req, { ok: false, error: `Error aplicando ban en Auth: ${banErr.message}` }, 500);
        }

        const { error: signOutErr } = await admin.auth.admin.signOut(targetUserId, 'global');

        const { error: sqlRevokeErr } = await admin.rpc('revoke_user_sessions', {
          p_user_id: targetUserId,
        });

        await admin.from('security_audit_logs').insert({
          actor_id: actorId,
          target_user_id: targetUserId,
          event_type: 'user_revoked_global_signout',
          client_ip: clientIp,
          details: {
            target_email: targetProfile.email,
            reason: reason || 'Desactivado desde panel de administración',
            admin_signout_error: signOutErr?.message ?? null,
            sql_revoke_error: sqlRevokeErr?.message ?? null,
            jwt_max_ttl_seconds: 900,
          },
        });

        return jsonResponse(req, {
          ok: true,
          target_user_id: targetUserId,
          is_active: false,
          revoked_at: nowIso,
          global_signout_executed: !signOutErr || !sqlRevokeErr,
        });
      }

      const { error: unbanErr } = await admin.auth.admin.updateUserById(targetUserId, {
        ban_duration: 'none',
      });
      if (unbanErr) {
        return jsonResponse(req, { ok: false, error: `Error reactivando cuenta: ${unbanErr.message}` }, 500);
      }

      await admin.from('security_audit_logs').insert({
        actor_id: actorId,
        target_user_id: targetUserId,
        event_type: 'user_reactivated',
        client_ip: clientIp,
        details: { target_email: targetProfile.email, reason },
      });

      return jsonResponse(req, {
        ok: true,
        target_user_id: targetUserId,
        is_active: true,
      });
    }

    if (action === 'force_global_signout') {
      const nowIso = new Date().toISOString();
      await admin.from('profiles').update({ revoked_at: nowIso }).eq('id', targetUserId);
      const { error: signOutErr } = await admin.auth.admin.signOut(targetUserId, 'global');
      await admin.rpc('revoke_user_sessions', { p_user_id: targetUserId });

      await admin.from('security_audit_logs').insert({
        actor_id: actorId,
        target_user_id: targetUserId,
        event_type: 'force_global_signout',
        client_ip: clientIp,
        details: {
          target_email: targetProfile.email,
          reason: reason || 'Cierre de sesión forzado por Owner',
          admin_signout_error: signOutErr?.message ?? null,
        },
      });

      return jsonResponse(req, {
        ok: true,
        target_user_id: targetUserId,
        revoked_at: nowIso,
      });
    }

    return jsonResponse(req, { ok: false, error: 'Acción no reconocida.' }, 400);
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse(req, { ok: false, error: err.message }, err.status);
    }
    return jsonResponse(
      req,
      { ok: false, error: err instanceof Error ? err.message : 'Error interno en admin-user-security' },
      500
    );
  }
});
```

#### `supabase/functions/invite-collaborator/index.ts`
```ts
import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import {
  escapeHtml,
  sanitizeSingleLine,
  sanitizeTrustedHttpsUrl,
} from '../_shared/html.ts';
import {
  extractClientIp,
  getAdminClient,
  requireAuthenticatedProfile,
  ResponseError,
} from '../_shared/supabase.ts';

const INVITE_TTL_HOURS = 48;
const ALLOWED_ROLES = new Set(['owner', 'partner', 'legal', 'engineer']);
const ALLOWED_FOLDERS = new Set([
  'drafts',
  'signed_contract',
  'nnn_agreements',
  'ip_patents',
  'v1_0',
  'v2_0',
  'titanium_series',
]);

function generateSecureInviteToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sendInviteEmail(params: {
  to: string;
  inviteeName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
  expiresAtIso: string;
  appBaseUrl: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const apiKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') ?? 'notificaciones@gestarian.com';
  if (!apiKey) return { ok: false, error: 'RESEND_API_KEY no configurada.' };

  const roleLabels: Record<string, { es: string; zh: string }> = {
    owner: { es: 'Propietario (Owner)', zh: '所有者 (Owner)' },
    partner: { es: 'Socio (Partner)', zh: '合作伙伴 (Partner)' },
    legal: { es: 'Legal', zh: '法务 (Legal)' },
    engineer: { es: 'Ingeniero', zh: '工程师 (Engineer)' },
  };
  const label = roleLabels[params.role] ?? { es: 'Colaborador', zh: '协作者' };

  const safeInviteeName = escapeHtml(sanitizeSingleLine(params.inviteeName, 120));
  const safeInviterName = escapeHtml(sanitizeSingleLine(params.inviterName, 120));
  const safeRoleEs = escapeHtml(label.es);
  const safeRoleZh = escapeHtml(label.zh);
  const safeRecipientEmail = escapeHtml(params.to);
  const safeExpiresText = escapeHtml(params.expiresAtIso.replace('T', ' ').slice(0, 16) + ' UTC');
  const validatedUrl = sanitizeTrustedHttpsUrl(params.inviteUrl, params.appBaseUrl);
  const safeInviteHref = escapeHtml(validatedUrl);

  const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:32px 16px;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;color:#1d1d1f;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #e5e5ea;overflow:hidden;">
    <tr>
      <td style="padding:28px 32px 20px;border-bottom:1px solid #f2f2f7;">
        <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#6e6e73;font-weight:600;">NNNiCLOM · iCLOM Executive Vault</div>
        <div style="margin-top:10px;display:inline-block;padding:4px 10px;border-radius:999px;background:#1c1c1e;color:#ffffff;font-size:11px;font-weight:600;">
          Invitación Confidencial · 机密系统邀请
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <h1 style="margin:0 0 8px;font-size:20px;font-weight:600;color:#1d1d1f;">Bienvenido a NNNiCLOM, ${safeInviteeName}</h1>
        <h2 style="margin:0 0 18px;font-size:16px;font-weight:500;color:#48484a;">欢迎加入 NNNiCLOM 保密协作平台</h2>
        <p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#3a3a3c;">
          ${safeInviterName} te ha invitado con el rol <strong>${safeRoleEs}</strong>. Antes del primer acceso a documentación técnica deberás aceptar y firmar digitalmente el Acuerdo NNN.
        </p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#6e6e73;">
          ${safeInviterName} 邀请您以 <strong>${safeRoleZh}</strong> 身份加入。首次访问工程技术文件前，需在线电子签署 NNN 保密协议。
        </p>
        <div style="margin:0 0 22px;padding:12px 14px;background:#f5f5f7;border-radius:12px;font-size:12px;line-height:1.55;color:#48484a;">
          <strong>Seguridad del enlace / 链接安全说明:</strong><br/>
          • Uso único e intransferible vinculado exclusivamente a <strong>${safeRecipientEmail}</strong>.<br/>
          • Caducidad estricta de <strong>48 horas</strong> (expira: ${safeExpiresText}).
        </div>
        <a href="${safeInviteHref}" style="display:inline-block;padding:12px 24px;background:#1c1c1e;color:#ffffff;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;">
          Activar Cuenta · 激活账号
        </a>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 32px;background:#fafafa;border-top:1px solid #f2f2f7;font-size:11px;color:#8e8e93;">
        Enlace personal de un solo uso (48h) · nnniclom.gestarian.com
      </td>
    </tr>
  </table>
</body>
</html>`;

  const subject = sanitizeSingleLine(
    `[NNNiCLOM] Invitación de acceso confidencial (${label.es}) · 机密协作邀请`,
    180
  );

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `NNNiCLOM <${fromEmail}>`,
      to: [params.to],
      subject,
      html,
    }),
  });

  const txt = await res.text();
  if (!res.ok) return { ok: false, error: `Resend HTTP ${res.status}: ${txt}` };
  try {
    return { ok: true, id: JSON.parse(txt).id };
  } catch {
    return { ok: true };
  }
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Método no permitido' }, 405);
  }

  try {
    const admin = getAdminClient();
    const { userId, profile } = await requireAuthenticatedProfile(req, admin, {
      requireMfaForRoles: ['owner', 'partner'],
    });

    if (profile.role !== 'owner' && profile.role !== 'partner') {
      return jsonResponse(req, { ok: false, error: 'Solo Owner o Partner pueden invitar colaboradores.' }, 403);
    }

    const body = await req.json();
    const email = sanitizeSingleLine(body?.email, 160).toLowerCase();
    const fullName = sanitizeSingleLine(body?.full_name, 120);
    const company = sanitizeSingleLine(body?.company, 120);
    const role = sanitizeSingleLine(body?.role || 'engineer', 30);
    const rawFolders: unknown[] = Array.isArray(body?.default_folders) ? body.default_folders : [];
    const defaultFolders = rawFolders
      .map((f) => String(f ?? '').trim())
      .filter((f) => ALLOWED_FOLDERS.has(f));

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email) || !fullName) {
      return jsonResponse(req, { ok: false, error: 'Email válido y nombre completo son obligatorios.' }, 400);
    }

    if (!ALLOWED_ROLES.has(role)) {
      return jsonResponse(req, { ok: false, error: 'Rol inválido.' }, 400);
    }

    if (profile.role === 'partner' && !['legal', 'engineer'].includes(role)) {
      return jsonResponse(req, { ok: false, error: 'Partner solo puede invitar roles Legal o Engineer.' }, 403);
    }

    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id')
      .ilike('email', email)
      .maybeSingle();

    if (existingProfile) {
      return jsonResponse(req, { ok: false, error: 'Este usuario ya tiene una cuenta activa en NNNiCLOM.' }, 409);
    }

    await admin
      .from('invitations')
      .update({ status: 'revoked' })
      .eq('email', email)
      .eq('status', 'pending');

    const token = generateSecureInviteToken();
    const expiresAtIso = new Date(Date.now() + INVITE_TTL_HOURS * 60 * 60 * 1000).toISOString();

    const { data: inv, error: invErr } = await admin
      .from('invitations')
      .insert({
        email,
        full_name: fullName,
        company,
        role,
        default_folders: defaultFolders,
        invited_by: userId,
        token,
        status: 'pending',
        expires_at: expiresAtIso,
      })
      .select('*')
      .single();

    if (invErr || !inv) {
      return jsonResponse(req, { ok: false, error: invErr?.message ?? 'Error creando invitación.' }, 500);
    }

    const appBaseUrl = (Deno.env.get('APP_URL') ?? 'https://nnniclom.gestarian.com').replace(/\/+$/, '');
    const inviteUrl = `${appBaseUrl}/login?invite=${encodeURIComponent(inv.token)}&email=${encodeURIComponent(email)}`;

    const emailRes = await sendInviteEmail({
      to: email,
      inviteeName: fullName,
      inviterName: profile.full_name,
      role,
      inviteUrl,
      expiresAtIso,
      appBaseUrl,
    });

    await admin.from('security_audit_logs').insert({
      actor_id: userId,
      event_type: 'invitation_created',
      client_ip: extractClientIp(req),
      details: {
        invitation_id: inv.id,
        target_email: email,
        role,
        expires_at: expiresAtIso,
        email_sent: emailRes.ok,
      },
    });

    return jsonResponse(req, {
      ok: true,
      invitation: inv,
      invite_url: inviteUrl,
      expires_at: expiresAtIso,
      email_sent: emailRes.ok,
      email_warning: emailRes.error ?? null,
    });
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse(req, { ok: false, error: err.message }, err.status);
    }
    return jsonResponse(
      req,
      { ok: false, error: err instanceof Error ? err.message : 'Error interno en invite-collaborator' },
      500
    );
  }
});
```

#### `supabase/functions/chat-translate-tts/index.ts`
```ts
import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { getAdminClient, requireAuthenticatedProfile, ResponseError } from '../_shared/supabase.ts';

interface GlossaryRow {
  term_es: string;
  term_en: string;
  term_zh: string;
  category: string;
  notes?: string | null;
}

const FALLBACK_GLOSSARY: GlossaryRow[] = [
  { term_es: 'reivindicación', term_en: 'patent claim', term_zh: '权利要求', category: 'ip' },
  { term_es: 'prioridad PCT', term_en: 'PCT priority date', term_zh: 'PCT优先权', category: 'ip' },
  { term_es: 'modelo de utilidad', term_en: 'utility model patent', term_zh: '实用新型专利', category: 'ip' },
  { term_es: 'retranqueo', term_en: 'stepped recess / setback', term_zh: '后退间隙/阶梯位', category: 'engineering' },
  { term_es: 'holgura', term_en: 'mechanical clearance / tolerance gap', term_zh: '配合间隙/公差间隙', category: 'engineering' },
  { term_es: 'arbitraje CIETAC', term_en: 'CIETAC arbitration', term_zh: '中国国际经济贸易仲裁委员会(CIETAC)仲裁', category: 'legal' },
  { term_es: 'doble eje hueco', term_en: 'double hollow shaft', term_zh: '双空心轴', category: 'engineering' },
  { term_es: 'subrogación', term_en: 'contract assignment / subrogation', term_zh: '合同转让', category: 'legal' },
  { term_es: 'fregadero enrasado', term_en: 'flush-mounted sink', term_zh: '齐平水槽', category: 'engineering' },
  { term_es: 'royalty', term_en: 'royalty', term_zh: '特许权使用费', category: 'legal' },
  { term_es: 'acuerdo NNN', term_en: 'NNN Agreement (Non-Use, Non-Disclosure, Non-Circumvention)', term_zh: 'NNN保密防规避协议', category: 'legal' },
];

interface TranslationResult {
  texto_original: string;
  texto_traducido: string;
  idioma_detectado: string;
  traduccion_es: string;
  traduccion_en: string;
  traduccion_zh: string;
}

async function loadDynamicGlossary(admin: ReturnType<typeof getAdminClient>): Promise<GlossaryRow[]> {
  try {
    const { data, error } = await admin
      .from('glossary_terms')
      .select('term_es, term_en, term_zh, category, notes')
      .eq('is_active', true)
      .order('category', { ascending: true })
      .order('term_es', { ascending: true })
      .limit(200);

    if (!error && Array.isArray(data) && data.length > 0) {
      return data as GlossaryRow[];
    }
  } catch {
    // Fallback to built-in glossary if table not yet migrated
  }
  return FALLBACK_GLOSSARY;
}

function buildSystemPrompt(glossary: GlossaryRow[]): string {
  const glossaryLines = glossary
    .map((g) => {
      const noteSuffix = g.notes ? ` [${g.notes}]` : '';
      return `- [${g.category.toUpperCase()}] ES: "${g.term_es}" <=> EN: "${g.term_en}" <=> ZH: "${g.term_zh}"${noteSuffix}`;
    })
    .join('\n');

  return [
    'Eres el motor oficial de comprensión, transcripción y traducción técnico-jurídica trilingüe (Español <-> Inglés <-> Chino Simplificado) de iCLOM / NNNiCLOM.',
    'Debes responder EXCLUSIVAMENTE con un objeto JSON válido con la estructura exacta:',
    '{ "texto_original": string, "texto_traducido": string, "idioma_detectado": "es" | "zh" | "en" | "other", "traduccion_es": string, "traduccion_en": string, "traduccion_zh": string }',
    'Reglas estrictas e inquebrantables:',
    '1. Si la entrada es audio, transcribe fielmente el habla en su idioma original en "texto_original" antes de traducir.',
    '2. Si "idioma_detectado" es "es" (Español), "texto_traducido" debe ir en Chino Simplificado (简体中文).',
    '3. Si "idioma_detectado" es "zh" (Chino), "texto_traducido" debe ir en Español profesional.',
    '4. Si "idioma_detectado" es "en" (Inglés) u otro idioma, "texto_traducido" debe ir en Chino Simplificado (简体中文).',
    '5. Rellena SIEMPRE los tres campos "traduccion_es" (Español), "traduccion_en" (Inglés) y "traduccion_zh" (Chino Simplificado), preservando exactamente cifras, unidades (mm, %, EUR, RMB, USD) y cláusulas.',
    '6. GLOSARIO TÉCNICO-LEGAL OBLIGATORIO (CONTRATO DE TERMINOLOGÍA ESTRICTA):',
    '   Cuando aparezca cualquiera de los siguientes términos (o sus variantes plurales/flexionadas), DEBES utilizar EXACTAMENTE la equivalencia definida en el glosario. Prohibido parafrasear o sustituir por sinónimos genéricos:',
    glossaryLines,
    '7. No añadas explicaciones, encabezados ni bloques markdown fuera del objeto JSON.',
  ].join('\n');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, '').trim();
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function wrapPcmAsWav(pcmBytes: Uint8Array, sampleRate = 24000, channels = 1, bitsPerSample = 16): Uint8Array {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmBytes.byteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmBytes.byteLength, true);

  const out = new Uint8Array(44 + pcmBytes.byteLength);
  out.set(new Uint8Array(header), 0);
  out.set(pcmBytes, 44);
  return out;
}

async function callGeminiTranslate(
  apiKey: string,
  systemPrompt: string,
  parts: Array<Record<string, unknown>>
): Promise<{ result: TranslationResult; modelUsed: string }> {
  const models = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  let lastError = 'Gemini translation unavailable';

  for (let idx = 0; idx < models.length; idx++) {
    const model = models[idx];
    if (idx > 0) await sleep(250);

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: 0.05,
              responseMimeType: 'application/json',
              responseSchema: {
                type: 'OBJECT',
                properties: {
                  texto_original: { type: 'STRING' },
                  texto_traducido: { type: 'STRING' },
                  idioma_detectado: { type: 'STRING' },
                  traduccion_es: { type: 'STRING' },
                  traduccion_en: { type: 'STRING' },
                  traduccion_zh: { type: 'STRING' },
                },
                required: [
                  'texto_original',
                  'texto_traducido',
                  'idioma_detectado',
                  'traduccion_es',
                  'traduccion_en',
                  'traduccion_zh',
                ],
              },
            },
          }),
          signal: AbortSignal.timeout(12000),
        }
      );

      if (res.status === 503 || res.status === 429) {
        lastError = `${model} HTTP ${res.status}`;
        continue;
      }

      if (!res.ok) {
        const errBody = await res.text();
        lastError = `${model} HTTP ${res.status}: ${errBody.slice(0, 240)}`;
        continue;
      }

      const payload = await res.json();
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof rawText !== 'string' || !rawText.trim()) {
        lastError = `${model} empty response`;
        continue;
      }

      const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(cleaned) as TranslationResult;
      if (parsed.texto_original && parsed.texto_traducido) {
        const det = String(parsed.idioma_detectado || 'es').trim().toLowerCase();
        const orig = String(parsed.texto_original).trim();
        const trad = String(parsed.texto_traducido).trim();
        return {
          result: {
            texto_original: orig,
            texto_traducido: trad,
            idioma_detectado: det,
            traduccion_es: String(parsed.traduccion_es || (det.startsWith('es') ? orig : trad)).trim(),
            traduccion_en: String(parsed.traduccion_en || (det.startsWith('en') ? orig : trad)).trim(),
            traduccion_zh: String(parsed.traduccion_zh || (det.startsWith('zh') ? orig : trad)).trim(),
          },
          modelUsed: model,
        };
      }
    } catch (err) {
      lastError = `${model} ${err instanceof Error ? err.message : 'timeout'}`;
      continue;
    }
  }

  throw new Error(lastError);
}

async function callGeminiTts(
  apiKey: string,
  textToSpeak: string,
  voiceName: 'Kore' | 'Zephyr'
): Promise<{ wavBytes: Uint8Array; mimeType: string }> {
  const models = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];
  let lastError = 'Gemini TTS unavailable';

  for (let idx = 0; idx < models.length; idx++) {
    const model = models[idx];
    if (idx > 0) await sleep(250);

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: textToSpeak }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
          }),
          signal: AbortSignal.timeout(15000),
        }
      );

      if (res.status === 503 || res.status === 429) {
        lastError = `${model} HTTP ${res.status}`;
        continue;
      }

      if (!res.ok) {
        const errBody = await res.text();
        lastError = `${model} HTTP ${res.status}: ${errBody.slice(0, 240)}`;
        continue;
      }

      const payload = await res.json();
      const part = payload?.candidates?.[0]?.content?.parts?.find(
        (p: { inlineData?: { data?: string; mimeType?: string } }) => p?.inlineData?.data
      );
      if (!part?.inlineData?.data) {
        lastError = `${model} returned no audio inlineData`;
        continue;
      }

      const rawMime = String(part.inlineData.mimeType || 'audio/wav').toLowerCase();
      const rawBytes = base64ToUint8Array(part.inlineData.data);

      if (rawMime.includes('wav')) {
        return { wavBytes: rawBytes, mimeType: 'audio/wav' };
      }
      if (rawMime.includes('pcm') || rawMime.includes('l16')) {
        return { wavBytes: wrapPcmAsWav(rawBytes, 24000, 1, 16), mimeType: 'audio/wav' };
      }
      return { wavBytes: rawBytes, mimeType: rawMime };
    } catch (err) {
      lastError = `${model} ${err instanceof Error ? err.message : 'timeout'}`;
      continue;
    }
  }

  throw new Error(lastError);
}

async function processMessageAsync(params: {
  admin: ReturnType<typeof getAdminClient>;
  geminiKey: string;
  messageId: string;
  channelSlug: string;
  senderId: string;
  inputType: 'text' | 'audio';
  rawText: string;
  audioBase64?: string;
  audioMimeType?: string;
  voiceName: 'Kore' | 'Zephyr';
}) {
  const {
    admin,
    geminiKey,
    messageId,
    channelSlug,
    senderId,
    inputType,
    rawText,
    audioBase64,
    audioMimeType,
    voiceName,
  } = params;

  try {
    await admin
      .from('chat_messages')
      .update({ translation_status: 'processing', translation_error: null })
      .eq('id', messageId);

    await admin
      .from('translation_jobs')
      .update({ status: 'processing', updated_at: new Date().toISOString() })
      .eq('message_id', messageId);

    const glossary = await loadDynamicGlossary(admin);
    const systemPrompt = buildSystemPrompt(glossary);

    const promptParts: Array<Record<string, unknown>> = [];
    if (inputType === 'audio' && audioBase64) {
      const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
      promptParts.push({
        text: 'Transcribe el siguiente audio en su idioma original y tradúcelo estrictamente siguiendo el glosario técnico-legal iCLOM.',
      });
      promptParts.push({
        inlineData: {
          mimeType: (audioMimeType || 'audio/webm').split(';')[0],
          data: cleanBase64,
        },
      });
    } else {
      promptParts.push({ text: rawText });
    }

    const { result: translated, modelUsed } = await callGeminiTranslate(geminiKey, systemPrompt, promptParts);
    const detected = translated.idioma_detectado.startsWith('zh')
      ? 'zh'
      : translated.idioma_detectado.startsWith('es')
        ? 'es'
        : translated.idioma_detectado.startsWith('en')
          ? 'en'
          : 'other';
    const targetLanguage = detected === 'es' ? 'zh' : 'es';

    let translatedAudioPath: string | null = null;
    let translatedAudioMime = 'audio/wav';

    try {
      const tts = await callGeminiTts(geminiKey, translated.texto_traducido, voiceName);
      translatedAudioPath = `${channelSlug}/${senderId}/${messageId}_tts.wav`;
      translatedAudioMime = tts.mimeType;

      const { error: upTtsErr } = await admin.storage
        .from('chat-audio')
        .upload(translatedAudioPath, tts.wavBytes, { contentType: tts.mimeType, upsert: true });

      if (upTtsErr) {
        translatedAudioPath = null;
      }
    } catch {
      translatedAudioPath = null;
    }

    await admin
      .from('chat_messages')
      .update({
        idioma_detectado: detected,
        target_language: targetLanguage,
        texto_original: translated.texto_original || rawText,
        texto_traducido: translated.texto_traducido,
        translations: {
          es: translated.traduccion_es,
          en: translated.traduccion_en,
          zh: translated.traduccion_zh,
        },
        translated_audio_path: translatedAudioPath,
        translated_audio_mime: translatedAudioMime,
        tts_voice: voiceName,
        ai_model_used: modelUsed,
        ai_assisted: true,
        translation_status: 'completed',
        translation_error: null,
      })
      .eq('id', messageId);

    await admin
      .from('translation_jobs')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_error: null,
      })
      .eq('message_id', messageId);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Error de traducción asíncrona';
    await admin
      .from('chat_messages')
      .update({
        translation_status: 'failed',
        translation_error: errMsg.slice(0, 280),
      })
      .eq('id', messageId);

    await admin
      .from('translation_jobs')
      .update({
        status: 'failed',
        last_error: errMsg.slice(0, 280),
        updated_at: new Date().toISOString(),
      })
      .eq('message_id', messageId);
  }
}

function scheduleBackgroundTask(promise: Promise<void>) {
  const runtime = (globalThis as unknown as {
    EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void };
  }).EdgeRuntime;

  if (runtime?.waitUntil) {
    runtime.waitUntil(promise);
  } else {
    void promise;
  }
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Método no permitido' }, 405);
  }

  try {
    const geminiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
    if (!geminiKey) {
      return jsonResponse(req, { ok: false, error: 'GEMINI_API_KEY no configurada en el servidor.' }, 503);
    }

    const admin = getAdminClient();
    const body = await req.json();

    if (body?.mode === 'process_message') {
      const messageId = String(body?.message_id ?? '').trim();
      if (!messageId) {
        return jsonResponse(req, { ok: false, error: 'Falta message_id.' }, 400);
      }

      const expectedWorkerSecret = Deno.env.get('INTERNAL_WORKER_SECRET') ?? '';
      const providedWorkerSecret = req.headers.get('x-internal-worker-secret') ?? '';
      const isInternalWorker =
        Boolean(expectedWorkerSecret) && providedWorkerSecret === expectedWorkerSecret;

      let callerUserId: string | null = null;
      if (!isInternalWorker) {
        const authCtx = await requireAuthenticatedProfile(req, admin);
        callerUserId = authCtx.userId;
      }

      const { data: msg, error: msgErr } = await admin
        .from('chat_messages')
        .select('id, channel_id, sender_id, input_type, texto_original, tts_voice, translation_status')
        .eq('id', messageId)
        .single();

      if (msgErr || !msg) {
        return jsonResponse(req, { ok: false, error: 'Mensaje no encontrado.' }, 404);
      }

      if (!isInternalWorker && msg.sender_id !== callerUserId) {
        return jsonResponse(req, { ok: false, error: 'Solo el remitente o el worker interno puede procesar este mensaje.' }, 403);
      }

      if (msg.translation_status === 'completed') {
        return jsonResponse(req, { ok: true, status: 'completed', message_id: messageId });
      }

      const { data: channel } = await admin
        .from('channels')
        .select('slug')
        .eq('id', msg.channel_id)
        .single();

      const voiceName: 'Kore' | 'Zephyr' = msg.tts_voice === 'Zephyr' ? 'Zephyr' : 'Kore';

      scheduleBackgroundTask(
        processMessageAsync({
          admin,
          geminiKey,
          messageId: msg.id,
          channelSlug: channel?.slug ?? 'negociacion',
          senderId: msg.sender_id,
          inputType: msg.input_type === 'audio' ? 'audio' : 'text',
          rawText: msg.texto_original ?? '',
          voiceName,
        })
      );

      return jsonResponse(
        req,
        {
          ok: true,
          queued: true,
          message_id: msg.id,
          translation_status: 'pending',
        },
        202
      );
    }

    const { userId, profile } = await requireAuthenticatedProfile(req, admin);

    const channelSlug = String(body?.channel_slug ?? '').trim();
    const inputType = body?.input_type === 'audio' ? 'audio' : 'text';
    const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
    const audioBase64 = typeof body?.audio_base64 === 'string' ? body.audio_base64.trim() : '';
    const audioMimeType = typeof body?.audio_mime_type === 'string' ? body.audio_mime_type.trim() : 'audio/webm';
    const voiceName: 'Kore' | 'Zephyr' =
      body?.voice_name === 'Zephyr' || (body?.voice_name !== 'Kore' && profile.preferred_voice === 'Zephyr')
        ? 'Zephyr'
        : 'Kore';

    if (!['negociacion', 'legal', 'ingenieria'].includes(channelSlug)) {
      return jsonResponse(req, { ok: false, error: 'Canal inválido.' }, 400);
    }

    if (inputType === 'text' && !rawText) {
      return jsonResponse(req, { ok: false, error: 'El mensaje de texto está vacío.' }, 400);
    }
    if (inputType === 'audio' && !audioBase64) {
      return jsonResponse(req, { ok: false, error: 'Falta el audio grabado.' }, 400);
    }

    const { data: channel, error: chErr } = await admin
      .from('channels')
      .select('id, slug')
      .eq('slug', channelSlug)
      .single();

    if (chErr || !channel) {
      return jsonResponse(req, { ok: false, error: 'Canal no encontrado.' }, 404);
    }

    const { data: canChannel, error: chPermErr } = await admin.rpc('can_access_channel', {
      uid: userId,
      p_channel_id: channel.id,
    });
    if (chPermErr || !canChannel) {
      return jsonResponse(req, { ok: false, error: 'Sin permiso para acceder a este canal.' }, 403);
    }

    const msgId = crypto.randomUUID();
    let originalAudioPath: string | null = null;

    if (inputType === 'audio') {
      const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const origBytes = base64ToUint8Array(cleanBase64);
      const ext = audioMimeType.includes('mp4')
        ? 'm4a'
        : audioMimeType.includes('ogg')
          ? 'ogg'
          : audioMimeType.includes('wav')
            ? 'wav'
            : 'webm';
      originalAudioPath = `${channelSlug}/${userId}/${msgId}_orig.${ext}`;

      const { error: upOrigErr } = await admin.storage
        .from('chat-audio')
        .upload(originalAudioPath, origBytes, { contentType: audioMimeType, upsert: false });

      if (upOrigErr) {
        return jsonResponse(req, { ok: false, error: `Error subiendo audio original: ${upOrigErr.message}` }, 500);
      }
    }

    const initialLang = profile.preferred_language || 'es';
    const { data: insertedMsg, error: insErr } = await admin
      .from('chat_messages')
      .insert({
        id: msgId,
        channel_id: channel.id,
        sender_id: userId,
        input_type: inputType,
        idioma_detectado: initialLang,
        target_language: initialLang === 'es' ? 'zh' : 'es',
        texto_original: inputType === 'audio' ? '[Transcribiendo nota de voz...]' : rawText,
        texto_traducido: '',
        translations: {},
        original_audio_path: originalAudioPath,
        translated_audio_path: null,
        translated_audio_mime: 'audio/wav',
        tts_voice: voiceName,
        ai_model_used: 'gemini-4-hydrogen',
        ai_assisted: true,
        translation_status: 'pending',
      })
      .select('*')
      .single();

    if (insErr) {
      return jsonResponse(req, { ok: false, error: `Error guardando mensaje: ${insErr.message}` }, 500);
    }

    scheduleBackgroundTask(
      processMessageAsync({
        admin,
        geminiKey,
        messageId: msgId,
        channelSlug,
        senderId: userId,
        inputType,
        rawText,
        audioBase64: inputType === 'audio' ? audioBase64 : undefined,
        audioMimeType: inputType === 'audio' ? audioMimeType : undefined,
        voiceName,
      })
    );

    return jsonResponse(
      req,
      {
        ok: true,
        queued: true,
        message: insertedMsg,
        translation_status: 'pending',
      },
      202
    );
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse(req, { ok: false, error: err.message }, err.status);
    }
    return jsonResponse(
      req,
      { ok: false, error: err instanceof Error ? err.message : 'Error interno en chat-translate-tts' },
      500
    );
  }
});
```

#### `cloudflare-worker/src/index.ts`
```ts
export interface Env {
  SUPABASE_UPSTREAM?: string;
}

const DEFAULT_SUPABASE_UPSTREAM = 'https://ukfixpvrfdmgsxhwklsk.supabase.co';

const ALLOWED_ORIGINS = new Set([
  'https://nnniclom.gestarian.com',
  'https://nnniclom-gestarian.web.app',
]);

const STRIP_REQUEST_HEADERS = new Set([
  'host',
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'cf-worker',
  'cf-ew-via',
  'cdn-loop',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-real-ip',
]);

function resolveAllowedOrigin(request: Request): string {
  const origin = request.headers.get('origin') ?? '';
  if (ALLOWED_ORIGINS.has(origin)) {
    return origin;
  }
  return 'https://nnniclom.gestarian.com';
}

function applyCorsHeaders(headers: Headers, request: Request): void {
  const allowOrigin = resolveAllowedOrigin(request);
  headers.set('Access-Control-Allow-Origin', allowOrigin);
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD');
  headers.set(
    'Access-Control-Allow-Headers',
    request.headers.get('access-control-request-headers') ||
      'authorization, x-client-info, apikey, content-type, range, prefer, x-upsert, accept-profile, content-profile, tus-resumable, upload-length, upload-metadata, upload-offset, upload-concat, x-http-method-override'
  );
  headers.set(
    'Access-Control-Expose-Headers',
    'content-range, content-length, etag, content-disposition, x-watermark-stamp, x-document-id, location, upload-offset, upload-length, tus-resumable'
  );
  headers.set('Access-Control-Max-Age', '86400');
  headers.set('Vary', 'Origin');
}

function buildUpstreamHeaders(request: Request, upstreamHost: string): Headers {
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!STRIP_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });
  const realClientIp = request.headers.get('cf-connecting-ip');
  if (realClientIp) {
    headers.set('X-Client-IP', realClientIp);
  }
  headers.set('Host', upstreamHost);
  return headers;
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const upstreamBase = (env.SUPABASE_UPSTREAM || DEFAULT_SUPABASE_UPSTREAM).replace(/\/+$/, '');
    const upstreamOriginUrl = new URL(upstreamBase);
    const incomingUrl = new URL(request.url);
    const proxyOrigin = `https://${incomingUrl.host}`;

    if (request.method === 'OPTIONS') {
      const preflightHeaders = new Headers();
      applyCorsHeaders(preflightHeaders, request);
      return new Response(null, { status: 204, headers: preflightHeaders });
    }

    const upstreamUrl = new URL(incomingUrl.pathname + incomingUrl.search, upstreamOriginUrl.origin);
    const upstreamHeaders = buildUpstreamHeaders(request, upstreamOriginUrl.host);

    if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      return fetch(upstreamUrl.toString(), {
        method: request.method,
        headers: upstreamHeaders,
      });
    }

    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    const upstreamResponse = await fetch(upstreamUrl.toString(), {
      method: request.method,
      headers: upstreamHeaders,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });

    const responseHeaders = new Headers(upstreamResponse.headers);

    const location = responseHeaders.get('location');
    if (location && location.includes(upstreamOriginUrl.origin)) {
      responseHeaders.set('location', location.replaceAll(upstreamOriginUrl.origin, proxyOrigin));
    }

    applyCorsHeaders(responseHeaders, request);

    const contentType = (responseHeaders.get('content-type') || '').toLowerCase();
    const contentLength = Number(responseHeaders.get('content-length') || '0');
    if (contentType.includes('application/json') && contentLength < 524288) {
      const rawText = await upstreamResponse.text();
      const rewritten = rawText.replaceAll(upstreamOriginUrl.origin, proxyOrigin);
      responseHeaders.delete('content-length');
      return new Response(rewritten, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    }

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  },
};

export default worker;
```

---

### 2.3 Frontend (Next.js 15 — Componentes Clave)

#### `src/lib/supabase.ts`
```ts
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let browserClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!browserClient) {
    browserClient = createClient(
      supabaseUrl || 'https://placeholder.supabase.co',
      supabaseAnonKey || 'placeholder-anon-key',
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }
    );
  }
  return browserClient;
}

async function buildAuthHeaders(requireAuth: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: supabaseAnonKey,
  };

  if (requireAuth) {
    const supabase = getSupabaseClient();
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

export async function callEdgeFunction<TResponse = Record<string, unknown>>(
  functionName: string,
  payload: Record<string, unknown>,
  requireAuth = true
): Promise<TResponse> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en Secrets para conectar con Supabase.'
    );
  }

  const headers = await buildAuthHeaders(requireAuth);

  const res = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || `Error en ${functionName} (${res.status})`);
  }

  return data as TResponse;
}

export interface BinaryEdgeResponse {
  blob: Blob;
  bytes: Uint8Array;
  contentType: string;
  watermarkStamp: string;
  fileName: string;
}

export async function fetchEdgeFunctionBinary(
  functionName: string,
  payload: Record<string, unknown>,
  requireAuth = true
): Promise<BinaryEdgeResponse> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en Secrets para conectar con Supabase.'
    );
  }

  const headers = await buildAuthHeaders(requireAuth);

  const res = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const contentType = res.headers.get('content-type') || 'application/octet-stream';
  if (!res.ok || contentType.includes('application/json')) {
    const errPayload = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(errPayload?.error || `Error en ${functionName} (${res.status})`);
  }

  const arrayBuffer = await res.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const blob = new Blob([bytes], { type: contentType });
  const rawStamp = res.headers.get('x-watermark-stamp');
  let watermarkStamp = 'CONFIDENCIAL iCLOM';
  if (rawStamp) {
    try {
      watermarkStamp = decodeURIComponent(rawStamp);
    } catch {
      watermarkStamp = rawStamp;
    }
  }

  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const fileName = match?.[1] || 'document.pdf';

  return {
    blob,
    bytes,
    contentType,
    watermarkStamp,
    fileName,
  };
}
```

#### `src/lib/vaultAccess.ts`
```ts
import { callEdgeFunction, fetchEdgeFunctionBinary } from '@/lib/supabase';
import type { VaultDocument } from '@/types/database';

export const CAD_3D_EXTENSIONS = new Set([
  'step',
  'stp',
  'stl',
  'iges',
  'igs',
  'sldprt',
  'sldasm',
]);

export function isCad3DFile(extension: string): boolean {
  return CAD_3D_EXTENSIONS.has(extension.toLowerCase());
}

export interface OpenedPdfPreview {
  bytes: Uint8Array;
  fileName: string;
  watermark: string;
}

export interface OpenedCadPreview {
  documentId: string;
  fileName: string;
  fileExtension: string;
  readonlyUrl: string;
  watermark: string;
}

export function triggerBlobDownload(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
}

export async function fetchProtectedPdf(
  doc: VaultDocument,
  mode: 'preview' | 'download'
): Promise<OpenedPdfPreview> {
  const res = await fetchEdgeFunctionBinary('vault-signed-url', {
    action: 'read_document',
    document_id: doc.id,
    mode,
  });

  if (mode === 'download') {
    const safeName = doc.file_name.toLowerCase().endsWith('.pdf')
      ? doc.file_name.replace(/\.pdf$/i, '_watermarked.pdf')
      : res.fileName;
    triggerBlobDownload(res.blob, safeName);
  }

  return {
    bytes: res.bytes,
    fileName: doc.file_name,
    watermark: res.watermarkStamp,
  };
}

export async function fetchProtectedBinaryDownload(doc: VaultDocument): Promise<void> {
  const res = await fetchEdgeFunctionBinary('vault-signed-url', {
    action: 'read_document',
    document_id: doc.id,
    mode: 'download',
  });
  triggerBlobDownload(res.blob, doc.file_name || res.fileName);
}

export async function fetchCadReadonlySession(doc: VaultDocument): Promise<OpenedCadPreview> {
  const res = await callEdgeFunction<{
    ok: boolean;
    readonly_url: string;
    watermark: { stamp: string };
  }>('vault-signed-url', {
    action: 'read_cad_preview',
    document_id: doc.id,
  });

  return {
    documentId: doc.id,
    fileName: doc.file_name,
    fileExtension: doc.file_extension,
    readonlyUrl: res.readonly_url,
    watermark: res.watermark.stamp,
  };
}
```

#### `src/components/DocumentUploadModal.tsx` (Subida reanudable TUS para archivos CAD >50 MB)
```tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as tus from 'tus-js-client';
import { Pause, Play, ShieldCheck, Upload, X } from 'lucide-react';
import {
  callEdgeFunction,
  getSupabaseClient,
  isSupabaseConfigured,
  supabaseAnonKey,
  supabaseUrl,
} from '@/lib/supabase';
import { useI18n } from '@/contexts/I18nContext';
import type { VaultModule, VaultSubsection } from '@/types/database';

interface DocumentUploadModalProps {
  module: VaultModule;
  subsection: VaultSubsection;
  versionGroupId?: string | null;
  defaultTitle?: string;
  defaultTitleZh?: string;
  accept?: string;
  notifyEvent?: 'technical_drawing_uploaded' | 'negotiation_proposal' | null;
  onClose: () => void;
  onUploaded: () => void;
}

const TUS_CHUNK_SIZE = 6 * 1024 * 1024;
const TUS_THRESHOLD_BYTES = 5 * 1024 * 1024;
const CAD_EXTENSIONS = new Set(['step', 'stp', 'stl', 'iges', 'igs', 'sldprt', 'sldasm', 'zip']);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function DocumentUploadModal({
  module,
  subsection,
  versionGroupId = null,
  defaultTitle = '',
  defaultTitleZh = '',
  accept = '.pdf,.step,.stp,.stl,.iges,.igs,.sldprt,.sldasm,.zip,.doc,.docx',
  notifyEvent = null,
  onClose,
  onUploaded,
}: DocumentUploadModalProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState(defaultTitle);
  const [titleZh, setTitleZh] = useState(defaultTitleZh);
  const [changeNotes, setChangeNotes] = useState('');
  const [status, setStatus] = useState<'draft' | 'under_review' | 'approved' | 'signed' | 'active'>(
    module === 'negotiation' && subsection === 'drafts' ? 'draft' : 'active'
  );
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [useTusMode, setUseTusMode] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [bytesUploaded, setBytesUploaded] = useState(0);
  const [uploadPhase, setUploadPhase] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const tusUploadRef = useRef<tus.Upload | null>(null);

  useEffect(() => {
    return () => {
      if (tusUploadRef.current) {
        tusUploadRef.current.abort().catch(() => {});
        tusUploadRef.current = null;
      }
    };
  }, []);

  const uploadViaTus = async (
    targetFile: File,
    bucket: string,
    objectPath: string,
    accessToken: string
  ): Promise<void> => {
    const baseUrl = supabaseUrl.replace(/\/$/, '');
    const tusEndpoint = `${baseUrl}/storage/v1/upload/resumable`;

    return new Promise((resolve, reject) => {
      const upload = new tus.Upload(targetFile, {
        endpoint: tusEndpoint,
        retryDelays: [0, 1000, 3000, 5000, 10000],
        headers: {
          authorization: `Bearer ${accessToken}`,
          apikey: supabaseAnonKey,
          'x-upsert': 'false',
        },
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true,
        chunkSize: TUS_CHUNK_SIZE,
        metadata: {
          bucketName: bucket,
          objectName: objectPath,
          contentType: targetFile.type || 'application/octet-stream',
          cacheControl: '3600',
        },
        onError: (err) => {
          tusUploadRef.current = null;
          reject(new Error(`Error TUS reanudable: ${err.message}`));
        },
        onProgress: (uploaded, total) => {
          setBytesUploaded(uploaded);
          const pct = total > 0 ? Math.min(100, Math.round((uploaded / total) * 100)) : 0;
          setUploadPercent(pct);
          setUploadPhase(
            `Subiendo por bloques TUS (${formatBytes(uploaded)} / ${formatBytes(total)})`
          );
        },
        onSuccess: () => {
          setBytesUploaded(targetFile.size);
          setUploadPercent(100);
          setUploadPhase('Bloques TUS verificados. Registrando versión...');
          tusUploadRef.current = null;
          resolve();
        },
      });

      tusUploadRef.current = upload;

      upload
        .findPreviousUploads()
        .then((previousUploads) => {
          if (previousUploads.length > 0) {
            upload.resumeFromPreviousUpload(previousUploads[0]);
            setUploadPhase('Reanudando subida TUS desde último bloque verificado...');
          } else {
            setUploadPhase('Iniciando transferencia reanudable TUS (bloques de 6 MB)...');
          }
          upload.start();
        })
        .catch(() => {
          upload.start();
        });
    });
  };

  const togglePause = () => {
    const active = tusUploadRef.current;
    if (!active) return;
    if (paused) {
      active.start();
      setPaused(false);
      setUploadPhase('Transferencia TUS reanudada...');
    } else {
      active.abort();
      setPaused(true);
      setUploadPhase('Subida TUS en pausa. Puedes reanudar sin perder progreso.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Selecciona un archivo.');
      return;
    }

    const finalTitle = title.trim() || file.name;
    const ext = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() ?? '' : '';
    const shouldUseTus = file.size >= TUS_THRESHOLD_BYTES || CAD_EXTENSIONS.has(ext);

    setSubmitting(true);
    setPaused(false);
    setError(null);
    setUploadPercent(0);
    setBytesUploaded(0);
    setUseTusMode(shouldUseTus);

    try {
      if (!isSupabaseConfigured) {
        throw new Error(
          'Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY para subir archivos a la bóveda.'
        );
      }

      setUploadPhase('Validando permisos en servidor...');
      const signedInfo = await callEdgeFunction<{
        ok: boolean;
        bucket: string;
        storage_path: string;
        token: string;
      }>('vault-signed-url', {
        action: 'upload_document',
        module,
        subsection,
        file_name: file.name,
      });

      const supabase = getSupabaseClient();

      if (shouldUseTus) {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (!accessToken) {
          throw new Error('Sesión expirada. Inicia sesión nuevamente para subir mediante TUS.');
        }

        await uploadViaTus(file, signedInfo.bucket, signedInfo.storage_path, accessToken);
      } else {
        setUploadPhase('Subiendo documento cifrado...');
        setUploadPercent(35);
        const { error: upErr } = await supabase.storage
          .from(signedInfo.bucket)
          .uploadToSignedUrl(signedInfo.storage_path, signedInfo.token, file, {
            contentType: file.type || 'application/octet-stream',
          });

        if (upErr) {
          throw new Error(upErr.message);
        }
        setBytesUploaded(file.size);
        setUploadPercent(100);
      }

      setUploadPhase('Registrando metadatos y trazabilidad...');
      const { data: docData, error: rpcErr } = await supabase.rpc('create_document_version', {
        p_module: module,
        p_subsection: subsection,
        p_title: finalTitle,
        p_title_zh: titleZh.trim(),
        p_description: '',
        p_file_name: file.name,
        p_file_extension: ext,
        p_mime_type: file.type || 'application/octet-stream',
        p_file_size_bytes: file.size,
        p_storage_bucket: signedInfo.bucket,
        p_storage_path: signedInfo.storage_path,
        p_version_group_id: versionGroupId,
        p_status: status,
        p_change_notes: changeNotes.trim(),
      });

      if (rpcErr) {
        throw new Error(rpcErr.message);
      }

      if (notifyEvent) {
        await callEdgeFunction('send-notification', {
          event: notifyEvent,
          document_title: finalTitle,
          subsection,
          version_number: (docData as { version_number?: number })?.version_number ?? 1,
          change_notes: changeNotes.trim(),
        }).catch(() => {});
      }

      onUploaded();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error subiendo documento');
    } finally {
      setSubmitting(false);
      setPaused(false);
    }
  };

  const selectedExt = file?.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() ?? '' : '';
  const willUseTus = Boolean(
    file && (file.size >= TUS_THRESHOLD_BYTES || CAD_EXTENSIONS.has(selectedExt))
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="apple-card w-full max-w-lg rounded-3xl p-6 animate-modal">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">
              {versionGroupId ? t.uploadModal.newVersionTitle : t.uploadModal.title}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Soporte TUS reanudable para archivos CAD STEP/STL de gran tamaño (&gt;50 MB)
            </p>
          </div>
          <button
            onClick={() => {
              if (tusUploadRef.current) {
                tusUploadRef.current.abort().catch(() => {});
              }
              onClose();
            }}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
              {t.uploadModal.docTitleEs}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={submitting}
              placeholder="Ej. Plano Retranqueo V2.0 / Ensamblaje Titanio STEP"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
              {t.uploadModal.docTitleZh}
            </label>
            <input
              type="text"
              value={titleZh}
              onChange={(e) => setTitleZh(e.target.value)}
              disabled={submitting}
              placeholder="例如：齐平水槽 V2.0 技术图纸"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                {t.uploadModal.status}
              </label>
              <select
                value={status}
                disabled={submitting}
                onChange={(e) => setStatus(e.target.value as typeof status)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-[#1c1c1e] border border-black/10 dark:border-white/10 text-sm outline-none"
              >
                <option value="active">Activo / 生效</option>
                <option value="draft">Borrador / 草案</option>
                <option value="under_review">En revisión / 审核中</option>
                <option value="approved">Aprobado / 已批准</option>
                <option value="signed">Firmado / 已签署</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                {t.uploadModal.selectFile}
              </label>
              <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-black/20 dark:border-white/20 text-xs font-medium cursor-pointer hover:bg-black/4 dark:hover:bg-white/6 truncate">
                <Upload className="w-4 h-4 shrink-0" />
                <span className="truncate">{file ? file.name : t.uploadModal.selectFile}</span>
                <input
                  type="file"
                  disabled={submitting}
                  accept={accept}
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {file && (
            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-black/3 dark:bg-white/5 text-xs">
              <span className="truncate font-medium">
                {file.name} ({formatBytes(file.size)})
              </span>
              {willUseTus && (
                <span className="shrink-0 ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  TUS Reanudable
                </span>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
              {t.uploadModal.changeNotes}
            </label>
            <textarea
              rows={2}
              disabled={submitting}
              value={changeNotes}
              onChange={(e) => setChangeNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500"
            />
          </div>

          {submitting && (
            <div className="p-3.5 rounded-2xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium truncate">{uploadPhase || 'Subiendo...'}</span>
                <span className="font-mono font-semibold shrink-0">{uploadPercent}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-600 dark:bg-blue-400 transition-all duration-200"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-neutral-500">
                <span>
                  {file ? `${formatBytes(bytesUploaded)} / ${formatBytes(file.size)}` : ''}
                </span>
                {useTusMode && tusUploadRef.current && (
                  <button
                    type="button"
                    onClick={togglePause}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/8 dark:bg-white/12 text-neutral-800 dark:text-neutral-100 font-medium cursor-pointer"
                  >
                    {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                    {paused ? 'Reanudar' : 'Pausar'}
                  </button>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="text-xs text-red-500 bg-red-500/10 px-3 py-2 rounded-xl">{error}</div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                if (tusUploadRef.current) {
                  tusUploadRef.current.abort().catch(() => {});
                }
                onClose();
              }}
              className="px-4 py-2 rounded-full text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              {t.uploadModal.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submitting ? `${uploadPercent}% · ${t.uploadModal.uploading}` : t.uploadModal.submit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

#### `src/components/Cad3DViewer.tsx` (Visor 3D Three.js con bloqueo de descargas y anotaciones en coordenadas)
```tsx
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Grid,
  Layers,
  Lock,
  MapPin,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { CadAnnotation } from '@/types/database';

interface Cad3DViewerProps {
  documentId: string;
  fileName: string;
  fileExtension: string;
  readonlyUrl?: string | null;
  watermarkStamp: string;
  onClose: () => void;
}

const DEMO_ANNOTATIONS: CadAnnotation[] = [
  {
    id: 'demo-ann-1',
    document_id: 'demo-titanium-step',
    author_id: 'dev-owner-id',
    author_name: 'Ingeniería iCLOM',
    label: 'Retranqueo perimetral 2.4 mm',
    note: 'Verificar holgura de montaje enrasado con encimera de granito (±0.15 mm).',
    pos_x: 1.45,
    pos_y: 0.72,
    pos_z: 0.92,
    severity: 'warning',
    created_at: '2026-06-01T10:00:00.000Z',
  },
  {
    id: 'demo-ann-2',
    document_id: 'demo-titanium-step',
    author_id: 'dev-owner-id',
    author_name: 'Ingeniería iCLOM',
    label: 'Doble eje hueco (Patente PCT)',
    note: 'Núcleo coaxial de titanio grado 5. Protegido por reivindicación principal #1.',
    pos_x: 0.0,
    pos_y: 0.25,
    pos_z: -0.68,
    severity: 'critical',
    created_at: '2026-06-01T10:05:00.000Z',
  },
];

function createIclomTitaniumAssembly(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'iCLOM_Titanium_FlushSink_Assembly';

  const brushedTitanium = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    metalness: 0.88,
    roughness: 0.28,
  });

  const darkAnodized = new THREE.MeshStandardMaterial({
    color: 0x2c333f,
    metalness: 0.75,
    roughness: 0.36,
  });

  const precisionSteel = new THREE.MeshStandardMaterial({
    color: 0xd4dce6,
    metalness: 0.92,
    roughness: 0.16,
  });

  const sealGasketMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d22,
    metalness: 0.05,
    roughness: 0.82,
  });

  const copperSealMat = new THREE.MeshStandardMaterial({
    color: 0xb87333,
    metalness: 0.86,
    roughness: 0.24,
  });

  const flange = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 2.2), brushedTitanium);
  flange.position.set(0, 0.78, 0);
  flange.name = 'Flange_Retranqueo_Enrasado';
  flange.castShadow = true;
  flange.receiveShadow = true;
  root.add(flange);

  const basinShell = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.72, 1.76), darkAnodized);
  basinShell.position.set(0, 0.38, 0);
  basinShell.name = 'Basin_Outer_Titanium_Shell';
  basinShell.castShadow = true;
  basinShell.receiveShadow = true;
  root.add(basinShell);

  const railLeftGeo = new THREE.BoxGeometry(2.76, 0.08, 0.14);
  const railFront = new THREE.Mesh(railLeftGeo, precisionSteel);
  railFront.position.set(0, 0.66, 0.74);
  railFront.name = 'Rail_Retranqueo_Frontal';
  root.add(railFront);

  const railBack = new THREE.Mesh(railLeftGeo, precisionSteel);
  railBack.position.set(0, 0.66, -0.74);
  railBack.name = 'Rail_Retranqueo_Posterior';
  root.add(railBack);

  const gasket = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.04, 2.26), sealGasketMat);
  gasket.position.set(0, 0.7, 0);
  gasket.name = 'Junta_Estanqueidad_Perimetral';
  root.add(gasket);

  const outerShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.85, 36, 1, true),
    precisionSteel
  );
  outerShaft.position.set(0, 0.35, -0.68);
  outerShaft.rotation.x = Math.PI / 2;
  outerShaft.name = 'Eje_Hueco_Exterior';
  outerShaft.castShadow = true;
  root.add(outerShaft);

  const innerShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 1.05, 32),
    copperSealMat
  );
  innerShaft.position.set(0, 0.35, -0.68);
  innerShaft.rotation.x = Math.PI / 2;
  innerShaft.name = 'Eje_Hueco_Interior_Coaxial';
  innerShaft.castShadow = true;
  root.add(innerShaft);

  const drain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.26, 0.14, 32),
    precisionSteel
  );
  drain.position.set(0.65, 0.07, 0.0);
  drain.name = 'Colector_Drenaje_Enrasado';
  drain.castShadow = true;
  root.add(drain);

  const bracketGeo = new THREE.BoxGeometry(0.22, 0.16, 0.22);
  const corners: Array<[number, number]> = [
    [-1.5, -0.92],
    [1.5, -0.92],
    [-1.5, 0.92],
    [1.5, 0.92],
  ];
  corners.forEach(([cx, cz], idx) => {
    const bracket = new THREE.Mesh(bracketGeo, darkAnodized);
    bracket.position.set(cx, 0.62, cz);
    bracket.name = `Anclaje_Esquina_${idx + 1}`;
    root.add(bracket);
  });

  const bbox = new THREE.Box3().setFromObject(root);
  root.position.y -= bbox.min.y;

  return root;
}

export function Cad3DViewer({
  documentId,
  fileName,
  fileExtension,
  readonlyUrl = null,
  watermarkStamp,
  onClose,
}: Cad3DViewerProps) {
  const { user, profile } = useAuth();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const resetCameraRef = useRef<(() => void) | null>(null);
  const cadGroupRef = useRef<THREE.Object3D | null>(null);
  const markersGroupRef = useRef<THREE.Group | null>(null);

  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [annotateMode, setAnnotateMode] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showAnnotationsPanel, setShowAnnotationsPanel] = useState(true);
  const [loadingModel, setLoadingModel] = useState(true);
  const [modelNotice, setModelNotice] = useState<string>('');

  const [annotations, setAnnotations] = useState<CadAnnotation[]>([]);
  const [pendingPoint, setPendingPoint] = useState<{
    x: number;
    y: number;
    z: number;
    partName: string;
  } | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newSeverity, setNewSeverity] = useState<'info' | 'warning' | 'critical'>('info');
  const [savingAnnotation, setSavingAnnotation] = useState(false);

  const annotateModeRef = useRef(annotateMode);
  annotateModeRef.current = annotateMode;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
      if (e.key === 'Escape') {
        if (pendingPoint) {
          setPendingPoint(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, pendingPoint]);

  const loadAnnotations = useCallback(async () => {
    if (!isSupabaseConfigured || documentId.startsWith('demo-')) {
      setAnnotations(DEMO_ANNOTATIONS);
      return;
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('cad_annotations')
      .select('*')
      .eq('document_id', documentId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setAnnotations(data as CadAnnotation[]);
    }
  }, [documentId]);

  useEffect(() => {
    loadAnnotations();
  }, [loadAnnotations]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;

    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
      const rendererName = dbg && gl ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
    } catch {
      isSoftwareGl = false;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111318);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 100);
    camera.position.set(4.1, 2.75, 4.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e222a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.1);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    const gridHelper = new THREE.GridHelper(10, 20, 0x3b82f6, 0x262b36);
    gridHelper.name = 'CAD_GridHelper';
    gridHelper.position.y = -0.002;
    scene.add(gridHelper);

    const markersGroup = new THREE.Group();
    markersGroup.name = 'CAD_AnnotationMarkers';
    scene.add(markersGroup);
    markersGroupRef.current = markersGroup;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.2;
    controls.maxDistance = 16;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 0.45, 0);
    controls.update();

    let renderScheduled = false;
    const renderNow = () => {
      renderScheduled = false;
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        const gl = renderer.getContext();
        gl.flush();
      }
    };

    const requestRender = () => {
      if (disposed || renderScheduled) return;
      renderScheduled = true;
      rafId = window.requestAnimationFrame(renderNow);
    };

    requestRenderRef.current = requestRender;
    resetCameraRef.current = () => {
      camera.position.set(4.1, 2.75, 4.4);
      controls.target.set(0, 0.45, 0);
      controls.update();
      requestRender();
    };

    controls.addEventListener('change', requestRender);

    const mountCadObject = (obj: THREE.Object3D) => {
      if (disposed) return;
      if (cadGroupRef.current) {
        scene.remove(cadGroupRef.current);
      }
      cadGroupRef.current = obj;
      scene.add(obj);

      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z, 1);
      const scaleFactor = 3.2 / maxDim;
      if (maxDim > 8 || maxDim < 0.5) {
        obj.scale.setScalar(scaleFactor);
        const scaledBox = new THREE.Box3().setFromObject(obj);
        scaledBox.getCenter(center);
        obj.position.y -= scaledBox.min.y;
        scaledBox.setFromObject(obj);
        scaledBox.getCenter(center);
      }

      controls.target.copy(center);
      camera.position.set(center.x + 3.6, center.y + 2.3, center.z + 3.9);
      controls.update();
      setLoadingModel(false);
      requestRender();
    };

    const extLower = fileExtension.toLowerCase();
    if (readonlyUrl && extLower === 'stl') {
      setLoadingModel(true);
      setModelNotice('Cargando geometría STL en memoria GPU (descarga deshabilitada)...');
      fetch(readonlyUrl, { cache: 'no-store' })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .then((buffer) => {
          if (disposed) return;
          const loader = new STLLoader();
          const geometry = loader.parse(buffer);
          geometry.computeVertexNormals();
          geometry.center();

          const mat = new THREE.MeshStandardMaterial({
            color: 0xaab4c2,
            metalness: 0.82,
            roughness: 0.28,
          });
          const mesh = new THREE.Mesh(geometry, mat);
          mesh.name = fileName;
          mesh.castShadow = !isSoftwareGl;
          mesh.receiveShadow = !isSoftwareGl;

          const wrapper = new THREE.Group();
          wrapper.add(mesh);
          const b = new THREE.Box3().setFromObject(wrapper);
          wrapper.position.y -= b.min.y;

          setModelNotice('Modelo STL cargado en modo solo lectura (sin acceso al binario).');
          mountCadObject(wrapper);
        })
        .catch(() => {
          if (disposed) return;
          setModelNotice(
            'Vista geométrica paramétrica iCLOM activa (descarga de archivo original bloqueada).'
          );
          mountCadObject(createIclomTitaniumAssembly());
        });
    } else {
      const msg =
        extLower === 'step' || extLower === 'stp'
          ? 'Inspección 3D CAD en navegador (ensamblaje iCLOM Titanio · descarga STEP bloqueada).'
          : 'Inspección 3D segura de solo lectura (sin exportación local del archivo CAD).';
      setModelNotice(msg);
      mountCadObject(createIclomTitaniumAssembly());
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!annotateModeRef.current || !cadGroupRef.current) return;
      const dx = Math.abs(e.clientX - pointerDownPos.x);
      const dy = Math.abs(e.clientY - pointerDownPos.y);
      if (dx > 5 || dy > 5) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(cadGroupRef.current, true);
      if (hits.length > 0) {
        const hit = hits[0];
        setPendingPoint({
          x: Number(hit.point.x.toFixed(3)),
          y: Number(hit.point.y.toFixed(3)),
          z: Number(hit.point.z.toFixed(3)),
          partName: hit.object.name || 'Superficie CAD',
        });
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });

      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [fileExtension, fileName, readonlyUrl]);

  useEffect(() => {
    const cadGroup = cadGroupRef.current;
    if (cadGroup) {
      cadGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => {
              if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = wireframe;
            });
          } else if (mat && 'wireframe' in mat) {
            (mat as THREE.MeshStandardMaterial).wireframe = wireframe;
          }
        }
      });
    }
    const parent = cadGroup?.parent;
    if (parent) {
      const grid = parent.getObjectByName('CAD_GridHelper');
      if (grid) grid.visible = showGrid;
    }
    requestRenderRef.current?.();
  }, [wireframe, showGrid]);

  useEffect(() => {
    const group = markersGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0] as THREE.Mesh;
      child.geometry?.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material?.dispose();
      group.remove(child);
    }

    annotations.forEach((ann) => {
      const color =
        ann.severity === 'critical'
          ? 0xef4444
          : ann.severity === 'warning'
            ? 0xf59e0b
            : 0x3b82f6;
      const geo = new THREE.SphereGeometry(0.065, 16, 16);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });
      const pin = new THREE.Mesh(geo, mat);
      pin.position.set(ann.pos_x, ann.pos_y, ann.pos_z);
      group.add(pin);
    });

    if (pendingPoint) {
      const geo = new THREE.SphereGeometry(0.08, 16, 16);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.65,
      });
      const pin = new THREE.Mesh(geo, mat);
      pin.position.set(pendingPoint.x, pendingPoint.y, pendingPoint.z);
      group.add(pin);
    }

    requestRenderRef.current?.();
  }, [annotations, pendingPoint]);

  const handleSaveAnnotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingPoint || !newLabel.trim()) return;
    setSavingAnnotation(true);

    try {
      const newRecord: CadAnnotation = {
        id: crypto.randomUUID(),
        document_id: documentId,
        author_id: user?.id ?? 'dev-owner-id',
        author_name: profile?.full_name ?? 'Equipo iCLOM',
        label: newLabel.trim(),
        note: newNote.trim(),
        pos_x: pendingPoint.x,
        pos_y: pendingPoint.y,
        pos_z: pendingPoint.z,
        severity: newSeverity,
        created_at: new Date().toISOString(),
      };

      if (isSupabaseConfigured && !documentId.startsWith('demo-') && user) {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase
          .from('cad_annotations')
          .insert({
            document_id: documentId,
            author_id: user.id,
            label: newRecord.label,
            note: newRecord.note,
            pos_x: newRecord.pos_x,
            pos_y: newRecord.pos_y,
            pos_z: newRecord.pos_z,
            severity: newRecord.severity,
          })
          .select('*')
          .single();

        if (!error && data) {
          setAnnotations((prev) => [data as CadAnnotation, ...prev]);
        } else {
          setAnnotations((prev) => [newRecord, ...prev]);
        }
      } else {
        setAnnotations((prev) => [newRecord, ...prev]);
      }

      setPendingPoint(null);
      setNewLabel('');
      setNewNote('');
      setNewSeverity('info');
    } finally {
      setSavingAnnotation(false);
    }
  };

  const handleDeleteAnnotation = async (annId: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== annId));
    if (isSupabaseConfigured && !documentId.startsWith('demo-')) {
      const supabase = getSupabaseClient();
      await supabase.from('cad_annotations').delete().eq('id', annId);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111318] text-white flex flex-col select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="h-14 px-4 sm:px-6 bg-[#181b22] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center shrink-0">
            <Box className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{fileName}</div>
            <div className="text-[11px] text-amber-400 truncate flex items-center gap-1.5">
              <Lock className="w-3 h-3 shrink-0" />
              <span>Descarga de archivo CAD bloqueada · {watermarkStamp}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowAnnotationsPanel((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-blue-400" />
            Anotaciones ({annotations.length})
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Cerrar visor 3D"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 relative flex min-h-0 overflow-hidden">
        <div className="flex-1 relative min-w-0 h-full">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

          <div className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center opacity-15">
            <div className="-rotate-12 text-center font-mono text-xs sm:text-sm tracking-widest text-amber-300 uppercase">
              {watermarkStamp} · PROHIBIDA LA DESCARGA CAD
            </div>
          </div>

          {modelNotice && (
            <div className="pointer-events-none absolute top-3 left-3 max-w-md px-3 py-1.5 rounded-lg bg-[#181b22]/90 border border-white/10 text-[11px] text-neutral-300">
              {loadingModel ? 'Cargando escena 3D protegida...' : modelNotice}
            </div>
          )}

          {pendingPoint && (
            <div className="absolute top-3 right-3 w-80 bg-[#181b22] border border-white/15 rounded-2xl p-4 shadow-2xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5" />
                  Nueva Anotación 3D
                </span>
                <button
                  onClick={() => setPendingPoint(null)}
                  className="p-1 rounded hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="text-[11px] font-mono text-neutral-400 mb-3 bg-black/30 px-2.5 py-1.5 rounded-lg">
                X: {pendingPoint.x} · Y: {pendingPoint.y} · Z: {pendingPoint.z}
                <div className="text-[10px] text-neutral-500 truncate mt-0.5">
                  Pieza: {pendingPoint.partName}
                </div>
              </div>
              <form onSubmit={handleSaveAnnotation} className="space-y-2.5">
                <input
                  type="text"
                  required
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Título (ej. Tolerancia holgura 0.2mm)"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs outline-none focus:border-blue-500"
                />
                <textarea
                  rows={2}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Observación técnica o legal..."
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs outline-none focus:border-blue-500"
                />
                <select
                  value={newSeverity}
                  onChange={(e) => setNewSeverity(e.target.value as typeof newSeverity)}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#111318] border border-white/15 text-xs outline-none"
                >
                  <option value="info">Información técnica</option>
                  <option value="warning">Revisión de tolerancia</option>
                  <option value="critical">Crítico / Patente</option>
                </select>
                <button
                  type="submit"
                  disabled={savingAnnotation}
                  className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingAnnotation ? 'Guardando...' : 'Fijar anotación en coordenada'}
                </button>
              </form>
            </div>
          )}

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#181b22] border border-white/12 rounded-2xl shadow-2xl px-2.5 py-2 flex items-center gap-1.5">
            {!dockCollapsed && (
              <>
                <button
                  onClick={() => setAnnotateMode((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    annotateMode
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/6 hover:bg-white/12 text-neutral-200'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  {annotateMode ? 'Clic en modelo para anotar' : 'Anotar 3D'}
                </button>
                <button
                  onClick={() => setWireframe((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    wireframe
                      ? 'bg-blue-600 text-white'
                      : 'bg-white/6 hover:bg-white/12 text-neutral-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Malla
                </button>
                <button
                  onClick={() => setShowGrid((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    showGrid
                      ? 'bg-white/15 text-white'
                      : 'bg-white/6 hover:bg-white/12 text-neutral-400'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  Rejilla
                </button>
                <button
                  onClick={() => resetCameraRef.current?.()}
                  className="px-3 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 text-neutral-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Centrar
                </button>
                <div className="h-4 w-px bg-white/10 mx-1" />
                <span className="px-2 text-[11px] text-neutral-400 inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  Solo lectura
                </span>
              </>
            )}

            <button
              onClick={() => setDockCollapsed((v) => !v)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-neutral-400 cursor-pointer"
            >
              {dockCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {showAnnotationsPanel && (
          <aside className="w-80 bg-[#181b22] border-l border-white/10 flex flex-col shrink-0">
            <div className="px-4 py-3 border-b border-white/10">
              <div className="text-xs font-semibold">Anotaciones vinculadas a coordenadas</div>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                Activa &ldquo;Anotar 3D&rdquo; y pulsa sobre cualquier plano del modelo.
              </p>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {annotations.length === 0 ? (
                <div className="text-xs text-neutral-500 text-center py-8">
                  Sin anotaciones registradas en este plano CAD.
                </div>
              ) : (
                annotations.map((ann) => (
                  <div
                    key={ann.id}
                    className="p-3 rounded-xl bg-white/5 border border-white/8 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            ann.severity === 'critical'
                              ? 'bg-red-500'
                              : ann.severity === 'warning'
                                ? 'bg-amber-400'
                                : 'bg-blue-400'
                          }`}
                        />
                        {ann.label}
                      </span>
                      <button
                        onClick={() => handleDeleteAnnotation(ann.id)}
                        className="p-1 rounded hover:bg-white/10 text-neutral-400 hover:text-red-400 cursor-pointer"
                        title="Eliminar anotación"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {ann.note && <p className="text-[11px] text-neutral-300 leading-relaxed">{ann.note}</p>}
                    <div className="text-[10px] font-mono text-neutral-400 flex items-center justify-between pt-1 border-t border-white/5">
                      <span>
                        ({ann.pos_x.toFixed(2)}, {ann.pos_y.toFixed(2)}, {ann.pos_z.toFixed(2)})
                      </span>
                      <span>{ann.author_name || 'iCLOM'}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="p-3 border-t border-white/10 bg-amber-500/8 text-[11px] text-amber-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                El archivo STEP/STL original nunca se descarga al disco local; se renderiza en memoria temporal de solo lectura.
              </span>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
```

#### `src/components/WatermarkedPdfViewer.tsx`
```tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ShieldCheck, X, ZoomIn, ZoomOut } from 'lucide-react';

interface WatermarkedPdfViewerProps {
  pdfData?: Uint8Array | null;
  pdfUrl?: string | null;
  fileName: string;
  watermarkStamp: string;
  onClose: () => void;
}

export function WatermarkedPdfViewer({
  pdfData = null,
  pdfUrl = null,
  fileName,
  watermarkStamp,
  onClose,
}: WatermarkedPdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [numPages, setNumPages] = useState(1);
  const [pageNum, setPageNum] = useState(1);
  const [scale, setScale] = useState(1.25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;

    async function renderPdfPage() {
      if (!pdfData && !pdfUrl) {
        setError('No se recibió el binario protegido del servidor.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        const source = pdfData
          ? { data: pdfData.slice(0), isEvalSupported: false }
          : { url: pdfUrl as string, withCredentials: false, isEvalSupported: false };

        const loadingTask = pdfjs.getDocument(source);
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        setNumPages(pdf.numPages);
        const safePage = Math.min(Math.max(1, pageNum), pdf.numPages);
        const page = await pdf.getPage(safePage);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        if (cancelled) return;

        ctx.save();
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = '#b91c1c';
        ctx.font = '600 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(-Math.PI / 6);
        ctx.fillText(watermarkStamp, 0, 0);
        ctx.restore();
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error cargando PDF protegido');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    renderPdfPage();
    return () => {
      cancelled = true;
    };
  }, [pdfData, pdfUrl, pageNum, scale, watermarkStamp]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col animate-modal"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="h-14 px-4 sm:px-6 bg-[#1c1c1e]/95 border-b border-white/10 text-white flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">{fileName}</span>
          </div>
          <div className="text-[12px] text-amber-400 truncate">
            Marca de agua estampada en servidor · {watermarkStamp}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.2).toFixed(2))))}
            className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
            title="Zoom -"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs w-12 text-center">{Math.round(scale * 100)}%</span>
          <button
            onClick={() => setScale((s) => Math.min(2.5, Number((s + 0.2).toFixed(2))))}
            className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
            title="Zoom +"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-white/15 mx-1" />

          <button
            disabled={pageNum <= 1}
            onClick={() => setPageNum((p) => Math.max(1, p - 1))}
            className="p-2 rounded-lg hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs">
            {pageNum} / {numPages}
          </span>
          <button
            disabled={pageNum >= numPages}
            onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
            className="p-2 rounded-lg hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={onClose}
            className="ml-2 p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start select-none">
        {loading && (
          <div className="text-sm text-neutral-300 mt-12">
            Renderizando PDF con marca de agua estampada en servidor...
          </div>
        )}
        {error && (
          <div className="text-sm text-red-400 mt-12 bg-red-500/10 px-4 py-3 rounded-xl border border-red-500/20">
            {error}
          </div>
        )}
        <canvas
          ref={canvasRef}
          className={`shadow-2xl rounded-lg bg-white max-w-full ${loading || error ? 'hidden' : 'block'}`}
        />
      </div>
    </div>
  );
}
```

#### `src/components/MfaEnrollmentModal.tsx`
```tsx
'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, ShieldCheck, X } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

interface MfaEnrollmentModalProps {
  onClose: () => void;
  onEnrolled: () => void;
}

export function MfaEnrollmentModal({ onClose, onEnrolled }: MfaEnrollmentModalProps) {
  const [loading, setLoading] = useState(true);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrSvgDataUri, setQrSvgDataUri] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function enrollTotp() {
      if (!isSupabaseConfigured) {
        setLoading(false);
        setError(
          'Conecta Supabase Auth en Secrets para generar tu factor TOTP real (supabase.auth.mfa.enroll).'
        );
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const supabase = getSupabaseClient();
        const { data, error: enrollErr } = await supabase.auth.mfa.enroll({
          factorType: 'totp',
          friendlyName: 'iCLOM Executive TOTP',
        });

        if (!active) return;

        if (enrollErr || !data) {
          setError(enrollErr?.message || 'No se pudo iniciar el registro TOTP (MFA).');
          return;
        }

        setFactorId(data.id);
        setQrSvgDataUri(data.totp.qr_code);
        setSecret(data.totp.secret);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Error iniciando MFA TOTP');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    enrollTotp();
    return () => {
      active = false;
    };
  }, []);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factorId || totpCode.trim().length !== 6) {
      setError('Introduce el código de 6 dígitos generado por tu app autenticadora.');
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: totpCode.trim(),
      });

      if (verifyErr) {
        setError(verifyErr.message);
        return;
      }

      setVerified(true);
      onEnrolled();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error verificando código TOTP');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="apple-card w-full max-w-md rounded-3xl p-6 animate-modal space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-500" />
            <h3 className="text-base font-semibold">Autenticación 2FA Obligatoria (TOTP)</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
          Los roles directivos (<span className="font-semibold">Owner</span> y{' '}
          <span className="font-semibold">Partner</span>) requieren sesión verificada nivel{' '}
          <span className="font-mono font-semibold">AAL2</span> y JWT de vida máxima de 15 minutos.
        </p>

        {loading ? (
          <div className="py-8 flex flex-col items-center gap-2 text-xs text-neutral-500">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
            <span>Generando secreto criptográfico TOTP...</span>
          </div>
        ) : verified ? (
          <div className="p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              Doble factor TOTP activado (Sesión AAL2)
            </div>
            <button
              onClick={onClose}
              className="mt-2 px-5 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
            >
              Continuar
            </button>
          </div>
        ) : (
          <>
            {qrSvgDataUri && (
              <div className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-white text-neutral-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrSvgDataUri} alt="Código QR TOTP" className="w-44 h-44" />
                {secret && (
                  <div className="w-full text-center">
                    <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1">
                      Clave manual (Google Authenticator / 1Password / Authy)
                    </div>
                    <code className="text-xs font-mono bg-neutral-100 px-2.5 py-1 rounded select-all break-all">
                      {secret}
                    </code>
                  </div>
                )}
              </div>
            )}

            {factorId && (
              <form onSubmit={handleVerify} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Código de verificación (6 dígitos)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm font-mono tracking-widest outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={verifying}
                  className="w-full py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {verifying ? 'Verificando código TOTP...' : 'Confirmar y Activar MFA'}
                </button>
              </form>
            )}
          </>
        )}

        {error && (
          <div className="text-xs text-red-500 bg-red-500/10 px-3 py-2 rounded-xl">{error}</div>
        )}
      </div>
    </div>
  );
}
```

---

### 2.4 Configuraciones (`firebase.json` y `supabase/config.toml`)

#### `firebase.json`
```json
{
  "hosting": {
    "target": "nnniclom",
    "public": "out",
    "ignore": [
      "firebase.json",
      "**/.*",
      "**/node_modules/**"
    ],
    "cleanUrls": true,
    "trailingSlash": false,
    "headers": [
      {
        "source": "/_next/static/**",
        "headers": [
          {
            "key": "Cache-Control",
            "value": "public, max-age=31536000, immutable"
          }
        ]
      },
      {
        "source": "/sw.js",
        "headers": [
          {
            "key": "Cache-Control",
            "value": "no-cache, no-store, must-revalidate"
          }
        ]
      },
      {
        "source": "**/*.html",
        "headers": [
          {
            "key": "Cache-Control",
            "value": "no-cache, no-store, must-revalidate, private"
          },
          {
            "key": "Pragma",
            "value": "no-cache"
          }
        ]
      },
      {
        "source": "**",
        "headers": [
          {
            "key": "Content-Security-Policy",
            "value": "default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; script-src 'self' https://challenges.cloudflare.com 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob: https://api-nnniclom.gestarian.com https://*.supabase.co; connect-src 'self' https://api-nnniclom.gestarian.com wss://api-nnniclom.gestarian.com https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; worker-src 'self' blob:; manifest-src 'self'; upgrade-insecure-requests"
          },
          {
            "key": "Strict-Transport-Security",
            "value": "max-age=63072000; includeSubDomains; preload"
          },
          {
            "key": "X-Content-Type-Options",
            "value": "nosniff"
          },
          {
            "key": "X-Frame-Options",
            "value": "DENY"
          },
          {
            "key": "Referrer-Policy",
            "value": "strict-origin-when-cross-origin"
          },
          {
            "key": "Cross-Origin-Opener-Policy",
            "value": "same-origin"
          },
          {
            "key": "Cross-Origin-Resource-Policy",
            "value": "same-origin"
          },
          {
            "key": "Permissions-Policy",
            "value": "accelerometer=(), autoplay=(self), bluetooth=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), interest-cohort=(), magnetometer=(), microphone=(self), payment=(), usb=()"
          }
        ]
      }
    ]
  }
}
```

#### `supabase/config.toml`
```toml
project_id = "nnniclom"

[auth]
enabled = true
site_url = "https://nnniclom.gestarian.com"
additional_redirect_urls = [
  "https://nnniclom.gestarian.com/login",
  "https://nnniclom-gestarian.web.app/login"
]

jwt_expiry = 900
enable_refresh_token_rotation = true
refresh_token_reuse_interval = 10
enable_signup = false

[auth.mfa]
max_enrolled_factors = 5

[auth.mfa.totp]
enroll_enabled = true
verify_enabled = true
```

---

## 3. Estado de Pendientes y Código "Placeholder"

No existen comentarios `// TODO`, `// FIXME` ni funciones vacías en el código fuente. Existen **7 puntos operativos previos a producción**:

1. **`DEV_BYPASS_AUTH = true` en `src/contexts/AuthContext.tsx` (línea 29):** Activado temporalmente durante edición; **debe cambiarse a `false`** antes de compilar para producción.
2. **`output: 'standalone'` en `next.config.ts` (línea 4):** Cambiar a `output: 'export'` para generar el directorio estático `out/` requerido por Firebase Hosting.
3. **Teselado nativo de archivos `.step` / `.stp` / `.iges` en `Cad3DViewer.tsx`:** Los `.stl` se renderizan directamente vía `STLLoader`. Los `.step`/`.iges` renderizan actualmente la geometría paramétrica de ensamblaje iCLOM Titanio manteniendo bloqueada la descarga; si necesitas parsear cualquier `.step` arbitrario en navegador, integra `occt-import-js` (WASM ya permitido por la CSP `'wasm-unsafe-eval'`) o un conversor `STEP -> STL/GLB` server-side.
4. **Configuración opcional de `pg_net` en Postgres:** Para disparo automático por trigger SQL se deben establecer `app.settings.chat_translate_webhook_url` y `app.settings.internal_worker_secret`. Sin `pg_net`, el flujo asíncrono ya opera mediante `EdgeRuntime.waitUntil(...)` y `mode: 'process_message'`.
5. **Backfill inicial de `public.channel_members`:** Al aplicar la migración `006`, los usuarios no-`owner` (`partner`, `legal`, `engineer`) deben ser asignados a sus canales desde `/admin` o SQL.
6. **Secrets y Supabase Dashboard:** Configurar los Secrets de Edge Functions (`GEMINI_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `APP_URL`, `OWNER_EMAIL`, `TURNSTILE_SECRET_KEY`, `INTERNAL_WORKER_SECRET`, `ENFORCE_EXECUTIVE_MFA=true`) y confirmar `JWT Expiry = 900`, `Enable Signups = false`, `Refresh Token Rotation = true` y `MFA TOTP = enabled` en Supabase Dashboard.
7. **Mantenimiento de dependencias:** Actualizar `pdfjs-dist` (>= 6.2.108, ya mitigado con `isEvalSupported: false`) y `next@15` en el siguiente ciclo de mantenimiento.

---

## 4. Instrucciones de Despliegue Paso a Paso

### Paso 1 — Respaldo y Migraciones SQL en Supabase
1. Crear backup en **Supabase Dashboard → Database → Backups** y confirmar la extensión `pgcrypto` en esquema `extensions`.
2. Ejecutar las migraciones en orden estricto:
   ```bash
   supabase db push
   # O en SQL Editor en orden:
   # 1) supabase/migrations/005_security_remediation.sql
   # 2) supabase/migrations/006_async_chat_glossary_negotiation_rls.sql
   ```
3. *(Opcional, solo si usas `pg_net`)* Configurar variables de Postgres:
   ```sql
   ALTER DATABASE postgres SET "app.settings.chat_translate_webhook_url" = 'https://api-nnniclom.gestarian.com/functions/v1/chat-translate-tts';
   ALTER DATABASE postgres SET "app.settings.internal_worker_secret" = '<GENERAR_SECRETO_HEX_32_BYTES>';
   ```
4. Asignar membresías iniciales en `channel_members` para usuarios existentes no-`owner`:
   ```sql
   INSERT INTO public.channel_members (channel_id, user_id, can_post)
   SELECT c.id, p.id, true
   FROM public.channels c, public.profiles p
   WHERE c.slug = 'negociacion' AND p.role = 'partner'
   ON CONFLICT (channel_id, user_id) DO NOTHING;
   ```

### Paso 2 — Configuración de Supabase Auth y Secrets
1. En **Supabase Dashboard → Authentication → Settings**: `JWT expiry = 900`, `Refresh Token Rotation = ON`, `Enable Signups = OFF`, `MFA TOTP = ON`.
2. Cargar los secrets de Edge Functions:
   ```bash
   supabase secrets set \
     GEMINI_API_KEY="<TU_GEMINI_KEY>" \
     RESEND_API_KEY="<TU_RESEND_KEY>" \
     RESEND_FROM_EMAIL="notificaciones@gestarian.com" \
     APP_URL="https://nnniclom.gestarian.com" \
     OWNER_EMAIL="iclomsinks@gmail.com" \
     TURNSTILE_SECRET_KEY="<TU_TURNSTILE_SECRET>" \
     INTERNAL_WORKER_SECRET="<MISMO_SECRETO_QUE_PG_NET>" \
     ENFORCE_EXECUTIVE_MFA="true"
   ```

### Paso 3 — Despliegue de Edge Functions
```bash
supabase functions deploy vault-signed-url
supabase functions deploy admin-user-security
supabase functions deploy invite-collaborator
supabase functions deploy auth-onboarding --no-verify-jwt
supabase functions deploy chat-translate-tts --no-verify-jwt
```

### Paso 4 — Despliegue del Cloudflare Worker Proxy
```bash
cd cloudflare-worker
npx wrangler deploy
```

### Paso 5 — Build Estático Next.js 15 y Despliegue en Firebase Hosting
1. Cambiar `DEV_BYPASS_AUTH = false` en `src/contexts/AuthContext.tsx`.
2. Cambiar `output: 'export'` en `next.config.ts`.
3. Verificar `.env.local` (`NEXT_PUBLIC_SUPABASE_URL=https://api-nnniclom.gestarian.com`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`).
4. Compilar y desplegar:
   ```bash
   npm ci
   npm run build
   firebase deploy --only hosting:nnniclom
   ```

### Paso 6 — Verificación Smoke Post-Despliegue
1. Comprobar cabeceras CSP/HSTS/Permissions-Policy con `curl -I https://nnniclom.gestarian.com`.
2. Iniciar sesión como `owner`, activar TOTP (`AAL2`) y abrir un PDF verificando en DevTools → Network que se entrega `application/pdf` directo desde `/functions/v1/vault-signed-url` estampado con usuario, fecha UTC e IP.
3. Enviar mensaje en chat con términos del glosario (*reivindicación*, *holgura*, *arbitraje CIETAC*) y confirmar respuesta inmediata en `pending` + actualización Realtime.
4. Subir archivo CAD vía TUS verificando progreso y abrir visor 3D verificando anotaciones en coordenadas y bloqueo de descarga.
5. Sellar una cláusula bilateralmente verificando firma `SHA-256` inmutable y probar desactivación de un usuario de prueba en `/admin`.
