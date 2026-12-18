# Study Radar 1.0 completion

**Scope:** finish 1.0 only. Study Radar 2.0 remains on hold.

Rules: preserve member records, additive migrations only, privacy by default, no outbound member sending, no AI credits, and no publishing without owner approval.

## Completed in the release branch

- [x] Remove the duplicate Profile link from desktop sidebar and mobile More navigation; account settings remain in the account menu.
- [x] Replace the blank Profile/Settings state with loading, error and retry feedback.
- [x] Port the refreshed public homepage, About, Features, How It Works and O/L–A/L pages.
- [x] Remove stale optional-product-analytics wording from sign-up and align Privacy/Terms copy with current behavior.
- [x] Replace the scaffold README with Study Radar 1.0 setup documentation and add a placeholder-only `.env.example`.
- [x] Remove the tracked root `.env` from the release branch and remove the stale npm lockfile; Bun's `bun.lock` is the release lockfile.
- [x] Add a CI guard against tracked environment files and switch CI to frozen Bun installs.
- [x] Add focused Resource Hub URL/subject validation tests.
- [x] Add Supabase migration source for atomic resource-suggestion review.
- [x] Integrate the latest main-branch site-settings restriction and public RPC projection; inactive maintenance/announcement drafts are hidden.
- [x] Preserve main-branch preview-auth storage hardening, database RPC types, and signup Terms checkbox placement.
- [x] Add Supabase migration source restricting client event writes to failed sign-in events; allow the client’s explicit `user_id: null` field while the RLS policy rejects any account attribution. Browser product activity writes remain disabled.
- [x] Add Supabase migration source forcing new achievement awards to local-only `skipped` status; historical statuses are preserved.
- [x] Add an idempotent authenticated-user achievement award RPC migration, restrict direct award-table access, and restore durable award notices even if a transient award-sync call fails.
- [x] Add regression tests for the six study-hour, streak and first-session milestone definitions.
- [x] Add Supabase and Drizzle migration source protecting `email`, `is_demo`, and suspension metadata from member self-service edits.
- [x] Merge the latest main-branch Drizzle migration history and site-settings access regression test into the release branch.
- [x] Confirm source already contains grouped admin navigation, mobile admin drawer, date-range metrics, separate study/wasted-time reporting, student detail, audit views, and browser-local O/L/A/L admin previews.

## Still required before 1.0 can be called release-ready

- [x] Resolve dependency audit findings. Updated Zod to 4.6.7 and added compatible overrides for esbuild 0.25.12 and minimatch 11.0.12. The regenerated Bun lockfile is committed; CI previously reported no high/critical findings, and the final run now enforces the complete audit.
- [ ] Pass lint, unit tests, TypeScript, production build and full dependency audit on the final commit after the profile-metadata and auth-event policy corrections.
- [ ] Run desktop/mobile browser checks against the release build; CI build success is not a substitute for real-device layout and interaction checks.
- [ ] Add and run the Phase 0 Playwright flows from issue #1 with isolated throwaway student accounts; no test credentials/accounts are available in this workspace.
- [ ] Verify live registration, email/Google sign-in, onboarding, saved resources, contact/feedback and invite attribution with owner-authorized test accounts.
- [ ] Verify backup/restore dry-run and the hidden-route/admin permission gates against the live database.
- [ ] Review and apply the new Supabase migrations through the owner's approved process, after a backup. **No production migration has been applied by this branch.**
- [ ] Verify the live API-role grants and RLS policies after migration.
- [ ] Review historical `device_events` retention. The last recorded audit found 246 rows, including 243 with IP/location fields and 194 with account IDs/emails. No historical records have been deleted.
- [ ] Rotate any credentials that were present in the previously tracked `.env`. Removing the file from the current branch does not erase historical Git blobs; history has not been rewritten.
- [ ] Keep the security-IP Edge Function disabled in 1.0. Its target table was absent in the last live audit; do not enable or deploy it without a separate privacy/security review. If an older function is deployed, verify and remove it through the owner's Supabase project.
- [ ] Final owner review and release approval. Do not publish from this branch.

## Release boundary

No Study Radar 2.0 features are included. The working changes are isolated in the GitHub release branch and are not merged to `main`; the connected Lovable project is therefore not being used for implementation or final polish yet.


