# Study Radar: independent Supabase and Vercel migration plan

## Status and safety boundary

This is a read-only audit and implementation plan. No code, environment variables, migrations, production rows, auth settings, secrets, deployments, DNS, or the published Lovable site were changed. No secret values or individual student records were read.

Repository state inspected: clean working tree; current revision `b7b59dc` on `edit/ast-LGY6DFAG`, with `main`/`origin/main` at the same revision. The repository has `bun.lock`, no `vercel.json`, and no Vercel project settings in source.

## 1. Backend ownership and available paths

- The backend connected to this Lovable workspace is **Lovable-managed**: the project-info tool reports `Managed by Lovable: true`, and the backend is healthy.
- The project reference named in the request is **not the reference reported by this workspace**. No independent Supabase connection is available through the workspace connector list, so ownership of that separately named project cannot be confirmed here. Treat it as an unverified target until the owner confirms access in their own Supabase account.
- Available source path: the current Cloud backend, `supabase/migrations`, `supabase/config.toml`, `drizzle/migrations` history, and the application source.
- Available data path: Lovable Cloud's **More → Database → Manage → Settings → Export project data → Export data**. The official export includes database structure and records, including auth user accounts and password hashes. It excludes storage files, sign-in provider settings, secrets, API keys, and Edge Function code.
- The official restore path for the independent project is a PostgreSQL custom-format `.backup` restored with `pg_restore` using a PostgreSQL 16-or-newer client. Inspect the archive with `pg_restore --list`; do not use `--clean` blindly and do not overwrite managed destination schemas without reviewing the archive.
- The currently published Lovable URL and its database must remain untouched and live while the independent Vercel+Supabase site is prepared and tested.

## 2. Live inventory

### Schemas and managed objects

- Application schema: `public`.
- Provider-managed schemas observed: `auth`, `storage`, `realtime`, `vault`, `graphql`, `graphql_public`, `extensions`, `pgbouncer`, `pg_toast`, and `supabase_migrations`.
- `drizzle` contains migration history only. `drizzle/schema.ts` is intentionally blank and no package script invokes Drizzle at runtime.
- Do not hand-recreate provider-managed `auth`, `storage`, `realtime`, `vault`, or GraphQL tables. Restore only the required data according to the official migration guide and let the destination service own its system schemas.
- Extensions observed: `pgcrypto`, `uuid-ossp`, `pg_stat_statements`, `supabase_vault`, and `plpgsql`. No `pg_cron` extension or `cron.job` relation was found; no scheduled job was verified.

### Public tables and columns

The live public schema contains these 18 tables. This is the inventory to reproduce and compare against the reviewed SQL; the live catalog and migration sources, not a hand-written approximation, must be used for the final baseline.

- `profiles`: `id`, `name`, `track`, `exam_year`, `exam_date`, `stream`, `subjects`, `daily_target_hours`, `onboarded`, `created_at`, `updated_at`, `avatar_url`, `email`, `terms_accepted_at`, `is_demo`, `city`, `district`, `mobile`, `school`, `grade`, `guardian_name`, `guardian_phone`, `bio`, `suspended`, `suspended_reason`, `suspended_at`, `last_seen_at`.
- `user_roles`: `id`, `user_id`, `role` (`app_role`: `admin`, `student`).
- `study_sessions`: `id`, `user_id`, `date`, `subject`, `minutes`, `note`, `created_at`.
- `wasted_time`: `id`, `user_id`, `date`, `minutes`, `reason`, `created_at`.
- `marks`: `id`, `user_id`, `subject`, `exam_name`, `marks`, `total`, `date`, `created_at`.
- `chapters`: `id`, `user_id`, `subject`, `title`, `status`, `position`, `created_at`.
- `achievement_awards`: `id`, `user_id`, `achievement_id`, `title`, `description`, `awarded_at`, `email_status`, `email_sent_at`.
- `referral_codes`: `user_id`, `code`, `created_at`.
- `referral_signups`: `id`, `referrer_id`, `referred_user_id`, `created_at`.
- `resources`: `id`, `name`, `url`, `normalized_url`, `description`, `category`, `subjects`, `exams`, `publisher`, `status`, `featured`, `created_by`, `created_at`, `updated_at`.
- `resource_suggestions`: `id`, `user_id`, `name`, `url`, `normalized_url`, `description`, `category`, `subjects`, `exams`, `reason`, `status`, `admin_response`, `reviewed_by`, `reviewed_at`, `created_at`, `updated_at`.
- `saved_items`: `id`, `user_id`, `item_key`, `title`, `kind`, `note`, `href`, `created_at`.
- `contact_messages`: `id`, `user_id`, `topic`, `name`, `email`, `message`, `status`, `created_at`.
- `feedback`: `id`, `user_id`, `kind`, `message`, `page`, `status`, `created_at`.
- `device_events`: `id`, `user_id`, `email`, `kind`, `ip`, `country`, `region`, `city`, `user_agent`, `platform`, `screen`, `timezone`, `language`, `path`, `referrer`, `created_at`.
- `security_events`: `id`, `user_id`, `email`, `kind`, `severity`, `detail`, `user_agent`, `path`, `created_at`.
- `admin_audit_events`: `id`, `actor_id`, `action`, `entity_type`, `entity_id`, `detail`, `created_at`.
- `site_settings`: `id`, `maintenance_mode`, `maintenance_message`, `signups_enabled`, `google_login_enabled`, `announcement`, `announcement_active`, `max_writes_per_minute`, `updated_at`.

