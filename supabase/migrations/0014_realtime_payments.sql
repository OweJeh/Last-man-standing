-- ============================================================================
-- LAST MAN STANDING RAFFLE – 0014_realtime_payments.sql
-- Enable Supabase Realtime for the payment_submissions table so the admin
-- payment page receives INSERT / UPDATE events over WebSocket without polling.
-- Safe to re-run (exception handler swallows duplicate_object errors).
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_submissions;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;

