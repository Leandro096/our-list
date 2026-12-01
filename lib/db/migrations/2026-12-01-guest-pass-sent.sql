-- Tracks when the final invitation (entry pass) was sent to a confirmed guest.
-- invitation_sent_at keeps tracking the save the date. Run once in the Supabase SQL editor. Safe to re-run.
ALTER TABLE public.guests ADD COLUMN IF NOT EXISTS pass_sent_at timestamp with time zone;