### Constraints, indexes, and RLS

- UUID primary keys are used throughout. Foreign keys to `auth.users(id)` exist on `profiles.id`, `user_roles.user_id`, `study_sessions.user_id`, `marks.user_id`, `chapters.user_id`, `wasted_time.user_id`, `achievement_awards.user_id`, `device_events.user_id`, `referral_codes.user_id`, and both `referral_signups` user columns.
- Important uniqueness/check rules include `(user_id, achievement_id)`, `referral_codes.code`, `referral_signups.referred_user_id`, `resources.normalized_url`, `saved_items(user_id, item_key)`, the partial open-resource-suggestion link index, resource/feedback/status/exam checks, contact/feedback length checks, achievement email-state checks, and the study/marks integrity guards.
- Indexes cover primary/unique keys plus user/date, user/created-at, resource-directory, resource-suggestion, security/activity created-at, and achievement-awarded access paths. The full `pg_constraint` and `pg_indexes` definitions must be exported into the migration worksheet and compared after restore; do not rely on names alone.
- RLS is enabled across the public application tables. Policy counts observed: `achievement_awards` 1; `admin_audit_events` 1; `chapters` 5; `contact_messages` 4; `device_events` 2; `feedback` 4; `marks` 5; `profiles` 5; `referral_codes` 0; `referral_signups` 1; `resource_suggestions` 3; `resources` 4; `saved_items` 3; `security_events` 2; `site_settings` 3; `study_sessions` 5; `user_roles` 3; `wasted_time` 4.
- Important live behavior: achievement awards are readable by the owner/admin; `device_events` has admin read/delete and no client INSERT; `security_events` has admin read plus a limited failed-sign-in INSERT; `site_settings` is admin-read with narrow public RPC projections; `referral_codes` has RLS enabled but no policy and must not be assumed readable.
- `device_events` and `security_events` contain legacy sensitive fields. Preserve historical rows under restricted access; do not re-enable raw-IP collection or expose those fields in broad admin views.

### Triggers and functions/RPCs

Public triggers observed: `achievement_awards_local_only`, `contact_messages_audit`, `feedback_audit`, `profiles_moderation_audit`, `profiles_protect_moderation`, `profiles_updated_at`, `resource_suggestions_audit`, `resource_suggestions_prepare`, `resources_audit`, `resources_audit_delete`, `resources_prepare`, `site_settings_audit`, and `site_settings_updated_at`.

Auth triggers observed on `auth.users`: `on_auth_user_created` → `handle_new_user()` and `on_auth_user_referred` → `capture_referral_signup()`.

Public functions/RPCs observed: `award_my_eligible_achievements`, `capture_referral_signup`, `get_my_referral_code`, `get_public_auth_settings`, `get_public_site_settings`, `handle_new_user`, `has_role`, `keep_achievement_awards_local`, `normalize_resource_url`, `prepare_resource`, `prepare_resource_suggestion`, `protect_profile_moderation`, `record_admin_audit`, `record_my_referral`, `review_resource_suggestion`, and `set_updated_at`.

