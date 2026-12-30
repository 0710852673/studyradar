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
