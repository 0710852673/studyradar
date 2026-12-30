# Study Radar: independent Supabase + Vercel migration plan

## Audit result and boundaries

Read-only audit only: no code, environment, database, auth, secret, deployment, DNS, or published-Lovable changes. No secret values or individual student records were read.

- The connected backend is **Lovable-managed** and healthy (`Managed by Lovable: true`). The project reference named in the request is not this workspace's reported reference; no independent Supabase connector is available, so that project's ownership/access is unverified. Confirm it in the owner's Supabase account.
- Current revision `b7b59dc`; clean tree; `main`/`origin/main` match. `bun.lock` exists; no `vercel.json` or Vercel settings are in source.
- Official export: **More → Database → Manage → Settings → Export project data**. The `.backup` includes schema/data, auth users and password hashes; it excludes storage files, provider settings, secrets, API keys and Edge Function code. Restore with PostgreSQL 16+ `pg_restore`; inspect with `pg_restore --list`, never use `--clean` blindly. Keep the current Lovable URL/database live and untouched during preparation.

## Complete inventory

### Schemas

`public` is app-owned. `auth`, `storage`, `realtime`, `vault`, `graphql`, `graphql_public`, `extensions`, `pgbouncer`, `pg_toast`, `supabase_migrations` are provider-managed; do not hand-recreate them. `drizzle` is migration history only (`drizzle/schema.ts` blank; no runtime script).

### Public tables/columns

```text
achievement_awards(id,user_id,achievement_id,title,description,awarded_at,email_status,email_sent_at)
admin_audit_events(id,actor_id,action,entity_type,entity_id,detail,created_at)
chapters(id,user_id,subject,title,status,position,created_at)
contact_messages(id,user_id,topic,name,email,message,status,created_at)
device_events(id,user_id,email,kind,ip,country,region,city,user_agent,platform,screen,timezone,language,path,referrer,created_at)
feedback(id,user_id,kind,message,page,status,created_at)
marks(id,user_id,subject,exam_name,marks,total,date,created_at)
profiles(id,name,track,exam_year,exam_date,stream,subjects,daily_target_hours,onboarded,created_at,updated_at,avatar_url,email,terms_accepted_at,is_demo,city,district,mobile,school,grade,guardian_name,guardian_phone,bio,suspended,suspended_reason,suspended_at,last_seen_at)
referral_codes(user_id,code,created_at)
referral_signups(id,referrer_id,referred_user_id,created_at)
resource_suggestions(id,user_id,name,url,normalized_url,description,category,subjects,exams,reason,status,admin_response,reviewed_by,reviewed_at,created_at,updated_at)
resources(id,name,url,normalized_url,description,category,subjects,exams,publisher,status,featured,created_by,created_at,updated_at)
saved_items(id,user_id,item_key,title,kind,note,href,created_at)
security_events(id,user_id,email,kind,severity,detail,user_agent,path,created_at)
site_settings(id,maintenance_mode,maintenance_message,signups_enabled,google_login_enabled,announcement,announcement_active,max_writes_per_minute,updated_at)
study_sessions(id,user_id,date,subject,minutes,note,created_at)
user_roles(id,user_id,role) -- enum app_role: admin,student
wasted_time(id,user_id,date,minutes,reason,created_at)
```

### Constraints/indexes/RLS

UUID PKs; `auth.users` FKs on profiles, roles, sessions, marks, chapters, wasted time, awards, device events, referral codes and both referral-signup user columns. Unique/check rules include award `(user_id,achievement_id)`, referral code/referred user, resource normalized URL, saved `(user_id,item_key)`, partial open-suggestion link, resource/feedback/status/exam checks, contact/feedback lengths, achievement email state, referral self-reference, and study/marks integrity guards. Indexes cover those keys plus user/date, user/created-at, resource directory/suggestions, activity/security created-at and award dates. Export exact `pg_constraint`/`pg_indexes` definitions for the baseline; names alone are insufficient.

RLS policy counts: awards 1, audit 1, chapters 5, contact 4, device 2, feedback 4, marks 5, profiles 5, referral_codes 0, referral_signups 1, suggestions 3, resources 4, saved 3, security 2, settings 3, sessions 5, roles 3, wasted 4. Device events: admin read/delete, no client insert. Security events: admin read plus limited failed-sign-in insert. Settings: admin read plus narrow public RPCs. Referral codes: RLS enabled, no policy. Legacy IP/location fields remain restricted; do not re-enable raw-IP collection.

### Triggers/functions/realtime

Public triggers: `achievement_awards_local_only`, contact/feedback audit, profile moderation/updated-at, suggestion prepare/audit, resource prepare/audit/delete-audit, settings audit/updated-at. Auth triggers: `on_auth_user_created`, `on_auth_user_referred`.

