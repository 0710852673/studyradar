-- Study Radar 1.0 records achievements in-app only.
-- Preserve historical email_status values, but force every new award to skipped.
-- No member email or push notification is sent by this migration.

CREATE OR REPLACE FUNCTION public.keep_achievement_awards_local()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.email_status := 'skipped';
  NEW.email_sent_at := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS achievement_awards_local_only ON public.achievement_awards;
CREATE TRIGGER achievement_awards_local_only
  BEFORE INSERT ON public.achievement_awards
  FOR EACH ROW
  EXECUTE FUNCTION public.keep_achievement_awards_local();

ALTER TABLE public.achievement_awards
  ALTER COLUMN email_status SET DEFAULT 'skipped';

COMMENT ON COLUMN public.achievement_awards.email_status IS
  'Outbound achievement email is disabled in Study Radar 1.0; new awards are always marked skipped. Historical delivery states are preserved.';
