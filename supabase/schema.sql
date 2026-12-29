-- ============================================================================
-- NNNiCLOM — Esquema de Base de Datos Empresarial (PostgreSQL / Supabase)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. ENUMERACIONES
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('owner', 'partner', 'legal', 'engineer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.chat_channel_slug AS ENUM ('negociacion', 'legal', 'ingenieria');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.vault_module AS ENUM ('negotiation', 'legal', 'engineering', 'rd');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.vault_subsection AS ENUM (
    'drafts',
    'signed_contract',
    'nnn_agreements',
    'ip_patents',
    'v1_0',
    'v2_0',
    'titanium_series',
    'peripherals',
    'pick_tea',
    'stone',
    'island',
    'full_kitchen',
    'caravan_yacht',
    'bath',
    'full_bath',
    'future_rd'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- 2. TABLAS PRINCIPALES
-- ----------------------------------------------------------------------------

-- Perfiles de usuario (1:1 con auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  company text NOT NULL DEFAULT 'iCLOM',
  role public.app_role NOT NULL DEFAULT 'engineer',
  preferred_language text NOT NULL DEFAULT 'es' CHECK (preferred_language IN ('es', 'zh')),
  preferred_voice text NOT NULL DEFAULT 'Kore' CHECK (preferred_voice IN ('Kore', 'Zephyr')),
  nda_accepted boolean NOT NULL DEFAULT false,
  nda_accepted_at timestamptz,
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Invitaciones de colaboradores (Owner y Partner)
CREATE TABLE IF NOT EXISTS public.invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  full_name text NOT NULL,
  company text NOT NULL DEFAULT '',
  role public.app_role NOT NULL,
  default_folders public.vault_subsection[] NOT NULL DEFAULT '{}'::public.vault_subsection[],
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  token text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(24), 'hex'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invitations_email ON public.invitations (lower(email));
CREATE INDEX IF NOT EXISTS idx_invitations_token ON public.invitations (token);

-- Aceptaciones obligatorias del Acuerdo NNN con firma digital e historial inmutable
CREATE TABLE IF NOT EXISTS public.nda_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nda_version text NOT NULL DEFAULT 'NNN-iCLOM-2026-v1.0',
  signer_full_name text NOT NULL,
  signer_company text NOT NULL DEFAULT '',
  signer_id_document text NOT NULL DEFAULT '',
  signature_data_url text NOT NULL,
  agreement_hash text NOT NULL,
  language_signed text NOT NULL DEFAULT 'dual' CHECK (language_signed IN ('es', 'zh', 'dual')),
  ip_address text DEFAULT '',
  user_agent text DEFAULT '',
  signed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nda_acceptances_user ON public.nda_acceptances (user_id, signed_at DESC);

-- Permisos granulares por carpeta (módulo + subsección)
CREATE TABLE IF NOT EXISTS public.folder_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  module public.vault_module NOT NULL,
  subsection public.vault_subsection NOT NULL,
  can_read boolean NOT NULL DEFAULT false,
  can_upload boolean NOT NULL DEFAULT false,
  can_delete boolean NOT NULL DEFAULT false,
  granted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, module, subsection)
);

-- Documentos de la Bóveda Documental (con control de versiones)
CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module public.vault_module NOT NULL,
  subsection public.vault_subsection NOT NULL,
  title text NOT NULL,
  title_zh text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  file_name text NOT NULL,
  file_extension text NOT NULL DEFAULT '',
  mime_type text NOT NULL DEFAULT 'application/octet-stream',
  file_size_bytes bigint NOT NULL DEFAULT 0,
  storage_bucket text NOT NULL,
  storage_path text NOT NULL UNIQUE,
  version_group_id uuid NOT NULL DEFAULT gen_random_uuid(),
  version_number int NOT NULL DEFAULT 1,
  is_latest boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'under_review', 'approved', 'signed', 'archived', 'active')),
  change_notes text NOT NULL DEFAULT '',
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_documents_mod_sub ON public.documents (module, subsection, is_latest, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_version_group ON public.documents (version_group_id, version_number DESC);

-- Permisos explícitos por archivo para I+D (Futuro)
CREATE TABLE IF NOT EXISTS public.rd_file_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  granted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_rd_file_permissions_user ON public.rd_file_permissions (user_id, document_id);

-- Registro de auditoría de accesos y vistas previas con marca de agua
CREATE TABLE IF NOT EXISTS public.document_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('preview_watermarked', 'download_signed', 'upload', 'rd_grant', 'rd_revoke')),
  watermark_stamp text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_doc_access_logs_doc ON public.document_access_logs (document_id, created_at DESC);

