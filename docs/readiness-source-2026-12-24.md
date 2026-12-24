# Study Radar 1.0 source-only readiness — 24 December 2026

## Baseline and sync

GitHub's public commits API for `0710852673/studyradar/commits/main` returned
`b4a808751b184e433cf51b06dbe383d0f829ccfd`, matching the clean workspace's
`main` HEAD. A second read returned the same revision. No fetch, merge,
branch switch, history rewrite, or provider/settings change was performed.

## Achievement correction: NOT APPLIED

The pending replacement is `docs/pending-achievement-function-fix.sql`.
It already uses the named unique constraint instead of the ambiguous
`ON CONFLICT (user_id, achievement_id)` target in the older migration.
This pass makes new inserts explicitly set `email_status = 'skipped'`,
so the replacement does not depend on the email-disabling migration's
default having been applied. It retains `auth.uid()` attribution,
authentication rejection, existing six study milestones, idempotency,
and authenticated read-only award-table access.

The original migration history is unchanged. No SQL was executed, no database
was queried or modified, and no live function was replaced. This file is a
review-only replacement definition, not an automatically applied migration.

Before eventual owner-approved application, verify the table's named unique
constraint and `email_status` column, review existing triggers for outbound
delivery, and ensure this replacement runs after any older function definition.
Then verify repeat award sync, own-account attribution, study/waste independence,
and durable history in an authorized test environment. These are production
gates, not checks completed here. Live award saving remains unresolved.

## Source checks completed

- `bun test tests`: 71 passed, 0 failed, 171 assertions across 17 files.
- `oj typecheck -b --noEmit`: exit 0.
- `bun run build`: exit 0; local production bundle only, no deployment.
- `bunx eslint tests/achievement-function-source.test.ts`: exit 0.
- `bunx prettier --check tests/achievement-function-source.test.ts`: passed.
- CI lint (formatting and explicit-any rules disabled, as in repository CI):
  exit 0, 14 existing warnings. This is not a claim that standard lint is clean.
- `git diff --check`: passed.
- Tracked-environment-file CI guard: no prohibited tracked file found.
- Automatic preview build log: build OK.

SQL tests assert source properties, not database execution or compilation.
The added assertions cover explicit skipped email state, absence of delivery
calls, authentication/security boundaries, and all six unchanged milestones.

## Browser verification

Browser verification results will be recorded after the isolated run completes.
All external requests are intercepted before navigation, all external writes
are answered locally, and local server-function writes are blocked. Synthetic
accounts use `example.invalid`; no real student records or credentials are used.

## Unresolved production gates

Live signup/OAuth/confirmation, onboarding writes, member database persistence,
cross-account RLS, resource/saved-item mutations, contact/feedback submissions,
referrals, exports/restore, and live award saving are not production-verified.
No database writes, migrations, deletion, emails, external notifications,
telemetry changes, IP collection, retention/settings changes, or publishing
were performed. The security-IP helper remains disabled in source.

Preview: https://id-preview--38913383-a830-41bd-8862-e713ef9d6ab6.lovable.app