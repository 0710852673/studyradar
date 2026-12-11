-- Keep the Drizzle migration history aligned with the Supabase release migration.
-- Product activity tracking is disabled; clients may append only auth-failure events.

DROP POLICY IF EXISTS "anyone records activity" ON public.device_events;
DROP POLICY IF EXISTS "visitors record coarse activity" ON public.device_events;
REVOKE INSERT ON TABLE public.device_events FROM PUBLIC, anon, authenticated;
REVOKE INSERT (kind, path, platform, user_agent)
  ON TABLE public.device_events FROM PUBLIC, anon, authenticated;
REVOKE UPDATE, DELETE ON TABLE public.device_events FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "anyone can record a security event" ON public.security_events;
DROP POLICY IF EXISTS "visitors record own security events" ON public.security_events;
DROP POLICY IF EXISTS "clients record limited auth failure events" ON public.security_events;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.security_events FROM PUBLIC, anon, authenticated;
REVOKE INSERT (user_id, kind, severity, email, detail, user_agent, path)
  ON TABLE public.security_events FROM PUBLIC, anon, authenticated;

GRANT INSERT (user_id, kind, severity, email, detail, user_agent, path)
  ON TABLE public.security_events TO anon, authenticated;

CREATE POLICY "clients record limited auth failure events"
  ON public.security_events
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    user_id IS NULL
    AND kind IN ('sign_in_failed', 'google_sign_in_failed')
    AND severity IN ('info', 'warning')
    AND (detail IS NULL OR char_length(detail) <= 500)
    AND (email IS NULL OR char_length(email) <= 320)
    AND (path IS NULL OR char_length(path) <= 300)
    AND (user_agent IS NULL OR char_length(user_agent) <= 400)
  );
