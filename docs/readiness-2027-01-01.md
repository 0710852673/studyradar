# Study Radar focused readiness — 2027-01-01

## Completed and checked

Workspace `9486045f80a678441efef0a8c0febd2ebe3cf7e3` matched public GitHub main before editing; existing design and data were preserved.

- `src/components/studyos/Notifications.tsx`: closing a notice panel no longer implicitly marks all notices read. Explicit Mark all read remains. Unavailable account history no longer silently downgrades the operation to browser-only read state. Concurrent history responses cannot overwrite a newer response, including error responses.
- `tests/readiness-regressions.test.ts`: added read-state/race safeguards and consolidated SQL source checks.
- `supabase/migrations/20270101120000_durable_achievements_notifications.sql`: **unapplied** additive source combining the previously reviewed named-constraint achievement correction, owner-only notification history/read RPCs with unique source keys, and restricted unattributed failed-sign-in inserts. No outbound sending, raw IP collection, destructive cleanup or bulk backfill.
- `package.json`, `bun.lock`: patched transitive js-yaml and ws high-severity advisories through compatible overrides.
- `roadmap.md`, this report: actual results and blockers.

## Checks actually run

- `bun run test`: 80 passed, 0 failed, 199 assertions across 18 files.
- Platform automatic TypeScript/build entry: build OK after source/dependency changes.
- `bun run build`: passed after final dependency fix.
- Focused ESLint on Notifications and readiness tests: passed.
- CI-configured lint: 0 errors, 14 existing warnings.
- Standard `bun run lint`: failed with 1,847 errors and 14 warnings, predominantly existing formatting/explicit-any findings. Not suppressed globally or bulk-reformatted.
- `bun audit`: no vulnerabilities, 492 packages checked.
- `git diff --check`: passed.

Python Playwright at 390, 768 and 1280 pixels passed: minimal signup and unchecked Terms checkbox; synthetic intercepted student login; durable-history UI fixture; closing does not mark read; explicit mark read; history/read state survives reload; avatar Settings navigation; no Admin avatar item; no horizontal overflow or page errors. Every external request was intercepted, with unexpected external writes rejected. These checks validate UI integration, NOT real database persistence or RLS. No real account was used.

## Production blockers and deliberately unfinished work

Live read-only inspection confirmed the achievement RPC still contains the ambiguous `ON CONFLICT (user_id, achievement_id)` target. The named unique constraint exists. Do not claim live award saving is repaired until the replacement is applied and exercised with isolated accounts.

Migration history inspection found an edited applied Drizzle 0004, missing 0003 snapshot, an unlisted referral migration and pending 0009/0010. The migration tool would execute older pending changes. Applying a new migration now risks unrelated grants/profile changes. No migration or history repair was executed. Required sequence: owner backup, reconcile recorded history, inspect older pending SQL, isolated rehearsal including cross-account RLS/idempotency, then approved application.

Notification storage remains unavailable live. The frontend truthfully reports synchronization failure and preserves device notices. No real database notification/read-state test was possible safely in this pass.

Email setup reports no sender domain. The achievement email function remains disabled (410 in source); provider credentials, sender verification, opt-in preferences/unsubscribe and an isolated delivery rehearsal are prerequisites. No emails were sent.

New account activity collection and security-IP collection remain disabled. Existing study/wasted-time records and historical activity are untouched. No aggregate analytics connection was verified for the Admin Visitor Intelligence panel; historical account rows must not become fabricated visitor counts. Existing Vercel Analytics was left unchanged. No raw IP/network correlation or retention deletion was introduced.

Live OAuth/password recovery, complete onboarding, study/waste server persistence and cross-account isolation, resource/suggestion CRUD, contact/feedback submissions, invite attribution, admin drawer/operations, exports/restore and mail delivery were not re-tested this pass. Earlier intercepted checks are documented separately and do not establish production success.

No production schema, settings, credentials, data, storage or published URL changed. Nothing deployed or published.