- Most of these are `SECURITY DEFINER`; `normalize_resource_url` and `set_updated_at` are not. Function EXECUTE grants are not uniformly least-privilege: `anon` can currently execute several functions, including `award_my_eligible_achievements`, even though the function rejects a null `auth.uid()`.
- The live `award_my_eligible_achievements()` still has the ambiguous `ON CONFLICT (user_id, achievement_id)` form. `docs/pending-achievement-function-fix.sql` contains the named-constraint correction and explicit `email_status = 'skipped'`; it is not applied.
- `supabase_realtime` publishes `public.achievement_awards`. No client `channel()` usage was found; recreate the publication only if the target app needs it.

### Storage

- `avatars`: private bucket, one object. `profiles.avatar_url` stores an object path such as `<user-id>/avatar-...`; the app creates signed URLs.
- `database_export_24_12_26`: private bucket, one object, apparently an export artifact. Decide separately whether to retain this archive; it is not required for the student app.
- Four `storage.objects` policies govern the avatar bucket: own upload, own update, own delete, and owner/admin read. Keep buckets private and preserve bucket names/object keys. Normal storage re-uploads may create new object IDs or metadata; verify every application reference rather than assuming object IDs are portable.

### Auth, providers, functions, jobs, and secrets

- Aggregate auth baseline: 14 `auth.users`, 16 identities (6 email, 10 Google), 14 profiles, and 15 role rows. These counts are verification checks, not a reason to read individual records.
- Email/password and Google are in use. Current Google sign-in goes through the Lovable broker. Current auth Site URL and redirect allow-list are Lovable-hosted; the independent project needs its own provider and URL configuration.
- The read-only OAuth-server report refers to the MCP OAuth server, which is disabled; that is not evidence that Google sign-in is disabled. SMTP, email-confirmation settings, Google client credentials, and provider settings are not fully exposed by the available read-only tools.
- Source Edge Functions: `supabase/functions/notify-achievement` intentionally returns 410; `supabase/functions/log-security-ip` is a raw-IP design and is disabled by the app flag. Neither should be deployed as part of the migration. `.github/workflows/deploy-security-ip.yml` is a manual workflow with a hard-coded source project reference and `SUPABASE_ACCESS_TOKEN`; do not run it.
- No cron/jobs were verified. The security-IP migration's retention block is not proof of a working schedule.
- The workspace secret listing showed only managed `LOVABLE_API_KEY`; no mail-provider credential was found. Never export or request the Lovable Cloud service-role key. The independent project needs its own server key in Vercel.

### Data-volume baseline for post-restore verification

`auth.users` 14; `auth.identities` 16; `profiles` 14; `user_roles` 15; `study_sessions` 215; `wasted_time` 12; `achievement_awards` 5; `device_events` 246; `security_events` 17; `admin_audit_events` 10; `referral_codes` 7; `resources` 4; `contact_messages` 1; `site_settings` 1; `chapters`, `marks`, `feedback`, `referral_signups`, `resource_suggestions`, and `saved_items` are 0. Storage has one object in each of the two private buckets.

## 3. Schema recreation order and source files

**Do not replay every SQL file blindly.** The live `supabase_migrations.schema_migrations` records only the first eight timestamped migrations, while later source migrations and live objects exist. The Drizzle history has 9 entries versus 11 journal entries. Build a reviewed, consolidated baseline from the live catalog and the following source order, separating schema from data and removing obsolete/unsafe statements.

