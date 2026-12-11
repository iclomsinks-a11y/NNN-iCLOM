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
