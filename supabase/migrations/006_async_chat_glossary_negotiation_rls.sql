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

-- Trigger: cada mensaje insertado con translation_status = 'pending' se encola
-- automáticamente en translation_jobs y dispara webhook asíncrono si pg_net está activo.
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

    -- Disparo opcional asíncrono vía pg_net si está configurado en el proyecto Supabase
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
        -- Si pg_net no está habilitado, el cliente o cron worker procesará la cola sin fallar el INSERT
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

-- Sembrar glosario industrial y de propiedad industrial iCLOM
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

-- Archivo inmutable de Actas JSON firmadas con SHA-256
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

-- Bloquear cualquier modificación o borrado de una cláusula una vez sellada ('aceptado' + locked_at)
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

-- Función transaccional de aprobación bilateral: al ser aceptado por Titular e Inversor,
-- emite el acta inmutable JSON firmada con SHA-256 y bloquea definitivamente la cláusula.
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
    -- Construcción canónica del Acta Inmutable JSON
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

-- Mínimo privilegio estricto:
--   - owner: acceso total a todos los canales e historial completo.
--   - Resto de roles (partner, legal, engineer): únicamente canales asignados en
--     channel_members con membresía vigente (expires_at IS NULL OR expires_at > now()).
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

-- Devuelve la marca temporal exacta a partir de la cual un usuario puede leer historial del canal.
-- Para asesores externos (legal, engineer) y miembros invitados, oculta por completo mensajes anteriores a invited_at.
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

-- Políticas RLS de mínimo privilegio con corte histórico estricto desde invited_at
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

-- Endurecer has_folder_access: asesores externos (legal / engineer) NO heredan acceso
-- por defecto a las carpetas raíz de negociación estratégica y financiera sin permiso explícito.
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

  -- Evaluación explícita obligatoria en folder_permissions (mínimo privilegio)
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

  -- Sin permiso explícito en folder_permissions: denegar carpetas estratégicas de negociación
  IF v_role = 'partner' AND mod = 'negotiation' THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

-- Publicar nuevas tablas en Realtime
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.negotiation_terms;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.glossary_terms;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.cad_annotations;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Permisos EXECUTE restringidos
REVOKE EXECUTE ON FUNCTION public.approve_negotiation_term(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_negotiation_term(uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.channel_visible_since(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.channel_visible_since(uuid, uuid) TO authenticated, service_role;