1. `20260807091406_1e187e65-76ca-4047-bf2a-e74127140f7a.sql` — enum, core profiles/roles/sessions/marks/chapters, initial functions, RLS, and auth trigger.
2. `20260807091440_42ca945f-68ba-4569-a16a-b1b01632aadb.sql` — function privilege corrections.
3. `20260808052447_4867c2bb-001a-4c21-84bb-3510315ff43c.sql` — avatar columns, avatar storage policies, and profile trigger function.
4. `20260808052519_7e9ca9cb-992a-413f-8091-b102e3ad412b.sql` — profile-trigger privilege correction.
5. `20260810142921_e48b2af9-4300-4e6c-a18a-4fa680ab1eb6.sql` — security events; supersede its open insert policy with the reviewed final policy.
6. `20260811095634_ae23fb54-e37d-41a6-82f9-7568634e7d03.sql` — activity/device events and site settings; remove obsolete public-write policy from the final baseline.
7. `20261003151735_95db39ae-9ca4-485b-ab6d-188ee1fd96cc.sql` — independent wasted-time table and RLS.
8. `20261108120000_achievement_tracking_and_email.sql` — achievements/referrals schema and RPCs; exclude its seed/backfill statements from the production data load.
9. `20261111110000_studyradar_1_0_integrity_guards.sql` — integrity guards; review every auth trigger and constraint against the live catalog before inclusion.
10. `20261111130000_lock_down_api_role_privileges.sql` — privilege lock-down, but correct its client `security_events` column grants before use; do not restore broad client-controlled audit fields.
11. `20261120150000_public_auth_settings_rpc.sql` — narrow public auth-settings RPC.
12. `20261120170000_restrict_site_settings_reads.sql` and `20261211094000_harden_public_site_settings_projection.sql` — reconcile to the final admin-only settings read and narrow public projection.
13. `20261211090000_restrict_client_event_writes.sql` — reconcile with the actual live policy; do not copy a grant/policy mismatch into the target.
14. `20261211091000_disable_achievement_email_delivery.sql` — preserve the current no-outbound-email behavior.
15. `20261211092000_add_atomic_resource_review.sql` — admin-only atomic suggestion review.
16. `20261211093000_protect_profile_moderation.sql` — profile moderation protection.
17. `20261211100000_reliable_achievement_awards.sql` — use only after replacing its ambiguous conflict with the reviewed named-constraint correction in `docs/pending-achievement-function-fix.sql`; do not claim the live function is fixed.

Exclude or treat separately:

- `20260808052746_407a148b-093e-4882-8b68-3662d81c3c88.sql`: demo/seed data; do not run it against the production target.
- `20261110100000_security_ip_logging.sql`: raw-IP table/cron design; exclude it.
- `20261110120000_update_ol_al_exam_start_dates.sql` and `20261110123000_update_2028_exam_start_dates.sql`: data changes, not baseline schema; do not apply over restored dates without authoritative confirmation.
- `drizzle/migrations/*`: do not replay alongside the Supabase sequence. Reconcile its history only; it is not the runtime schema source.
- `supabase/config.toml`: contains the source project ID and `verify_jwt = false` for the disabled IP function. Do not copy it unchanged to the target.

## 4. Data, auth, and storage transfer

1. Create the independent Supabase project and a separate staging target where possible. Confirm PostgreSQL compatibility, region, extensions, and access ownership before exporting.
2. Create a full Cloud export through the Cloud UI. Keep the downloaded `.backup` and a separate external copy. Do not use browser SQL inserts or `auth.admin.createUser` to recreate accounts: those approaches do not preserve the original auth UUIDs/password hashes reliably.
3. Inspect the archive with `pg_restore --list`. Restore the required `auth` account/identity data and `public` schema/data using the official restore procedure, preserving every `auth.users.id` UUID. Do not overwrite the destination's managed `auth`, `storage`, `realtime`, or `vault` schemas blindly.
4. Restore `auth.users` and `auth.identities` before dependent public rows. Preserve `raw_user_meta_data`, `raw_app_meta_data`, confirmation state, provider identity links, and password hashes. Existing sessions and refresh tokens should not be carried over; users sign in again. Reconfigure email/SMTP and Google separately.
5. Load public data in dependency order: `profiles`/`user_roles`/`referral_codes`; then `study_sessions`, `marks`, `chapters`, `wasted_time`, `achievement_awards`, `device_events`, `security_events`, `contact_messages`, `feedback`, `saved_items`, `resource_suggestions`, `resources`, `referral_signups`, `admin_audit_events`, and `site_settings`, adjusting for the actual foreign-key graph. Preserve all IDs, timestamps, history, and `avatar_url` paths.
6. Prevent imported historical rows from creating new signup referrals, awards, audit events, or emails. Control trigger execution during the load, then re-enable and test the triggers. Do not disable RLS permanently or use a broad service-role client in browser code.
7. Download storage files separately from Cloud Storage. Recreate private buckets and avatar policies, then upload files with the same bucket names and object keys. Verify signed avatar URLs and profile paths. Storage files are not included in the database export; storage object IDs/metadata may not be preserved by ordinary uploads.
8. Keep legacy `device_events` IP/location fields restricted. Do not create `security_ip_events` or enable the raw-IP function. If a future privacy decision excludes legacy sensitive fields from the target, make that an explicit documented exception; never silently drop history.
9. Verify counts, UUID relationships, auth identities, profile links, role assignments, resource/suggestion links, and storage object keys against the baseline. Regenerate `src/integrations/supabase/types.ts` from the target only after the schema is stable.

## 5. Lovable-only dependencies to replace or verify

