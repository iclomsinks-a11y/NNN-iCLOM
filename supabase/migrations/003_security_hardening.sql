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
