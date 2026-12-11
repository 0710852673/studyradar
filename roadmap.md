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
- [x] Add Supabase migration source restricting client event writes to failed sign-in events; browser product activity writes remain disabled.
- [x] Add Supabase migration source forcing new achievement awards to local-only `skipped` status; historical statuses are preserved.
- [x] Confirm source already contains grouped admin navigation, mobile admin drawer, date-range metrics, separate study/wasted-time reporting, student detail, audit views, and browser-local O/L/A/L admin previews.

## Still required before 1.0 can be called release-ready

- [ ] Resolve dependency audit findings. Safe patch updates are now committed by the release workflow before the strict audit gate, so remaining advisories can be reviewed without losing those updates. The current lockfile audit reported **19 high/critical advisories (2 critical, 17 high)**. Safe patch/minor remediation is being run in CI; do not ignore the findings.
- [ ] Pass lint, tests, TypeScript and production build on the final release commit.
- [ ] Run desktop/mobile browser checks against the release build.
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
