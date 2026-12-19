# Study Radar 1.0 migration, privacy and credential review

Review date: 2026-12-19. Source baseline: `b4a808751b184e433cf51b06dbe383d0f829ccfd`.

This is a source review, not a live Supabase audit. No production data, settings, migrations, credentials or retention policies were changed.

## Migration inventory and safe execution

The repository contains two migration histories:
- `supabase/migrations/`: timestamped Supabase CLI migrations, including the 1.0 integrity, privilege, settings, event-write, profile-moderation and achievement-award changes.
- `drizzle/migrations/`: Drizzle SQL history through `0010_protect_profile_moderation`. The Drizzle journal currently ends at index 10; later Supabase migrations are not represented by matching Drizzle journal entries.

Do not assume either history is fully applied remotely. Before execution, the owner/operator must:
1. Confirm the target Supabase project ref and environment; never run against production by default.
2. Capture `supabase migration list --linked` and compare remote history with every local timestamped migration. Resolve any drift manually; do not blindly push.
3. Take and verify a recoverable database backup, including schema and data. Record the backup timestamp and restore point.
4. Review each unapplied SQL file in order, especially functions/triggers, role grants, RLS policies, and the award RPC. Confirm expected tables, enum types, roles and existing policy names.
5. Obtain explicit owner approval for the exact migration list and maintenance window.
6. Apply only the approved files using the Supabase CLI to the confirmed project. Do not use Drizzle push or schema reset as a substitute.
7. Re-run migration listing and inspect the resulting schema, function definitions, grants, RLS enablement and policies for every affected table.
8. Run API-role tests as anon, authenticated student A, authenticated student B and admin. Verify A cannot read/write B's records, students cannot change admin-controlled profile fields, non-admins cannot read full site settings or admin tables, and only permitted event writes succeed.
9. Save command output and verification evidence without exporting student data or secrets.

### Rollback / recovery

These migrations include DDL, policy, privilege and function changes. There is no safe generic reverse script. Do not delete migration history or manually mark migrations reverted. If a migration fails before commit, inspect transaction state and migration logs before retrying. If a successfully applied migration causes a defect, prefer a reviewed forward-fix migration. Restore a backup only under owner approval and a documented recovery plan because restoring can overwrite newer legitimate records. Never drop tables or truncate data as a rollback shortcut.

### Key migration groups to verify

- Signup/profile integrity: `20261111110000_studyradar_1_0_integrity_guards.sql`, `20261211093000_protect_profile_moderation.sql`.
- API privilege and event-write restrictions: `20261111130000_lock_down_api_role_privileges.sql`, `20261211090000_restrict_client_event_writes.sql`.
- Settings projection and access: `20261120150000_public_auth_settings_rpc.sql`, `20261120170000_restrict_site_settings_reads.sql`, `20261211094000_harden_public_site_settings_projection.sql`.
- Achievement award RPC: `20261211100000_reliable_achievement_awards.sql`. Its idempotency, auth.uid() ownership and table grants require live verification before enabling the caller path.

## Source-level security review

- **RLS/admin:** Admin UI data reads are grouped and fail closed if any query errors. The browser code uses `has_role` checks, but UI gating is not a security boundary; live RLS, function grants and role membership must be tested after migrations.
- **Site settings:** Source migrations restrict full-row reads to admins and expose fixed public RPC projections. Confirm the policies and grants are actually deployed. Check SECURITY DEFINER ownership and search_path on all privileged RPCs.
- **Student isolation:** Client queries are generally scoped by `user_id`; the database remains authoritative. Preview isolation fixes are browser-tested with intercepted fixtures only, not live RLS proof.
- **Restore:** The server function requires authenticated admin role, limits each imported table to 50,000 rows, filters columns, skips unknown users and avoids overwriting existing IDs. Live dry-run and restore verification remain owner-only; review all Supabase query errors and audit outcomes during the approved test.
- **Notifications:** Achievement email delivery is intentionally disabled in source (410 response), and the 1.0 migration marks awards local-only. Confirm the deployed Edge Function version is also disabled; source alone cannot prove deployment state.
- **Security-IP function:** Client invocation is hard-disabled in `src/lib/studyos/security.ts`. The Edge Function source still accepts auth-event kinds and stores source IPs if deployed and called. It also performs a 30-day cleanup delete. Keep it disabled/un-deployed for 1.0; do not enable it or run retention cleanup without separate owner/privacy approval.
- **Error handling:** Security logging is best-effort and must not block sign-in. Auth settings fail closed for registration and Google sign-in. Do not expose raw provider or database errors to public users.
- **Telemetry:** `recordActivity` and `recordVisitOnce` are no-ops. No precise location collection should be introduced. `device_events` browser INSERT privileges are revoked in the later migration source.

## device_events privacy review

The schema and admin snapshot show fields including account attribution, event kind, path, platform, user-agent, source IP/location fields and timestamps. The admin projection currently selects only `id,user_id,kind,path,platform,created_at`; the browser activity writer is a no-op. Earlier audit notes in the repository describe historical rows with IP/location and account identifiers, but those counts were not re-queried in this source-only pass.

Recommended minimal 1.0 policy:
- Keep browser product-activity writes disabled.
- Do not collect precise location, raw IP, full user-agent fingerprints, or email in product analytics.
- If security logs are retained, use a separate restricted security table, minimal event allowlist, short documented retention, admin-only access and no student-facing exposure.
- Establish a retention schedule only after owner/legal review; do not retroactively delete or modify existing rows without approval.
- Remove IP/location fields from future product analytics schemas where safely possible through a separately reviewed migration.

## Historical credential rotation checklist

Historical Git blobs may retain credentials even if the current tree does not. Do not print, copy, paste or include old secret values in tickets or logs.

1. Identify credential *types and locations* using a secret scanner configured to redact values; review only file paths, commit IDs and provider names.
2. Treat any historical service-role key, database password, OAuth client secret, SMTP/API token or deployment token as compromised until proven otherwise.
3. Create replacement credentials in the provider console, update only the approved secret store, and validate the new credential in a non-production test first.
4. Coordinate a short cutover, update server-side secrets, verify expected service behavior, then revoke the old credential.
5. Rotate dependent database passwords and tokens, review provider audit logs, and confirm no old credential remains active.
6. Rewrite Git history only if the owner explicitly approves a coordinated history rewrite; it disrupts clones, forks and open PRs. Rotation/revocation is still required even after rewriting.
7. Record completion by credential class and revocation date, never by secret value.

## Owner-only checks

Production migration execution, backup/restore, live RLS/API grants verification, credential rotation, deployed Edge Function inventory, historical event retention changes, real OAuth/email verification and release approval remain blocked pending explicit owner authorization.