- `src/routes/auth.tsx` imports `lovable` and calls `lovable.auth.signInWithOAuth("google")`. Replace with native Supabase `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } })` in the migration branch. Do not use the Lovable broker on the independent backend.
- `src/integrations/lovable/index.ts` and `@lovable.dev/cloud-auth-js` are Lovable-specific. Remove their consumer and dependency only after native Google sign-in passes; do not edit generated files as a shortcut.
- `src/integrations/supabase/client.ts` uses `brokeredPreviewStorage()` from `previewAuthStorage.ts`, which communicates with the Lovable editor. Replace with a native, app-owned Supabase client/session storage for Vercel. Keep `persistSession` and token refresh behavior explicit and test it.
- `src/integrations/supabase/auth-attacher.ts` and `auth-middleware.ts` are Supabase-compatible in principle, but the bearer/session flow and `getClaims()` must be tested against the independent project. `client.server.ts` and `restore.functions.ts` require the target's server-only `SUPABASE_SERVICE_ROLE_KEY`.
- `@lovable.dev/vite-tanstack-config` supplies the current build/Nitro configuration. Official guidance says Nitro can detect Vercel and no output-directory setting is needed, but a Vercel preview must prove the server output and `src/server.ts` contract. Do not deploy a static-only build.
- `src/lib/lovable-error-reporting.ts` uses `window.__lovableEvents` and `window.__lovableReportRuntimeError`; these will not be Lovable services on Vercel. Replace with an approved monitoring choice or remove the Lovable-only forwarding while preserving local error handling.
- Public route `head()` canonical links currently point to `https://studyradar.lovable.app` in `index`, `features`, `how-it-works`, `ol-al`, `about`, `contact`, `privacy`, `help`, and `guidelines`. Update them only after the production domain is chosen. `privacy.tsx` also names Lovable Cloud and must be corrected to describe the actual independent providers.
- `supabase/functions/*` are not required for the current 1.0 runtime; do not deploy the disabled achievement-email or raw-IP functions. No `src/routes/api` routes were found.

## 6. Vercel and OAuth configuration

### Vercel project

The existing Vercel project was not accessible through a connector, so its actual root, domains, environment scopes, and current settings remain unknown. Verify them in Vercel before implementation.

- Root: repository root.
- Build command: `npm run build` per Lovable's external-hosting guide; `package.json` runs `vite build` and includes `nitro`.
- Node.js: 22, per the README and external-hosting guide.
- Output directory: none; let the TanStack/Nitro Vercel preset supply server and static output. Do not configure a static-only output.
- Install: the repository has `bun.lock` and no npm lockfile. Use Vercel's supported reproducible Bun install, or deliberately create a supported npm lockfile in the migration branch; do not silently change dependency resolution.
- Use a separate Vercel preview/branch for the independent backend. Do not change the Lovable production branch, Lovable environment, or published site during preparation.

### Environment variable names only

Set these for the independent target in the appropriate Vercel Production/Preview/Development scopes:

- `VITE_SUPABASE_URL` — browser/build-time target URL; public configuration.
- `VITE_SUPABASE_PUBLISHABLE_KEY` — browser/build-time publishable key; public configuration.
- `VITE_SUPABASE_PROJECT_ID` — documented external-hosting target project identifier; current source does not reference it directly, so confirm the build configuration's use.
- `SUPABASE_URL` — server-side target URL.
- `SUPABASE_PUBLISHABLE_KEY` — server-side user-authenticated client key.
- `SUPABASE_PROJECT_ID` — documented server-side target project identifier; confirm actual consumption.
- `SUPABASE_SERVICE_ROLE_KEY` — target's server-only administrative key for privileged server functions; never expose it through `VITE_` or browser code.

`SUPABASE_ACCESS_TOKEN` belongs to optional CI/CLI deployment, not Vercel runtime. `SUPABASE_ANON_KEY` is referenced only by the disabled IP Edge Function. `SUPABASE_DB_URL`, `SUPABASE_JWKS`, `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEYS`, and `LOVABLE_API_KEY` are not current Vercel application requirements from the inspected source; do not copy them blindly. Never use the Lovable Cloud service-role key as the target key.

### Auth and Google OAuth