## Current Lovable preview repair pass

- [ ] Verify automatic award sync, recovery and preview isolation regression tests.
- [ ] Verify the single profile reminder, account Settings navigation and public/authenticated layouts in the running preview.
- [ ] Apply the reviewed award-function correction only with owner approval. Owner selected source-only; live saving remains blocked by the ambiguous conflict target.
- [ ] Run final tests, lint and build checks; record remaining limitations.


## Verified release snapshot — 2026-12-18

This section supersedes the earlier release-boundary and Lovable-preview notes above where they conflict. The repository default branch and connected Lovable project were rechecked on 2026-12-18.

### Confirmed source and sync state
- [x] GitHub `main` is at `e2db99bef7fb24aada049a2123137af2a84b8341` (2026-12-14, “Fixed preview errors & awards”).
- [x] Connected Lovable project `Study Radar` reports the same latest commit SHA. Its project status is `ready`; the preview URL is available.
- [x] The project is already published. No publish action, deployment, merge, production database write, member notification, or Lovable AI edit was performed during this audit.
- [x] The release branch `release/study-radar-1-0-completion` is **0 commits ahead and 3 commits behind** `main`. Do not merge it as a release source; reconcile from current `main` if a future release PR is needed.
- [x] Latest recorded GitHub Actions run for the current `main` commit: run `49220329063`, conclusion `success`. The job confirms frozen Bun install, tracked-env guard, lint, unit tests, TypeScript, production build, and enforced `bun audit` all completed successfully.

### Still not verified / owner action required
- [ ] Phase 0 Playwright E2E suite is not present in the declared package scripts/dependencies; the current CI runs Bun unit tests only. Add isolated-account browser coverage before claiming the Phase 0 acceptance criteria complete.
- [ ] Live email/Google authentication, registration, onboarding, invite attribution, saved resources, contact/feedback, student-to-student isolation, backup/restore dry-run, and admin-route gates need owner-authorized test accounts and an approved preview/live test window.
- [ ] Review and apply pending Supabase migrations only through the owner-approved backup-and-migration process. In particular, the profile metadata and restricted event-write migrations and the reviewed achievement-award SQL remain source-only until applied and verified against the live schema. No production migration was applied in this run.
- [ ] Verify live API-role grants and RLS after migration.
- [ ] Review historical `device_events` retention and exposure. Prior audit notes recorded 246 rows, including IP/location fields and account identifiers. No historical data was accessed or deleted in this run.
- [ ] Rotate credentials that may have existed in historical tracked `.env` blobs. Removing the file from the current tree does not revoke secrets or erase Git history.
- [ ] Confirm any previously deployed security-IP Edge Function is absent/disabled. It remains outside 1.0 scope; do not enable it or collect precise visitor location.
- [ ] Complete human desktop/mobile browser review and final owner release approval.

### Decision
The current `main` source is CI-green and synced to the ready Lovable project. **Do not describe 1.0 as fully release-ready yet**: production migrations, live auth/data isolation checks, Playwright E2E coverage, credential rotation, privacy/retention review, and human browser review remain unverified. No Study Radar 2.0 scope was started.


### Follow-up CI audit — 2026-12-18 10:22 +05:30
- [x] Rechecked the newest workflow run for the documentation PR: run [50192849337](https://github.com/0710852673/studyradar/actions/runs/50192849337). Lint, unit tests, TypeScript, and production build passed.
- [ ] Dependency audit failed on the PR head: Bun reports **3 vulnerabilities (1 critical, 2 moderate)**. The log identifies the critical advisory [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7), affecting Vite versions `>=8.2.0 <8.2.5`; the committed lock currently resolves Vite `8.2.4`.
- [ ] Upgrade Vite to a patched release (at least 8.2.5, subject to current advisory verification), regenerate `bun.lock` with Bun, then rerun the full workflow. Do not hand-edit package integrity/hash fields in the lockfile.
- [x] Confirmed this failed run is on the documentation PR head; the previously green `main` commit remains `e2db99b`. Do not conflate the two results.
- [ ] Browser E2E and live production checks remain unverified. No production database or deployment actions were taken.