-- Canales de Chat Multilingüe
CREATE TABLE IF NOT EXISTS public.channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug public.chat_channel_slug NOT NULL UNIQUE,
  name_es text NOT NULL,
  name_zh text NOT NULL,
  description_es text NOT NULL DEFAULT '',
  description_zh text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Sembrar los 3 canales oficiales
INSERT INTO public.channels (slug, name_es, name_zh, description_es, description_zh)
VALUES
  ('negociacion', 'Negociación', '商务谈判', 'Acuerdos comerciales, royalties, subrogación y términos del contrato.', '商务条款、特许权使用费、合同转让及合作协议谈判。'),
  ('legal', 'Legal', '法务合规', 'Contratos NNN, propiedad industrial, patentes y modelos de utilidad.', 'NNN保密协议、知识产权、专利及实用新型专利法务沟通。'),
  ('ingenieria', 'Ingeniería', '工程研发', 'Planos técnicos, retranqueos, doble eje hueco y tolerancias de fabricación.', '技术图纸、后退间隙/阶梯位、双空心轴及制造公差沟通。')
ON CONFLICT (slug) DO UPDATE SET
  name_es = EXCLUDED.name_es,
  name_zh = EXCLUDED.name_zh,
  description_es = EXCLUDED.description_es,
  description_zh = EXCLUDED.description_zh;

-- Mensajes del Chat Multilingüe (Gemini 3.8 + TTS)
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  input_type text NOT NULL DEFAULT 'text' CHECK (input_type IN ('text', 'audio')),
  idioma_detectado text NOT NULL DEFAULT 'es',
  target_language text NOT NULL DEFAULT 'zh',
  texto_original text NOT NULL,
  texto_traducido text NOT NULL,
  original_audio_path text,
  translated_audio_path text,
  translated_audio_mime text DEFAULT 'audio/wav',
  tts_voice text NOT NULL DEFAULT 'Kore' CHECK (tts_voice IN ('Kore', 'Zephyr')),
  ai_model_used text NOT NULL DEFAULT 'gemini-3.8-flash',
  is_pinned_agreement boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_channel_time ON public.chat_messages (channel_id, created_at ASC);

-- Panel lateral de Actas Inmutables ("Fijar como Acuerdo")
CREATE TABLE IF NOT EXISTS public.pinned_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  message_id uuid NOT NULL UNIQUE REFERENCES public.chat_messages(id) ON DELETE RESTRICT,
  pinned_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  agreement_number serial NOT NULL,
  snapshot_original text NOT NULL,
  snapshot_translated text NOT NULL,
  snapshot_language text NOT NULL,
  content_sha256 text NOT NULL,
  note text NOT NULL DEFAULT '',
  pinned_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pinned_agreements_channel ON public.pinned_agreements (channel_id, pinned_at DESC);

-- ----------------------------------------------------------------------------
-- 3. TRIGGERS DE INTEGRIDAD, INMUTABILIDAD Y BOOTSTRAP DE PROPIETARIO
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_folder_permissions_updated_at ON public.folder_permissions;
CREATE TRIGGER trg_folder_permissions_updated_at
  BEFORE UPDATE ON public.folder_permissions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_documents_updated_at ON public.documents;
CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Asegurar que el propietario principal siempre mantenga su rol y acceso
CREATE OR REPLACE FUNCTION public.enforce_owner_bootstrap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF lower(NEW.email) = 'iclomsinks@gmail.com' THEN
    NEW.role := 'owner';
    NEW.nda_accepted := true;
    IF NEW.nda_accepted_at IS NULL THEN
      NEW.nda_accepted_at := now();
    END IF;
    NEW.is_active := true;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_owner_bootstrap ON public.profiles;
CREATE TRIGGER trg_enforce_owner_bootstrap
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_owner_bootstrap();

-- Sincronizar automáticamente profiles.nda_accepted al registrar firma digital NNN
CREATE OR REPLACE FUNCTION public.sync_profile_nda_accepted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET nda_accepted = true,
      nda_accepted_at = NEW.signed_at,
      updated_at = now()
  WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_profile_nda_accepted ON public.nda_acceptances;
