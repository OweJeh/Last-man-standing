-- Add admin-selectable final stage mode ('shuffler' or 'wheel') to raffle_rounds
ALTER TABLE public.raffle_rounds
  ADD COLUMN IF NOT EXISTS final_stage_mode TEXT NOT NULL DEFAULT 'shuffler'
  CHECK (final_stage_mode IN ('shuffler', 'wheel'));

