-- ============================================================================
-- Migration 007: Expand engineering vault subsections from V1.0 to Full Bath
-- Covers every version and product line of iCLOM engineering documentation.
-- ============================================================================

ALTER TYPE public.vault_subsection ADD VALUE IF NOT EXISTS 'peripherals';
ALTER TYPE public.vault_subsection ADD VALUE IF NOT EXISTS 'pick_tea';
ALTER TYPE public.vault_subsection ADD VALUE IF NOT EXISTS 'stone';
ALTER TYPE public.vault_subsection ADD VALUE IF NOT EXISTS 'island';
ALTER TYPE public.vault_subsection ADD VALUE IF NOT EXISTS 'full_kitchen';
ALTER TYPE public.vault_subsection ADD VALUE IF NOT EXISTS 'caravan_yacht';
ALTER TYPE public.vault_subsection ADD VALUE IF NOT EXISTS 'bath';
ALTER TYPE public.vault_subsection ADD VALUE IF NOT EXISTS 'full_bath';