CREATE TRIGGER trg_sync_profile_nda_accepted
  AFTER INSERT ON public.nda_acceptances
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_nda_accepted();

-- Inmutabilidad estricta para firmas NNN y actas fijadas como acuerdo
CREATE OR REPLACE FUNCTION public.prevent_immutable_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Registro inmutable: no se permite modificar ni eliminar registros de %', TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS trg_nda_immutable ON public.nda_acceptances;
CREATE TRIGGER trg_nda_immutable
  BEFORE UPDATE OR DELETE ON public.nda_acceptances
  FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_mutation();

DROP TRIGGER IF EXISTS trg_pinned_agreements_immutable ON public.pinned_agreements;
CREATE TRIGGER trg_pinned_agreements_immutable
  BEFORE UPDATE OR DELETE ON public.pinned_agreements
  FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_mutation();

-- ----------------------------------------------------------------------------
-- 4. FUNCIONES DE SEGURIDAD RBAC Y RPCs
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.can_self_update_profile(
  p_role public.app_role,
  p_nda boolean,
  p_active boolean
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = p_role
      AND nda_accepted = p_nda
      AND is_active = p_active
  );
$$;

CREATE OR REPLACE FUNCTION public.has_signed_nda(uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = uid AND is_active = true AND (role = 'owner' OR nda_accepted = true)
  );
$$;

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

  -- I+D (Futuro) es completamente privado para el owner a nivel de carpeta;
  -- solo es visible archivo a archivo mediante rd_file_permissions.
  IF mod = 'rd' THEN
    RETURN false;
  END IF;

  -- Archivos técnicos exigen firma NNN obligatoria antes del primer acceso
  IF mod = 'engineering' AND v_nda IS DISTINCT FROM true THEN
    RETURN false;
  END IF;

  -- Evaluar permiso explícito en folder_permissions si existe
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

  -- Permisos por defecto según rol RBAC
  IF v_role = 'partner' THEN
    IF mod = 'negotiation' THEN
      RETURN true;
    ELSIF mod IN ('legal', 'engineering') THEN
      RETURN NOT need_write;
    END IF;
    RETURN false;
  ELSIF v_role = 'legal' THEN
    IF mod IN ('negotiation', 'legal') THEN
      RETURN true;
    END IF;
    RETURN false;
  ELSIF v_role = 'engineer' THEN
    IF mod = 'engineering' THEN
      RETURN true;
    ELSIF mod = 'legal' AND sub = 'nnn_agreements' THEN
      RETURN NOT need_write;
    END IF;
    RETURN false;
  END IF;

  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.can_read_document(uid uuid, doc_id uuid)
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
  v_doc record;
BEGIN
  IF uid IS NULL OR doc_id IS NULL THEN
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

  SELECT id, module, subsection
    INTO v_doc
  FROM public.documents
  WHERE id = doc_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_doc.module = 'rd' THEN
    IF v_nda IS DISTINCT FROM true THEN
      RETURN false;
    END IF;
    RETURN EXISTS (
      SELECT 1 FROM public.rd_file_permissions p
      WHERE p.document_id = doc_id
        AND p.user_id = uid
        AND (p.expires_at IS NULL OR p.expires_at > now())
    );
  END IF;

  RETURN public.has_folder_access(uid, v_doc.module, v_doc.subsection, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.user_has_any_rd_access(uid uuid)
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
BEGIN
  IF uid IS NULL THEN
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

  IF v_nda IS DISTINCT FROM true THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.rd_file_permissions p
    WHERE p.user_id = uid
      AND (p.expires_at IS NULL OR p.expires_at > now())
  );
END;
$$;

