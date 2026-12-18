# Focused preview repair — 18 December 2026

Baseline: `e2db99b`. No redesign, production writes, migrations, provider changes, emails, publishing, or IP collection.

## Confirmed defects fixed

- Saved resource titles were plain text despite stored URLs. HTTP(S) links now open safely in a new tab, without sending a referrer. Items without a web URL stay plain text.
- Resource Hub and Saved used the real session account inside sample laboratories. Preview mode now excludes that account from saved-library and suggestion queries; save/suggestion controls are disabled with an explanation. Published directory reads remain available. Real member behavior remains scoped to the active account.

## Exact source files

- `src/components/studyos/ResourceHub.tsx`: guard sample-library access, skip private suggestion reads, disable sample writes and explain the limitation.
- `src/routes/saved.tsx`: usable saved links and a sample-library isolation message.
- `src/lib/studyos/saved.ts`: tested account-isolation helper.
- `tests/saved-preview.test.ts`: preview exclusion and member account scoping.
- `roadmap.md`: mark only the checks performed in this pass.
- This report.

## Checks performed

- `bun test tests`: 69 passed, 0 failed, 157 assertions across 17 files.
- Automatic preview checks after source edits: build OK (includes TypeScript validation). No separate TypeScript command was run.
- `bun run build`: passed; no deployment.
- Standard `bun run lint`: failed, 1,782 errors and 14 warnings, predominantly existing formatting and explicit-any rules. Broad formatting/refactoring was deliberately avoided.
- Repository CI lint command (disables formatting and explicit-any rules): passed with 14 existing warnings.
- Python Playwright against localhost:8080 at 390, 768, 1280 widths and 1800 height: public routes, auth/signup terms rejection, signed-out dashboard redirect, member page rendering, account Settings click, no Admin avatar item, non-admin denial, authorized admin navigation/drawer, O/L and A/L launch/exit, preview study and wasted-time additions with independent totals preserved through refresh, preview resource write controls disabled, and saved link target passed. No page or console errors in the final run. Public and student route scans found no horizontal overflow.
- Public routes checked: home, Features, About, How It Works, O/L–A/L, Terms, Privacy, Contact, Help, Guidelines, Auth.
- Synthetic member routes checked: Dashboard, Subjects, Progress, Calendar, Settings, Achievements, Resources, Saved, Feedback, Marks, Syllabus, Timer, Analytics.

All Cloud requests in browser checks were intercepted with synthetic test fixtures. No real student data was loaded or used, and no API writes reached production. These checks exercise the actual preview UI, not live authentication, database persistence or RLS.

## Not verified / blocked

- Live signup/login/OAuth/email confirmation, onboarding completion, member database persistence and cross-account RLS, contact/feedback submissions, resource CRUD/review, saved-item persistence, invite copy/share/attribution, exports, restore, and mail delivery were not exercised against production.
- The previously reviewed achievement RPC correction remains source-only and unapplied. This pass verifies recovery/isolation tests, not live award saving. No achievement emails were enabled.
- No live policies, grants, historical data, retention, secrets, or settings were changed or audited in this pass.
- Standard lint is not clean. The preview and production bundle checks passing do not mean every live workflow is release-ready.

Preview: https://id-preview--38913383-a830-41bd-8862-e713ef9d6ab6.lovable.app
