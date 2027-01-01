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


## Latest verified status — 2026-12-18

This section supersedes the earlier statements above that said the current Lovable preview repair was incomplete or that the working implementation was not on `main`.

### Preview defects repaired and verified
- [x] Saved resource titles with valid HTTP(S) URLs now open their stored destination safely in a new tab.
- [x] Admin O/L and A/L sample previews no longer query or mutate the real account's saved library or resource suggestions. Preview save/suggestion controls are disabled and explain why.
- [x] Account Settings navigation, public/authenticated routes, member/admin route gating, admin navigation/drawer, O/L and A/L preview launch/exit, preview study/wasted-time persistence across refresh, and saved-resource links were browser-tested at 390px, 768px and 1280px using synthetic accounts and intercepted Cloud requests.
- [x] No browser console/page errors or horizontal overflow were observed in the tested routes.
- [x] 69 unit tests passed; production build passed; CI-configured lint passed. Standard lint still reports existing formatting/explicit-any findings and is not clean. See `docs/readiness-preview-2026-12-18.md` for exact routes, scope and limitations.
- [x] Lovable preview project reports `ready` and is synchronized to commit `5a5337a4decf68f49141841bfaa324c50e2d3392`. No publish/deploy action was performed in this repair pass.

### Dependency security remediation
- [x] The latest main-branch CI run `50229107687` confirmed lint, unit tests, TypeScript and production build pass, but dependency audit failed on Vite 8.2.4 and two node-semver resolutions.
- [x] Created PR [#15](https://github.com/0710852673/studyradar/pull/15) to pin Vite to 8.2.6 and regenerate the lockfile with Bun's resolver. The temporary lock-refresh workflow completed successfully, including `bun audit`, CI lint, tests, TypeScript and build.
- [ ] PR #15 normal pull-request CI must finish green before dependency remediation can be marked complete or merged. Do not merge without owner approval if repository branch protection/release settings indicate production deployment.

### Remaining owner-controlled release gates
- [ ] Live auth/OAuth/email confirmation, onboarding, cross-account RLS, saved-item/resource CRUD, contact/feedback submission, invite attribution, export/restore and admin data isolation need owner-authorized test accounts and a safe test window.
- [ ] Achievement award RPC correction remains source-only; live award persistence is not verified and no production function was changed.
- [ ] Pending Supabase migrations remain source-only until the owner approves backup, application and post-migration grants/RLS verification.
- [ ] Historical `device_events` privacy/retention review, historical secret rotation, and confirmation that any previously deployed security-IP function is disabled remain owner actions. No historical records, secrets, production settings or retention were changed.
- [ ] Final human desktop/mobile review and explicit release approval remain outstanding.

**Release decision:** preview defects addressed and automated/source checks recorded; Study Radar 1.0 is **not yet fully release-ready** until PR #15 CI is green and owner-controlled production/security checks are completed. No 2.0 work started.

## Source-only follow-up — 2026-12-24

- [x] Verify clean workspace `main` matches GitHub main at `b4a808751b184e433cf51b06dbe383d0f829ccfd` before editing; preserve newer dependency work.
- [x] Review the unapplied named-constraint achievement correction and explicitly mark its new awards `skipped` for email; preserve historical migrations and saved records.
- [x] Add focused correction safeguards; run all 71 tests, explicit TypeScript, production build, focused lint and CI-configured lint. See `docs/readiness-source-2026-12-24.md`.
- [ ] Complete this pass's intercepted mobile/tablet/desktop browser checks and record only exercised flows.
- [ ] Owner-approved application and live verification of the achievement function remain blocked; no SQL or production changes are allowed in this pass.

## Active readiness pass — 2026-12-30

- [x] Verify clean workspace main matches public GitHub main at d4d3e735c2834ea30178a5c1e937825bab879bf5.
- [x] Inspect prior requests, readiness reports, CI, live award definition, event policies/grants and email setup read-only.
- [ ] Correct confirmed source analytics/security/notification defects and dependency advisory.
- [ ] Prepare database-backed notification/read-state SQL for explicit approval; do not apply.
- [ ] Run final tests, typecheck, lint, audit, production build and intercepted browser checks.
- [ ] Owner-approved backup and schema application: live award saving and durable notice state remain blocked.
- [ ] Visitor provider integration and security correlation remain disabled pending verified configuration and privacy review.
- [ ] Email provider/sender and opt-in delivery are absent; sending remains disabled.


## Focused completion — 2027-01-01

- [x] Confirm workspace HEAD matches GitHub main `9486045` and inspect live award RPC, event policies and migration history read-only.
- [x] Prepare one additive source migration for named-constraint milestone awards, owner-only notification history/read state and minimal failed-sign-in grants. **Not applied.**
- [x] Make reading notifications explicit; prevent failed synchronization from silently marking account notices read only on one device; reject stale concurrent history responses.
- [ ] Reconcile edited Drizzle 0004, missing snapshot and pending 0009/0010 before applying any new migration. Application would otherwise run unrelated pending changes.
- [ ] Verify durable awards, cross-account RLS and notification persistence in an approved isolated database rehearsal.
- [ ] Email delivery: no sender domain/provider is configured; disabled function remains disabled.
- [ ] Visitor trends/account event restoration: no verified aggregate provider connection; keep new collection disabled rather than infer visitors from historical account records.

- [x] Isolated browser checks at 390/768/1280: minimal signup, intercepted student sign-in, notification open/close without read mutation, explicit mark-all-read, persistence after reload, account Settings link and no Admin dropdown item; no overflow/page errors observed.
- [x] Final suite: 80 tests passed; automatic typecheck/build OK; production build passed; focused lint clean; dependency audit clean. CI lint: 0 errors/14 existing warnings. Standard lint remains 1,847 existing errors/14 warnings; no broad formatting rewrite attempted.