-- Fijar mensaje como Acuerdo inmutable en el panel lateral de Actas
CREATE OR REPLACE FUNCTION public.pin_message_as_agreement(
  p_message_id uuid,
  p_note text DEFAULT ''
)
RETURNS public.pinned_agreements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.app_role;
  v_msg public.chat_messages;
  v_existing public.pinned_agreements;
  v_created public.pinned_agreements;
  v_hash text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_uid AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Perfil no activo';
  END IF;

  SELECT * INTO v_msg FROM public.chat_messages WHERE id = p_message_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mensaje no encontrado';
  END IF;

  SELECT * INTO v_existing FROM public.pinned_agreements WHERE message_id = p_message_id;
  IF FOUND THEN
    RETURN v_existing;
  END IF;

  v_hash := encode(
    extensions.digest(
      convert_to(
        v_msg.id::text || '|' || v_msg.channel_id::text || '|' || v_msg.texto_original || '|' || v_msg.texto_traducido,
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );

  INSERT INTO public.pinned_agreements (
    channel_id,
    message_id,
    pinned_by,
    snapshot_original,
    snapshot_translated,
    snapshot_language,
    content_sha256,
    note
  )
  VALUES (
    v_msg.channel_id,
    v_msg.id,
    v_uid,
    v_msg.texto_original,
    v_msg.texto_traducido,
    v_msg.idioma_detectado || '->' || v_msg.target_language,
    v_hash,
    COALESCE(p_note, '')
  )
  RETURNING * INTO v_created;

  UPDATE public.chat_messages
  SET is_pinned_agreement = true
  WHERE id = v_msg.id;

  RETURN v_created;
END;
$$;

-- Crear documento con control automático de versiones
CREATE OR REPLACE FUNCTION public.create_document_version(
  p_module public.vault_module,
  p_subsection public.vault_subsection,
  p_title text,
  p_title_zh text,
  p_description text,
  p_file_name text,
  p_file_extension text,
  p_mime_type text,
  p_file_size_bytes bigint,
  p_storage_bucket text,
  p_storage_path text,
  p_version_group_id uuid DEFAULT NULL,
  p_status text DEFAULT 'active',
  p_change_notes text DEFAULT ''
)
RETURNS public.documents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_group_id uuid := COALESCE(p_version_group_id, gen_random_uuid());
  v_next_ver int := 1;
  v_doc public.documents;
BEGIN
  IF NOT public.has_folder_access(v_uid, p_module, p_subsection, true) THEN
    RAISE EXCEPTION 'Sin permiso de escritura en % / %', p_module, p_subsection;
  END IF;

  IF p_version_group_id IS NOT NULL THEN
    SELECT COALESCE(MAX(version_number), 0) + 1
      INTO v_next_ver
    FROM public.documents
    WHERE version_group_id = p_version_group_id;

    UPDATE public.documents
    SET is_latest = false,
        updated_at = now()
    WHERE version_group_id = p_version_group_id
      AND is_latest = true;
  END IF;

  INSERT INTO public.documents (
    module,
    subsection,
    title,
    title_zh,
    description,
    file_name,
    file_extension,
    mime_type,
    file_size_bytes,
    storage_bucket,
    storage_path,
    version_group_id,
    version_number,
    is_latest,
    status,
    change_notes,
    uploaded_by
  )
  VALUES (
    p_module,
    p_subsection,
    p_title,
    COALESCE(p_title_zh, ''),
    COALESCE(p_description, ''),
    p_file_name,
    lower(COALESCE(p_file_extension, '')),
    COALESCE(p_mime_type, 'application/octet-stream'),
    COALESCE(p_file_size_bytes, 0),
    p_storage_bucket,
    p_storage_path,
    v_group_id,
    v_next_ver,
    true,
    COALESCE(p_status, 'active'),
    COALESCE(p_change_notes, ''),
    v_uid
  )
  RETURNING * INTO v_doc;

  INSERT INTO public.document_access_logs (document_id, user_id, action, watermark_stamp)
  VALUES (v_doc.id, v_uid, 'upload', 'v' || v_next_ver::text);

  RETURN v_doc;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. POLÍTICAS ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nda_acceptances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folder_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rd_file_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pinned_agreements ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_active_user());

DROP POLICY IF EXISTS profiles_update_self_or_owner ON public.profiles;
CREATE POLICY profiles_update_self_or_owner ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.current_user_role() = 'owner')
  WITH CHECK (
    public.current_user_role() = 'owner'
    OR (
      id = auth.uid()
      AND public.can_self_update_profile(role, nda_accepted, is_active)
    )
  );

-- INVITATIONS
DROP POLICY IF EXISTS invitations_select ON public.invitations;
CREATE POLICY invitations_select ON public.invitations
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('owner', 'partner'));