Functions/RPCs: `award_my_eligible_achievements`, `capture_referral_signup`, `get_my_referral_code`, `get_public_auth_settings`, `get_public_site_settings`, `handle_new_user`, `has_role`, `keep_achievement_awards_local`, `normalize_resource_url`, `prepare_resource`, `prepare_resource_suggestion`, `protect_profile_moderation`, `record_admin_audit`, `record_my_referral`, `review_resource_suggestion`, `set_updated_at`. Most are `SECURITY DEFINER`; several are anonymously executable, including the award RPC (which rejects null `auth.uid()`). The live award function still has ambiguous `ON CONFLICT (user_id,achievement_id)`; `docs/pending-achievement-function-fix.sql` is unapplied and uses the named constraint plus `email_status='skipped'`. `supabase_realtime` publishes `achievement_awards`; no client `channel()` use was found.

### Storage/auth/jobs/secrets

- `avatars`: private, one object; `profiles.avatar_url` stores `<user-id>/avatar-...` and uses signed URLs. `database_export_24_12_26`: private, one object; treat as an archive. Four storage policies cover own avatar upload/update/delete and owner/admin read. Preserve bucket names/object keys; ordinary re-uploads may change object IDs/metadata.
- Auth: 14 users, 16 identities (6 email, 10 Google), 14 profiles, 15 role rows. Google uses the Lovable broker. The OAuth-server report concerns MCP (disabled), not Google. SMTP, email-confirmation and provider credentials are not fully visible read-only.
- `notify-achievement` returns 410. `log-security-ip` is disabled, raw-IP based, `verify_jwt=false`; `security_ip_events` is absent and no cron job was verified. Do not deploy either or run `.github/workflows/deploy-security-ip.yml`.
- Extensions: `pgcrypto`, `uuid-ossp`, `pg_stat_statements`, `supabase_vault`, `plpgsql`; no `pg_cron`/`cron.job`. Only managed `LOVABLE_API_KEY` was listed in workspace secrets; no mail-provider secret was found. Never export/request the Cloud service-role key.
- Verification counts: sessions 215; wasted 12; awards 5; device 246; security 17; audit 10; referral codes 7; resources 4; contact 1; settings 1; chapters/marks/feedback/referral_signups/suggestions/saved 0. Two private storage objects total.

## Schema recreation order

Do not replay every file: `supabase_migrations` records only the first eight timestamped migrations; Drizzle has 9 live history entries versus 11 journal entries. Consolidate a reviewed baseline from the live catalog and these files, separating schema from data:

```text
20260807091406_1e187e65-76ca-4047-bf2a-e74127140f7a.sql  core enum/tables/functions/RLS
20260807091440_42ca945f-68ba-4569-a16a-b1b01632aadb.sql  function grants
20260808052447_4867c2bb-001a-4c21-84bb-3510315ff43c.sql  avatar/profile/storage
20260808052519_7e9ca9cb-992a-413f-8091-b102e3ad412b.sql  profile-function grants
20260810142921_e48b2af9-4300-4e6c-a18a-4fa680ab1eb6.sql  security events (replace open insert)
20260811095634_ae23fb54-e37d-41a6-82f9-7568634e7d03.sql  activity/settings (remove obsolete public writes)
20261003151735_95db39ae-9ca4-485b-ab6d-188ee1fd96cc.sql  wasted time
20261108120000_achievement_tracking_and_email.sql  achievements/referrals (exclude seed/backfill)
20261111110000_studyradar_1_0_integrity_guards.sql  review guards/auth triggers
20261111130000_lock_down_api_role_privileges.sql  correct unsafe security-event grants first
20261120150000_public_auth_settings_rpc.sql  public auth RPC
20261120170000_restrict_site_settings_reads.sql + 20261211094000_harden_public_site_settings_projection.sql  final settings access
20261211090000_restrict_client_event_writes.sql  reconcile live/source grant mismatch
20261211091000_disable_achievement_email_delivery.sql  keep achievement email disabled
20261211092000_add_atomic_resource_review.sql  atomic review
20261211093000_protect_profile_moderation.sql  moderation protection
20261211100000_reliable_achievement_awards.sql  use only with pending named-constraint correction
```

Exclude `20260808052746_407a148b-093e-4882-8b68-3662d81c3c88.sql` (demo seed), `20261110100000_security_ip_logging.sql` (raw IP), and `20261110120000_update_ol_al_exam_start_dates.sql`/`20261110123000_update_2028_exam_start_dates.sql` (data changes) unless separately approved. Do not replay `drizzle/migrations/*` alongside this sequence or copy `supabase/config.toml` unchanged.

## Data/auth/storage transfer

