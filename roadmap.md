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


## Hardening pass — 2026-12-19 (PR #16)

Source baseline: `b4a808751b184e433cf51b06dbe383d0f829ccfd`. Work is isolated in [PR #16](https://github.com/0710852673/studyradar/pull/16); do not merge until checks are green and deployment behavior is reviewed.

- [x] Rechecked current main, roadmap, issue #1, PR #14, current CI, route/auth code, restore code, security helpers, migration sources and CI workflow. PR #14 is closed unmerged and superseded; its e2db99b/49220329063 baseline is stale.
- [x] Added Playwright Chromium config and mocked public/auth UI tests. Public pages are checked at 390px and 1280px; auth settings failure, Terms consent before signup request, and disabled signup are covered. Tests use placeholder Supabase values and intercepted auth/RPC requests only.
- [x] Added CI installation and execution of the pinned Playwright runner. The runner is installed in a temporary directory to avoid hand-editing or desynchronizing bun.lock.
- [x] Fixed backup restore to stop when profile lookup, existing-row lookup or post-restore verification fails; it now rejects incomplete verification. Added focused unit tests for the fail-closed guard.
- [x] Contact and feedback submissions now handle thrown request errors and always clear their busy state.
- [x] Added migration execution/rollback/verification guidance, source-level security review, device-event privacy recommendations and historical credential-rotation checklist in `docs/migrations-and-privacy-review-2026-12-19.md`.
- [x] Added E2E usage and environment documentation in `docs/e2e-testing-2026-12-19.md`.
- [x] PR #16 CI run [50420043530](https://github.com/0710852673/studyradar/actions/runs/50420043530) passed on commit `96d20cb976e83fc5584b814aa5f73c52dfcc6b8e`: frozen Bun install, CI lint, 71 unit tests, Playwright Chromium, TypeScript, production build and dependency audit.
- [ ] Live auth/OAuth/email, onboarding, student A/B RLS isolation, admin permissions, contact/feedback persistence, restore dry-run and real database behavior remain owner-authorized checks. Mocked Playwright is not live verification.
- [ ] Production migrations, grants/RLS verification, historical secret rotation, deployed Edge Function inventory, device-event retention changes, human device review and release approval remain owner-only. No production data/settings/secrets/retention/deployment changes were made.

**Release decision:** this PR adds useful automated smoke coverage and closes source-level error-handling gaps, but Study Radar 1.0 remains not release-ready until CI passes and owner-only live/security gates are completed.

- [x] Re-ran the full CI workflow after fixing a Playwright runner OS mismatch, a mocked signup response/selector issue and an explicit TypeScript generic issue. Final run [50420043530](https://github.com/0710852673/studyradar/actions/runs/50420043530) is green. The test suite includes 71 Bun tests and 10 Playwright cases (7 public routes at 390px/1280px plus 3 mocked auth cases).