DROP POLICY IF EXISTS invitations_insert ON public.invitations;
CREATE POLICY invitations_insert ON public.invitations
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_role() = 'owner'
    OR (public.current_user_role() = 'partner' AND role IN ('legal', 'engineer'))
  );

DROP POLICY IF EXISTS invitations_update ON public.invitations;
CREATE POLICY invitations_update ON public.invitations
  FOR UPDATE TO authenticated
  USING (public.current_user_role() = 'owner' OR invited_by = auth.uid())
  WITH CHECK (public.current_user_role() = 'owner' OR invited_by = auth.uid());

-- NDA ACCEPTANCES
DROP POLICY IF EXISTS nda_acceptances_select ON public.nda_acceptances;
CREATE POLICY nda_acceptances_select ON public.nda_acceptances
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_role() IN ('owner', 'legal'));

DROP POLICY IF EXISTS nda_acceptances_insert ON public.nda_acceptances;
CREATE POLICY nda_acceptances_insert ON public.nda_acceptances
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- FOLDER PERMISSIONS
DROP POLICY IF EXISTS folder_permissions_select ON public.folder_permissions;
CREATE POLICY folder_permissions_select ON public.folder_permissions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_role() = 'owner');

DROP POLICY IF EXISTS folder_permissions_manage_owner ON public.folder_permissions;
CREATE POLICY folder_permissions_manage_owner ON public.folder_permissions
  FOR ALL TO authenticated
  USING (public.current_user_role() = 'owner')
  WITH CHECK (public.current_user_role() = 'owner');

-- DOCUMENTS
DROP POLICY IF EXISTS documents_select ON public.documents;
CREATE POLICY documents_select ON public.documents
  FOR SELECT TO authenticated
  USING (public.can_read_document(auth.uid(), id));

DROP POLICY IF EXISTS documents_insert ON public.documents;
CREATE POLICY documents_insert ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (public.has_folder_access(auth.uid(), module, subsection, true));

DROP POLICY IF EXISTS documents_update ON public.documents;
CREATE POLICY documents_update ON public.documents
  FOR UPDATE TO authenticated
  USING (public.has_folder_access(auth.uid(), module, subsection, true))
  WITH CHECK (public.has_folder_access(auth.uid(), module, subsection, true));

DROP POLICY IF EXISTS documents_delete_owner ON public.documents;
CREATE POLICY documents_delete_owner ON public.documents
  FOR DELETE TO authenticated
  USING (public.current_user_role() = 'owner');

-- RD FILE PERMISSIONS
DROP POLICY IF EXISTS rd_file_permissions_select ON public.rd_file_permissions;
CREATE POLICY rd_file_permissions_select ON public.rd_file_permissions
  FOR SELECT TO authenticated
  USING (public.current_user_role() = 'owner' OR user_id = auth.uid());

DROP POLICY IF EXISTS rd_file_permissions_manage_owner ON public.rd_file_permissions;
CREATE POLICY rd_file_permissions_manage_owner ON public.rd_file_permissions
  FOR ALL TO authenticated
  USING (public.current_user_role() = 'owner')
  WITH CHECK (public.current_user_role() = 'owner');

-- DOCUMENT ACCESS LOGS
DROP POLICY IF EXISTS doc_access_logs_select ON public.document_access_logs;
CREATE POLICY doc_access_logs_select ON public.document_access_logs
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('owner', 'legal') OR user_id = auth.uid());

DROP POLICY IF EXISTS doc_access_logs_insert ON public.document_access_logs;
CREATE POLICY doc_access_logs_insert ON public.document_access_logs
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- CHANNELS
DROP POLICY IF EXISTS channels_select ON public.channels;
CREATE POLICY channels_select ON public.channels
  FOR SELECT TO authenticated
  USING (public.is_active_user());

-- CHAT MESSAGES
DROP POLICY IF EXISTS chat_messages_select ON public.chat_messages;
CREATE POLICY chat_messages_select ON public.chat_messages
  FOR SELECT TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS chat_messages_insert ON public.chat_messages;
CREATE POLICY chat_messages_insert ON public.chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND public.is_active_user());

-- PINNED AGREEMENTS (Inmutables)
DROP POLICY IF EXISTS pinned_agreements_select ON public.pinned_agreements;
CREATE POLICY pinned_agreements_select ON public.pinned_agreements
  FOR SELECT TO authenticated
  USING (public.is_active_user());

