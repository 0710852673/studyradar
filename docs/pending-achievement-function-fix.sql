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
