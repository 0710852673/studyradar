import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const migration = readFileSync(
  new URL("../drizzle/migrations/0008_restrict_full_site_settings_access.sql", import.meta.url),
  "utf8",
);

test("full settings reads require the administrator role", () => {
  expect(migration).toContain('DROP POLICY IF EXISTS "signed-in users read settings"');
  expect(migration).toMatch(
    /FOR SELECT TO authenticated USING \(\(SELECT public\.has_role\(\(SELECT auth\.uid\(\)\), 'admin'::public\.app_role\)\)\)/,
  );
});

test("public settings hide inactive announcement and maintenance drafts", () => {
  expect(migration).toContain(
    "CASE WHEN settings.maintenance_mode THEN settings.maintenance_message ELSE ''::text END",
  );
  expect(migration).toContain(
    "CASE WHEN settings.announcement_active THEN settings.announcement ELSE NULL::text END",
  );
});

test("public settings use a fixed projection rather than the full row", () => {
  expect(migration).toContain("SET search_path = public");
  expect(migration).toContain("WHERE settings.id = true LIMIT 1");
  expect(migration).not.toMatch(/SELECT\s+(?:settings\.)?\*/i);
  expect(migration).not.toMatch(/\bupdated_at\b/i);
  expect(migration).toContain(
    "REVOKE ALL ON FUNCTION public.get_public_site_settings() FROM PUBLIC",
  );
});