- In the independent Supabase project, set Site URL to the Vercel production/custom domain.
- Add redirect entries for the production/custom origin and every Vercel preview origin used for sign-in, using `https://<domain>/**` patterns. Include the root and `/reset-password` destinations; the current code uses `window.location.origin` for signup/Google and `window.location.origin + "/reset-password"` for recovery.
- In Google Cloud, configure a Web application OAuth client and consent screen. Set its authorized redirect URI to the callback shown by the independent Supabase Google provider settings, normally `https://<new-project-ref>.supabase.co/auth/v1/callback`. Do not use the Lovable broker callback or the Vercel app URL as Google's provider callback.
- Enable Google in the independent Supabase provider settings with the new client ID/secret. Managed Lovable Google credentials and provider configuration are not exported.
- Test existing migrated Google identities before cutover. If a new Google client/provider changes identity identifiers, do not auto-merge by email; use an explicit account-linking/recovery procedure. Test email confirmation, password reset, sign-out, and protected server functions with synthetic accounts.

## 7. Staged cutover and rollback

1. **Prepare:** create the independent project and a separate Vercel preview. Recreate a reviewed schema baseline; do not touch the Lovable production project.
2. **Rehearse:** restore a full export into a separate staging Supabase project, transfer storage, configure native auth, and run the Vercel preview against staging. Verify schema diff, RLS, auth, storage, server functions, and mobile/desktop flows.
3. **Load the production target:** after rehearsal, export the current Cloud database and storage, restore into the independent production-target project, and compare the baseline counts and relationships. Keep the Lovable site live and unchanged during this verification.
4. **Final synchronization:** a snapshot taken while the source remains writable can become stale. Before final cutover, schedule an owner-approved short write freeze/read-only window, take the final export/delta according to the supported procedure, and verify the target again. Do not cut over with an unacknowledged write gap or run an unplanned dual-write.
5. **Switch traffic:** point the chosen production/custom domain to Vercel only after the independent site passes. Keep the Lovable URL and source database available for rollback during the initial observation window. Do not let users continue writing to both systems; redirect or otherwise retire the old write path after cutover with owner approval.
6. **Rollback:** if no new target writes occurred, switch DNS/traffic back to the untouched Lovable deployment. If the target accepted writes, do not blindly roll back: first preserve and reconcile those writes through an owner-approved export/merge, or keep the target live. Never delete or reset either database to make rollback easier.
7. **Post-cutover:** monitor auth, writes, storage, errors, and RLS; keep the export and storage archive until the owner accepts the migration. Only then consider retiring the old backend, and never remove Cloud merely to complete the move.

## Final checklist

- [ ] Owner confirms the independent Supabase project and Vercel project access.
- [ ] Full export and separate storage download are stored externally.
- [ ] Canonical schema is reconciled against live constraints, indexes, RLS, triggers, functions, grants, and realtime publication.
- [ ] No demo seed, exam-date overwrite, raw-IP migration, or disabled Edge Function is replayed unintentionally.
- [ ] Auth UUIDs, password hashes, identities, profiles, roles, and all public history match.
- [ ] Storage buckets are private, object keys resolve, and avatar signed URLs work.
- [ ] Native email/password and Google sign-in, reset, sign-out, and protected server functions pass on Vercel.
- [ ] `npm run build`/locked install, tests, TypeScript, and production runtime checks pass on Node 22/Vercel.
- [ ] Final write-gap plan, DNS plan, rollback owner, and observation window are documented.
- [ ] Lovable production remains untouched until explicit cutover approval.

## Risks and unknowns

- The separately named Supabase project is not connected here; its ownership and access cannot be verified.
- Live migration history is incomplete and Drizzle history is inconsistent; a raw replay is unsafe.
- Vercel project settings and domain ownership are not visible from this workspace.
- Auth provider settings, SMTP, Google credentials, and managed OAuth configuration are not exported; Google identity behavior with new credentials needs a live rehearsal.
- Full export/restore can conflict with managed destination schemas and roles; `pg_restore --list` and a staging restore are mandatory.
- Storage files and possibly object metadata/IDs require separate handling; database export alone is insufficient.
- A final source write freeze or equivalent supported synchronization is required to avoid losing writes during cutover.
- A Lovable-managed `*.lovable.app` hostname may not be portable to Vercel; use a verified Vercel/custom domain and do not assume the Lovable subdomain can be moved.

## Roadmap handoff

The new workstream for the project roadmap is: **Independent Supabase/Vercel migration — audit complete; implementation awaiting owner approval.** The roadmap file was not modified during this plan-only, read-only pass.