-- ----------------------------------------------------------------------------
-- 6. REALTIME PUBLICATION
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.pinned_agreements;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.documents;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- ============================================================================
-- Migración 002: Corrección de recursión infinita en políticas RLS de profiles
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.can_self_update_profile(
  p_role public.app_role,
  p_nda boolean,
  p_active boolean
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = p_role
      AND nda_accepted = p_nda
      AND is_active = p_active
  );
$$;

-- PROFILES (sin autorreferencia directa)
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_active_user());

DROP POLICY IF EXISTS profiles_update_self_or_owner ON public.profiles;
CREATE POLICY profiles_update_self_or_owner ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.current_user_role() = 'owner')
  WITH CHECK (
    public.current_user_role() = 'owner'
    OR (
      id = auth.uid()
      AND public.can_self_update_profile(role, nda_accepted, is_active)
    )
  );

-- CHANNELS, CHAT MESSAGES, PINNED AGREEMENTS
DROP POLICY IF EXISTS channels_select ON public.channels;
CREATE POLICY channels_select ON public.channels
  FOR SELECT TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS chat_messages_select ON public.chat_messages;
CREATE POLICY chat_messages_select ON public.chat_messages
  FOR SELECT TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS chat_messages_insert ON public.chat_messages;
CREATE POLICY chat_messages_insert ON public.chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND public.is_active_user());

DROP POLICY IF EXISTS pinned_agreements_select ON public.pinned_agreements;
CREATE POLICY pinned_agreements_select ON public.pinned_agreements
  FOR SELECT TO authenticated
  USING (public.is_active_user());


-- ============================================================================
-- Migración 003: Endurecimiento Pentest (Permisos EXECUTE, oráculos UUID,
--                y aislamiento estricto de canales de chat y actas por Rol)
-- ============================================================================

-- 1. Endurecer funciones SECURITY DEFINER contra consulta cruzada de UUIDs
CREATE OR REPLACE FUNCTION public.has_signed_nda(uid uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND uid IS DISTINCT FROM auth.uid() AND public.current_user_role() IS DISTINCT FROM 'owner' THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = uid AND is_active = true AND (role = 'owner' OR nda_accepted = true)
  );
END;
$$;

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

  IF v_role = 'partner' THEN
    IF mod = 'negotiation' THEN
      RETURN true;
    ELSIF mod IN ('legal', 'engineering') THEN
      RETURN NOT need_write;
    END IF;
    RETURN false;
  ELSIF v_role = 'legal' THEN
    IF mod IN ('negotiation', 'legal') THEN
      RETURN true;
    END IF;
    RETURN false;
  ELSIF v_role = 'engineer' THEN
    IF mod = 'engineering' THEN
      RETURN true;
    ELSIF mod = 'legal' AND sub = 'nnn_agreements' THEN
      RETURN NOT need_write;
    END IF;
    RETURN false;
  END IF;

  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.can_read_document(uid uuid, doc_id uuid)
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
  v_doc record;
BEGIN
  IF uid IS NULL OR doc_id IS NULL THEN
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

  SELECT id, module, subsection
    INTO v_doc
  FROM public.documents
  WHERE id = doc_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_doc.module = 'rd' THEN
    IF v_nda IS DISTINCT FROM true THEN
      RETURN false;
    END IF;
    RETURN EXISTS (
      SELECT 1 FROM public.rd_file_permissions p
      WHERE p.document_id = doc_id
        AND p.user_id = uid
        AND (p.expires_at IS NULL OR p.expires_at > now())
    );
  END IF;

  RETURN public.has_folder_access(uid, v_doc.module, v_doc.subsection, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.user_has_any_rd_access(uid uuid)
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

  IF v_nda IS DISTINCT FROM true THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.rd_file_permissions p
    WHERE p.user_id = uid
      AND (p.expires_at IS NULL OR p.expires_at > now())
  );
END;
$$;

-- 2. Aislamiento de canales por Rol:
--    - owner / partner: negociacion, legal, ingenieria
--    - legal: negociacion, legal
--    - engineer: exclusivamente ingenieria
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
  v_slug public.chat_channel_slug;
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

  SELECT slug INTO v_slug
  FROM public.channels
  WHERE id = p_channel_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_role IN ('owner', 'partner') THEN
    RETURN true;
  ELSIF v_role = 'legal' THEN
    RETURN v_slug IN ('negociacion', 'legal');
  ELSIF v_role = 'engineer' THEN
    RETURN v_slug = 'ingenieria';
  END IF;

  RETURN false;
