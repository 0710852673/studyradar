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