1. Create independent staging/production targets; confirm ownership, PostgreSQL compatibility, region and extensions.
2. Export and externally preserve the Cloud archive. Do not recreate users through `auth.admin.createUser` or browser inserts when preserving IDs/password hashes.
3. Restore required `auth.users`/`auth.identities` and public data without overwriting managed destination schemas. Preserve UUIDs, password hashes, metadata, confirmation state and provider links. Do not migrate sessions/refresh tokens; users sign in again. Reconfigure SMTP/email confirmation and Google separately.
4. Load profiles/roles/referral codes, then dependent sessions, marks, chapters, wasted time, awards, device/security events, contact/feedback, saved items, suggestions/resources, referral signups, audit events and settings according to the actual FK graph. Preserve IDs, timestamps, history and avatar paths.
5. Control triggers during import so history does not create new referrals, awards, audit events or emails; re-enable and test them. Never disable RLS permanently.
6. Download storage separately; recreate private buckets/policies and upload with the same bucket names/object keys. Verify signed avatar URLs. Storage files are not in the export; object IDs/metadata may not be preserved by ordinary uploads.
7. Preserve legacy sensitive activity fields under restricted access; any exclusion needs an explicit owner/privacy decision. Compare counts, UUID relationships, identities, profiles, roles, resource links and storage keys; regenerate `src/integrations/supabase/types.ts` after the schema is stable.

## Lovable dependencies, Vercel and OAuth

- `src/routes/auth.tsx` uses `lovable.auth.signInWithOAuth`; replace with native `supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin}})` in the migration branch. Remove `src/integrations/lovable`/`@lovable.dev/cloud-auth-js` only after native sign-in passes.
- `src/integrations/supabase/client.ts` uses Lovable `brokeredPreviewStorage()`; replace with app-owned native session storage. Test `auth-attacher.ts`, `auth-middleware.ts`/`getClaims()`, `client.server.ts` and `restore.functions.ts`. The target service-role key is server-only.
- `@lovable.dev/vite-tanstack-config` supplies Nitro. Official settings: Vercel `npm run build`, Node 22, no output-directory setting; deploy server output, not static-only. `nitro` is present. Prove this in a Vercel preview; do not change the Lovable build during preparation.
- `src/lib/lovable-error-reporting.ts` uses Lovable-only browser hooks; replace with approved monitoring or remove only that forwarding. Public canonical links and `privacy.tsx` currently name the Lovable domain/Cloud; update after the production domain/provider is chosen. No `src/routes/api` routes were found.
- Vercel root: repository root. Existing Vercel settings are not visible here; use a separate migration branch/preview. With only `bun.lock`, use Vercel's supported reproducible Bun install or deliberately create an npm lockfile in that branch.

Environment names for the independent target: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`; `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PROJECT_ID`; and server-only `SUPABASE_SERVICE_ROLE_KEY`. The two `PROJECT_ID` names are documented external-hosting settings but are not directly referenced by current source; confirm consumption. `SUPABASE_ACCESS_TOKEN` is optional CI/CLI only; `SUPABASE_ANON_KEY` is only for the disabled IP function. `SUPABASE_DB_URL`, `SUPABASE_JWKS`, `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEYS`, `LOVABLE_API_KEY` are not current Vercel app requirements from source.

Set target Site URL to the Vercel production/custom domain. Add `https://<production-domain>/**` and every used Vercel preview origin to Redirect URLs; current code uses root for signup/Google and `/reset-password` for recovery. In Google Cloud, configure a Web OAuth client with the callback shown by the target Supabase Google provider (normally `https://<new-project-ref>.supabase.co/auth/v1/callback`), then enable Google with the new credentials. Managed Lovable Google credentials do not transfer. Test migrated Google identities; never auto-merge by email if provider IDs change.

## Cutover, rollback and gates

1. Prepare independent staging/Vercel preview; leave Lovable production untouched.
2. Rehearse full export/restore, storage transfer, native auth, RLS, server functions and responsive flows in staging.
3. Restore the production target and compare baseline counts/relationships while Lovable remains live.
4. A snapshot taken while source writes continue can become stale. Before cutover, use an owner-approved short write freeze/read-only window and final supported export/delta; never cut over with a write gap or unplanned dual-write.
5. Switch the chosen production/custom domain to Vercel only after verification. Keep the source available for rollback, but prevent writes to both systems after cutover.
6. Roll back by traffic reversal only if the target accepted no new writes. If it did, preserve/reconcile those writes first; never reset either database.

Final gates: owner confirms both projects; external export/storage archive exists; schema/RLS/grants/triggers match; no demo seed/date overwrite/raw-IP migration/disabled function is replayed; auth UUIDs/password hashes/identities/profiles/roles/history match; storage signed URLs work; native auth and Vercel build/runtime pass; final synchronization and rollback owners are documented.

Risks/unknowns: unverified target ownership; incomplete migration history; inaccessible Vercel settings; non-exported SMTP/Google/provider configuration; managed-schema restore conflicts; storage object metadata/ID portability; final write synchronization; and whether a Lovable-managed `*.lovable.app` hostname can be moved. Use a verified Vercel/custom domain and do not assume that hostname is portable.

Roadmap handoff: add **Independent Supabase/Vercel migration — audit complete; implementation awaiting owner approval** when implementation is approved. `roadmap.md` was not modified in this plan-only pass.
