-- Keep the full site_settings row private to administrators.
-- Public clients receive only a fixed, minimal projection. Inactive draft
-- announcement/maintenance text is never exposed through the public RPC.

DROP POLICY IF EXISTS "signed-in users read settings" ON public.site_settings;
DROP POLICY IF EXISTS "admins read settings" ON public.site_settings;
CREATE POLICY "admins read settings"
  ON public.site_settings
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.get_public_site_settings()
RETURNS TABLE (
  maintenance_mode boolean,
  maintenance_message text,
  signups_enabled boolean,
  google_login_enabled boolean,
  announcement text,
  announcement_active boolean,
  max_writes_per_minute integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    settings.maintenance_mode,
    CASE WHEN settings.maintenance_mode THEN settings.maintenance_message ELSE ''::text END,
    settings.signups_enabled,
    settings.google_login_enabled,
    CASE WHEN settings.announcement_active THEN settings.announcement ELSE NULL::text END,
    settings.announcement_active,
    settings.max_writes_per_minute
  FROM public.site_settings AS settings
  WHERE settings.id = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_site_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_site_settings() TO anon, authenticated;
