# Study Radar 1.0: privacy-safe restoration plan

## Audit scope and baseline

- Source baseline: `d335dde` (`Completed browser checks pass`), clean working tree; `main` and `origin/main` point at that revision.
- Read-only inspection covered the current routes/components, Supabase migrations and functions, live Cloud schema/policies/grants/functions/triggers, function logs, configured secrets, and email-domain configuration.
- No code, migrations, production rows, settings, credentials, deployments, emails, or notification sends were changed. No individual IP address, location, or student record was read or displayed.

## End-to-end findings

### 1. Visitor Intelligence — present in navigation, intentionally not connected

- `/admin` has a `visitors` section and `VisitorPanel` in `src/components/studyos/AdminPanels.tsx`.
- The panel is a truthful unavailable state: anonymous unique visitors, referral-source attribution, and the registration funnel are marked unavailable/not instrumented.
- `device_events` is not an anonymous visitor identity source. It has no supported anonymous visitor ID or acquisition funnel, and current browser activity writes are disabled.
- The Privacy Policy describes aggregate hosting-provider traffic reports, but no provider analytics adapter or server data source is connected to this admin panel.

**Classification:** UI entry point complete; real visitor data source missing. Do not infer visitors from registered-account activity.

### 2. IP recognition and security events — disabled; existing security-event path is limited

- `src/lib/studyos/security.ts` sets `IP_SECURITY_LOGGING_ENABLED = false`; `logSecurityIpEvent()` therefore returns without invoking anything.
- `supabase/functions/log-security-ip/index.ts` is a raw-IP design. It reads `x-forwarded-for`/`x-real-ip`, writes `security_ip_events`, and deletes rows older than 30 days. `supabase/config.toml` sets `verify_jwt = false` for that function.
- The source migration `supabase/migrations/20261110100000_security_ip_logging.sql` creates a raw `inet` table and attempts a 30-day `pg_cron` purge. Live `to_regclass('public.security_ip_events')` is null: the table is absent. The live `cron.job` relation is also unavailable, so no retention schedule was verified.
- No logs were found for `log-security-ip` or `notify-achievement`; that does not by itself prove whether an old function is deployed.
- `security_events` has 17 rows, all failed-sign-in/warning events; no account-linked rows were returned by the aggregate query. The live INSERT policy is limited to failed email/Google sign-in events, but permits client-supplied email/detail/user-agent and `user_id` null or the caller. The repository migration `20261211090000_restrict_client_event_writes.sql` is not identical to that live policy and still grants a `user_id` column insert.
- `logSecurityEvent()` is used by the auth failure paths. `logSecurityIpEvent()` is also called on signup success/failure and sign-in success, but is currently a no-op.
- Admin activity/security views select coarse fields only; no IP or precise location is shown.

**Classification:** raw-IP collection is disabled and its target table is missing. Existing security events are not a safe server-owned audit model for restoration without further hardening. Raw-IP restoration is excluded.

### 3. Activity records — legacy rows exist; new collection is deliberately disabled

- `src/lib/studyos/telemetry.ts` makes `recordActivity()` and `recordVisitOnce()` no-ops. The root calls `recordVisitOnce()` on navigation; the store calls `recordActivity('login')` on sign-in.
- Live `device_events` contains 246 rows: 145 `visit` and 101 `login`; 194 are account-linked; 243 contain an IP and 243 contain a country value. The latest row is 2026-11-07. These are historical aggregates only; no row values were inspected.
- Live `anon` and `authenticated` have no `device_events` INSERT privilege. The policies provide admin read/delete, not a student-owned activity read/write flow.
- `src/lib/studyos/privacy-preferences.ts` contains a device-local `analyticsAllowed()` preference, but no production caller uses it to authorize an event write and no settings control was found. It is not proof of consent.
- `loadSnapshot()` deliberately selects only `id,user_id,kind,path,platform,created_at`; IP, location, email, screen, timezone, and raw user-agent are not loaded into the broad admin view.

**Classification:** historical data preserved; new activity collection is disabled and the existing consent preference is disconnected. Do not re-enable the old `WITH CHECK (true)` writer.

### 4. Achievements — UI and recovery logic exist; live award saving is still broken

- Six milestones are defined in `src/lib/studyos/achievements.ts`: first session, 10/100/500 hours, and 7/30-day streaks. Wasted-time rows do not contribute.
- `Notifications.tsx` calls `award_my_eligible_achievements`, then reads durable award history, deduplicates local notices, and retries failed syncs. Preview mode is blocked from real award calls by `canSyncAchievements()`.
- The live function still uses `ON CONFLICT (user_id, achievement_id)` while its `RETURNS TABLE` includes `achievement_id`. This is the previously reproduced PL/pgSQL ambiguity. `docs/pending-achievement-function-fix.sql` uses the named unique constraint instead, explicitly sets `email_status = 'skipped'`, and remains unapplied; it is not a migration in `supabase/migrations/`.
- Live `achievement_awards` has five awards across three accounts, all `skipped`; the latest award is 2026-11-09. The table is in the `supabase_realtime` publication. Students/admins can read according to RLS; direct client INSERT/UPDATE is not granted.
- `achievements.tsx` treats `progress >= goal` as `done` even when durable award saving failed. The UI can therefore show a milestone as complete without a saved award.
- The admin achievement watcher filters `email_status != 'skipped'`; the current trigger makes every new award `skipped`, so that watcher cannot be a reliable new-award notification channel.
- `anon` and `authenticated` both currently have EXECUTE on `award_my_eligible_achievements`; the function rejects a null `auth.uid()`, but the linter still flags the public security-definer grant.

