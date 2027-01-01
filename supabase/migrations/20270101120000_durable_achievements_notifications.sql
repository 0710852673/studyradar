-- SOURCE ONLY / NOT APPLIED: Study Radar 1.0 durable milestones and notices.
-- BLOCKER: reconcile Drizzle history and review pending 0009/0010 first.
-- The Cloud migration tool runs older pending entries; do not bypass that check.
-- Owner backup/export and isolated RLS/milestone rehearsal required before application.
-- Existing users, study/waste logs, awards, and storage are never deleted or reset.
-- Rollback: revert UI and revoke new RPCs, keeping notification history intact.
-- REVIEW ONLY: owner selected source changes only on 2026-12-14. NOT APPLIED.
-- Submit through the approved Cloud migration process before live award saving can work.
-- Correct the ambiguous PL/pgSQL conflict target without touching any saved records.
-- The authenticated user is derived from auth.uid(); callers cannot award another account.
-- Unique (user_id, achievement_id) plus ON CONFLICT makes repeated syncs idempotent.
-- This is the current replacement definition, not an applied migration.
-- Prerequisite: achievement_awards has the unique constraint named below and email_status.
-- New awards explicitly skip email, even if the older table default is still pending.

CREATE OR REPLACE FUNCTION public.award_my_eligible_achievements()
RETURNS TABLE (
  id uuid,
  achievement_id text,
  title text,
  description text,
  awarded_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_total_hours numeric := 0;
  v_session_count integer := 0;
  v_longest_streak integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT COALESCE(SUM(minutes), 0)::numeric / 60, COUNT(*)::integer
    INTO v_total_hours, v_session_count
    FROM public.study_sessions
    WHERE user_id = v_user_id;

  WITH study_days AS (
    SELECT DISTINCT date AS study_date
    FROM public.study_sessions
    WHERE user_id = v_user_id
  ),
  islands AS (
    SELECT study_date - ROW_NUMBER() OVER (ORDER BY study_date)::integer AS streak_group
    FROM study_days
  ),
  streak_lengths AS (
    SELECT COUNT(*)::integer AS days_in_a_row
    FROM islands
    GROUP BY streak_group
  )
  SELECT COALESCE(MAX(days_in_a_row), 0)
    INTO v_longest_streak
    FROM streak_lengths;

  RETURN QUERY
  INSERT INTO public.achievement_awards
    (user_id, achievement_id, title, description, email_status)
  SELECT v_user_id, eligible.achievement_id, eligible.title, eligible.description, 'skipped'
  FROM (
    VALUES
      ('first', 'The First Step', 'Log your very first study session', v_session_count >= 1),
      ('h10', 'First 10 Hours', 'Log 10 total study hours', v_total_hours >= 10),
      ('h100', 'First 100 Hours', 'Log 100 total study hours', v_total_hours >= 100),
      ('h500', '500 Study Hours', 'The long game pays off', v_total_hours >= 500),
      ('s7', '7 Day Streak', 'Study 7 days in a row', v_longest_streak >= 7),
      ('s30', '30 Day Streak', 'A full month of consistency', v_longest_streak >= 30)
  ) AS eligible(achievement_id, title, description, unlocked)
  WHERE eligible.unlocked
  ON CONFLICT ON CONSTRAINT achievement_awards_user_id_achievement_id_key DO NOTHING
  RETURNING achievement_awards.id, achievement_awards.achievement_id,
    achievement_awards.title, achievement_awards.description, achievement_awards.awarded_at;
END;
$$;

REVOKE ALL ON FUNCTION public.award_my_eligible_achievements() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_my_eligible_achievements() TO authenticated, service_role;

-- Awards are written only by the SECURITY DEFINER function or trusted server roles.
REVOKE ALL ON TABLE public.achievement_awards FROM anon, authenticated;
GRANT SELECT ON TABLE public.achievement_awards TO authenticated;

COMMENT ON FUNCTION public.award_my_eligible_achievements() IS
  'Idempotently awards the authenticated student every milestone reached from saved study_sessions; no caller-supplied user ID is accepted.';

-- REVIEW ONLY / NOT APPLIED. Requires owner-approved backup, staging rehearsal,
-- then explicit approval before using the Cloud migration tool. No outbound sends.
-- Additive storage: existing awards and browser notice history are untouched.
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  source_key text NOT NULL,
  kind text NOT NULL DEFAULT 'achievement',
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  UNIQUE (user_id, source_key)
);
CREATE INDEX notifications_user_created_idx ON public.notifications(user_id, created_at DESC, id);
REVOKE ALL ON public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "students read own notification history" ON public.notifications
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- Only trusted awards create notices. Caller cannot supply recipients or content.
-- Lazily restores each student's six existing milestones without a bulk backfill.
CREATE FUNCTION public.get_my_notification_history()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid(); v_result jsonb;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  INSERT INTO public.notifications(user_id, source_key, kind, title, body, created_at)
  SELECT v_user, 'award:' || a.id::text, 'achievement',
    'Achievement unlocked — ' || a.title,
    rtrim(a.description, '.') || '. Your effort is adding up — keep going!', a.awarded_at
  FROM public.achievement_awards a WHERE a.user_id = v_user
  ON CONFLICT (user_id, source_key) DO NOTHING;
  SELECT jsonb_build_object(
    'items', COALESCE((SELECT jsonb_agg(to_jsonb(n) ORDER BY n.created_at DESC, n.id)
      FROM (SELECT id, kind, title, body, created_at, read_at FROM public.notifications
        WHERE user_id = v_user ORDER BY created_at DESC, id LIMIT 40) n), '[]'::jsonb),
    'unread', (SELECT count(*) FROM public.notifications WHERE user_id = v_user AND read_at IS NULL)
  ) INTO v_result;
  RETURN v_result;
END; $$;
CREATE FUNCTION public.mark_my_notifications_read()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  UPDATE public.notifications SET read_at = now() WHERE user_id = v_user AND read_at IS NULL;
END; $$;
REVOKE ALL ON FUNCTION public.get_my_notification_history() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_my_notifications_read() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_notification_history() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_my_notifications_read() TO authenticated, service_role;
-- Rollback: return UI to legacy cached notices, revoke function execution; retain
-- the table and all history. Never DROP/TRUNCATE or remove existing awards.

-- REVIEW ONLY / NOT APPLIED. Back up and obtain explicit owner approval first.
-- Follow ALL older event-grant migrations; do not replay older broad grants later.
-- Preserve every historical event. No new IP collection or retention deletion.
REVOKE ALL ON public.security_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.security_events TO authenticated;
GRANT INSERT(kind, path) ON public.security_events TO anon, authenticated;
GRANT ALL ON public.security_events TO service_role;
DROP POLICY IF EXISTS "clients record limited auth failure events" ON public.security_events;
DROP POLICY IF EXISTS "visitors record own security events" ON public.security_events;
DROP POLICY IF EXISTS "anyone can record a security event" ON public.security_events;
CREATE POLICY "clients record unattributed auth failures" ON public.security_events
  FOR INSERT TO anon, authenticated WITH CHECK (
    kind IN ('sign_in_failed', 'google_sign_in_failed') AND user_id IS NULL
    AND email IS NULL AND detail IS NULL AND user_agent IS NULL
    AND severity = 'info' AND (path IS NULL OR path = '/auth')
  );
-- Existing admin SELECT policy remains. Clients cannot submit identities/severity.
REVOKE INSERT, UPDATE ON public.device_events FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
-- Rollback: disable the browser failure reporter, retaining restricted grants and
-- all event rows. Never restore unrestricted insert policies or destructive grants.