END;
$$;

-- Actualizar pin_message_as_agreement para exigir acceso al canal
CREATE OR REPLACE FUNCTION public.pin_message_as_agreement(
  p_message_id uuid,
  p_note text DEFAULT ''
)
RETURNS public.pinned_agreements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_msg public.chat_messages;
  v_existing public.pinned_agreements;
  v_created public.pinned_agreements;
  v_hash text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;

  SELECT * INTO v_msg FROM public.chat_messages WHERE id = p_message_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mensaje no encontrado';
  END IF;

  IF NOT public.can_access_channel(v_uid, v_msg.channel_id) THEN
    RAISE EXCEPTION 'Sin acceso a este canal';
  END IF;

  SELECT * INTO v_existing FROM public.pinned_agreements WHERE message_id = p_message_id;
  IF FOUND THEN
    RETURN v_existing;
  END IF;

  v_hash := encode(
    extensions.digest(
      convert_to(
        v_msg.id::text || '|' || v_msg.channel_id::text || '|' || v_msg.texto_original || '|' || v_msg.texto_traducido,
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );

  INSERT INTO public.pinned_agreements (
    channel_id,
    message_id,
    pinned_by,
    snapshot_original,
    snapshot_translated,
    snapshot_language,
    content_sha256,
    note
  )
  VALUES (
    v_msg.channel_id,
    v_msg.id,
    v_uid,
    v_msg.texto_original,
    v_msg.texto_traducido,
    v_msg.idioma_detectado || '->' || v_msg.target_language,
    v_hash,
    COALESCE(p_note, '')
  )
  RETURNING * INTO v_created;

  UPDATE public.chat_messages
  SET is_pinned_agreement = true
  WHERE id = v_msg.id;

  RETURN v_created;
END;
$$;

-- Reemplazar políticas RLS de channels, chat_messages y pinned_agreements
DROP POLICY IF EXISTS channels_select ON public.channels;
CREATE POLICY channels_select ON public.channels
  FOR SELECT TO authenticated
  USING (public.can_access_channel(auth.uid(), id));

DROP POLICY IF EXISTS chat_messages_select ON public.chat_messages;
CREATE POLICY chat_messages_select ON public.chat_messages
  FOR SELECT TO authenticated
  USING (public.can_access_channel(auth.uid(), channel_id));

DROP POLICY IF EXISTS chat_messages_insert ON public.chat_messages;
CREATE POLICY chat_messages_insert ON public.chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND public.can_access_channel(auth.uid(), channel_id)
  );

DROP POLICY IF EXISTS pinned_agreements_select ON public.pinned_agreements;
CREATE POLICY pinned_agreements_select ON public.pinned_agreements
  FOR SELECT TO authenticated
  USING (public.can_access_channel(auth.uid(), channel_id));

-- 3. Revocar EXECUTE de PUBLIC y anon sobre todas las funciones de public
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;

-- ============================================================================
-- Migración 004: Soporte Trilingüe Automático (ES / EN / ZH)
-- ============================================================================

DO $$
DECLARE
  v_con text;
BEGIN
  SELECT conname INTO v_con
  FROM pg_constraint
  WHERE conrelid = 'public.profiles'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%preferred_language%';

  IF v_con IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', v_con);
  END IF;
END $$;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_preferred_language_check
  CHECK (preferred_language IN ('es', 'en', 'zh'));

ALTER TABLE public.channels
  ADD COLUMN IF NOT EXISTS name_en text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS description_en text NOT NULL DEFAULT '';

UPDATE public.channels SET
  name_en = 'Negotiation',
  description_en = 'Commercial terms, royalties, subrogation, and master contract drafts.'
WHERE slug = 'negociacion';

UPDATE public.channels SET
  name_en = 'Legal',
  description_en = 'NNN agreements, industrial property, patents, and utility models.'
WHERE slug = 'legal';

UPDATE public.channels SET
  name_en = 'Engineering',
  description_en = 'Technical drawings, stepped recesses, double hollow shaft, and manufacturing tolerances.'
WHERE slug = 'ingenieria';

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS translations jsonb NOT NULL DEFAULT '{}'::jsonb;