**Classification:** source recovery work is partially complete; live award persistence is not fixed or verified. Achievement email remains intentionally disabled.

### 5. In-app notifications — local browser cache, not durable cross-device notifications

- `src/lib/studyos/notifications.ts` stores up to 40 notices in `localStorage` under `sr_notices_<userId>` and deduplicates by notice ID.
- `NotificationBell` provides achievement/security notices, read-on-close, clear, retry status, and admin polling every 120 seconds.
- No `notifications`, notification-preferences, or email-preferences table was found. `profiles` has no notification preference columns.
- There is no server-owned notification record, cross-device read state, delivery preference, or unsubscribe mechanism. Clearing browser storage removes the local notice list, not the achievement award.

**Classification:** useful local encouragement exists, but reliable durable/idempotent in-app notifications require a server-backed model.

### 6. Email notifications — disabled and not configured for achievement delivery

- `supabase/functions/notify-achievement/index.ts` returns HTTP 410 and explicitly disables achievement email delivery.
- `achievement_awards` has `email_status` and `email_sent_at`; the live `keep_achievement_awards_local()` trigger forces new awards to `skipped` and clears `email_sent_at`.
- No email domain is configured for the workspace. The secret listing showed only the managed `LOVABLE_API_KEY`; no achievement-mail provider credential was found. No secret values were read.
- Password reset uses the authentication provider's separate email flow; live delivery was not tested and is not evidence of an achievement-mail pipeline.

**Classification:** no active achievement email sender, sender domain, preference, unsubscribe, or rate-limit flow.

## Blockers and decisions needed before implementation

1. Owner approval is required for any production migration/function change and for enabling outbound email. The pending achievement correction must remain unapplied until that approval and a backup/test window.
2. Choose a transactional email provider and verified sender domain, then store its credential in Project Settings → Secrets. No provider secret or sender domain is currently available.
3. Choose a documented aggregate analytics source for Visitor Intelligence. The current project has no supported in-app visitor-data adapter; unavailable metrics must not be replaced with fabricated values.
4. Confirm purpose, retention, and age-appropriate/privacy review for optional activity and any security network metadata. Existing historical `device_events` must be preserved; no legacy consent may be treated as new opt-in.
5. Raw IP history, exact geolocation, fingerprinting, covert tracking, and individual visitor surveillance are excluded. If abuse prevention genuinely needs network correlation, use a separately reviewed server-only keyed hash or coarse network metadata with short retention and admin-only access; do not deploy the existing raw-IP function.
6. Live auth, cross-account RLS, member persistence, and email delivery require owner-authorized synthetic test accounts and a safe test window. No such live verification was performed here.

## Phased implementation

### Phase 0 — safety and design gate (no user-facing tracking or sending)

- Preserve a backup and document a staging/test window. Keep all existing rows and historical statuses.
- Review the live/source policy differences and function EXECUTE grants. Prepare additive SQL source only for the named-constraint achievement correction, `REVOKE EXECUTE ... FROM PUBLIC, anon` where not intentionally public, and least-privilege notification/activity policies. Do not apply it in this audit.
- Decide the preference and retention model. Recommended defaults: activity analytics OFF, achievement email OFF, in-app achievement notices ON, no retroactive email sends.
- Keep `log-security-ip` and `security_ip_events` disabled. Any keyed-hash security design is a separate approval item, not a prerequisite for restoring achievements.

### Phase 1 — reliable achievements and durable in-app notifications

- Add an owner-reviewed additive migration for the corrected `award_my_eligible_achievements()` using `ON CONFLICT ON CONSTRAINT achievement_awards_user_id_achievement_id_key DO NOTHING`, `auth.uid()` attribution, and explicit `email_status = 'skipped'` by default.
- Add a server-owned `notifications` table with `user_id`, `kind`, `source_id`, `title`, `body`, `created_at`, and `read_at`; enforce a unique `(user_id, kind, source_id)` key. New award creation and notification creation must be idempotent and use trusted server/RPC paths, not client-supplied account IDs.
- Add a per-user `user_preferences` table for notification/activity choices, with `achievement_email_enabled` and `activity_analytics_enabled` defaulting to false. Do not infer consent from old local storage.
- Make `NotificationBell` read durable notices and update `read_at` through an own-row RLS path. Keep local storage only as an optional cache, never as the source of truth. Separate “milestone reached” from “award saved/sync failed” in `achievements.tsx`.
- Update the admin achievement view to use durable award/notification records rather than filtering out every new `skipped` award.

