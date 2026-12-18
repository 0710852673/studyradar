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

- [x] Verify automatic award sync, recovery and preview isolation regression tests (69 tests passed on 2026-12-18; live award RPC remains unverified).
- [x] Verify account Settings navigation and public/authenticated layouts at 390/768/1280 using isolated intercepted fixtures; O/L and A/L previews have no profile reminders.
- [ ] Apply the reviewed award-function correction only with owner approval. Owner selected source-only; live saving remains blocked by the ambiguous conflict target.
- [x] Run final tests, lint and build checks; record remaining limitations in docs/readiness-preview-2026-12-18.md. Standard lint remains failing on existing formatting/explicit-any issues.
