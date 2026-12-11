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