**Tests:** all six milestones; repeated RPC calls; concurrent calls; no wasted-time contribution; no cross-account award/notification access; preview isolation; retry after a failed RPC; read-state persistence; duplicate notices; and the distinction between local progress and saved awards.

### Phase 2 — optional, user-owned activity records

- Add a separate coarse `account_activity_events` model rather than reusing legacy sensitive `device_events`: authenticated `user_id`, allow-listed event kind, page category, coarse platform class, and timestamp only. No IP, exact location, email, raw user-agent, screen, timezone, referrer, or fingerprint.
- Require the server to derive `auth.uid()` and check `activity_analytics_enabled = true`; anonymous inserts are denied. Students can read their own rows; admins can read only the necessary operational fields; no client update/delete.
- Connect the existing navigation/sign-in call sites to the consent-checked writer. Add a real Settings control and withdrawal behavior; withdrawal stops new writes without blocking study features.
- Keep historical `device_events` untouched and document its separate retention review. Do not use it to reconstruct visitor identities.

**Tests:** default-off behavior, explicit opt-in/opt-out, own-user visibility, anonymous/other-user denial, field allow-listing, no sensitive columns, and independent study/wasted-time logging.

### Phase 3 — truthful aggregate Visitor Intelligence

- Connect only a documented provider-side aggregate source through a server-side read path. Display provider, date range, and metric definitions in `VisitorPanel`; do not create anonymous IDs or individual visitor profiles.
- Keep the current unavailable state if the provider cannot supply aggregate visitor/source/funnel data. Never derive those metrics from `device_events` or account activity.
- Update Privacy/Terms to describe the actual provider, purpose, and retention before enabling collection.

**Tests:** empty/error/loading states, date-range correctness, aggregate-only responses, no IP/location fields, and no visitor-to-student identity join.

### Phase 4 — opt-in transactional achievement email

- After a verified sender domain/provider and explicit owner approval, add a TanStack server-side sender/queue path. Keep the disabled `notify-achievement` Edge Function undeployed; do not send from the browser.
- Use existing `email_status`/`email_sent_at` plus minimal attempt metadata (`email_attempt_count`, `email_last_attempt_at`) if needed for atomic claiming and rate limiting. Only new awards earned after opt-in become eligible; historical `skipped` awards are not emailed automatically.
- Send only transactional achievement notices with a generic title and no hours, streak history, notes, school, guardian, or other sensitive study details. Enforce per-user and global rate limits, idempotent provider attempts, suppression handling, and a working Settings preference plus one-click unsubscribe.
- Record delivery state without exposing provider credentials or student email addresses in broad admin views. Stop sending immediately when the preference is withdrawn.

**Tests:** default-off, opt-in, unsubscribe, withdrawal before a queued send, duplicate worker runs, provider failure/retry, rate limits, no sensitive body content, no retroactive sends, and no email in preview mode.

### Phase 5 — verification, rollback, and release gates

- Run focused unit tests, the full `bun test tests`, TypeScript, production build, CI-equivalent lint, and isolated Playwright checks at 390/768/1280px. Use synthetic `example.invalid` accounts and intercept all external writes in preview tests.
- Use staging for SQL execution, RLS cross-account tests, function retries, notification persistence, and a single owner-authorized transactional email. No production publishing is implied by this plan.
- Rollback by disabling the relevant reader/writer/sender feature and preserving all new and historical rows. Never roll back by deleting student data. For email, stop the sender and leave delivery history intact; for activity, stop new writes and leave existing records untouched.
- Release only after owner approval, post-migration grants/RLS verification, privacy-copy review, and confirmation that no raw-IP function or outbound sender is active unintentionally.

## Exact proposed source areas (implementation has not started)

- Achievement/notification: `docs/pending-achievement-function-fix.sql` (reviewed into a new additive migration), `src/lib/studyos/achievement-sync.ts`, `src/lib/studyos/achievements.ts`, `src/lib/studyos/notifications.ts`, `src/components/studyos/Notifications.tsx`, `src/routes/achievements.tsx`, `src/components/studyos/AdminPanels.tsx`, and focused tests.
- Preferences/activity: `src/lib/studyos/privacy-preferences.ts`, `src/lib/studyos/telemetry.ts`, `src/lib/studyos/store.tsx`, `src/routes/__root.tsx`, `src/routes/settings.tsx`, `src/lib/studyos/admin-data.ts`, `src/routes/admin.tsx`, new additive notification/activity migration source, and privacy/RLS tests.
- Visitor/email: `src/components/studyos/AdminPanels.tsx`, a documented server-side provider integration, `src/routes/privacy.tsx`, `src/routes/terms.tsx`, and a TanStack server function/route for transactional delivery. Keep `supabase/functions/notify-achievement` and `supabase/functions/log-security-ip` disabled unless separately approved and redesigned.

## Audit result

The safest restoration order is achievements and durable in-app notices first, then consented coarse activity, then aggregate visitor reporting, and finally opt-in transactional email. Raw-IP recognition and individual visitor surveillance are not restored. The current live award-function correction, email configuration, aggregate visitor source, and production verification remain blockers.
