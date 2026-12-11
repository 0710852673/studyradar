# Study Radar

Study Radar is a study-planning and progress-tracking platform for Sri Lankan GCE Ordinary Level (O/L) and Advanced Level (A/L) students.

## Study Radar 1.0

The 1.0 release focuses on a reliable core study workspace:

- Account registration and sign-in, including optional Google sign-in.
- Student profiles, exam pathways, subjects and daily study goals.
- Study-session logging and separate wasted-time records.
- Syllabus progress, marks, calendar, timer, streaks and achievements.
- Personal progress and study analytics.
- A curated Resource Hub, saved links, contact and feedback.
- An administrator Control Centre for platform operations, student support, resource moderation, reports and backups.
- Isolated browser-local O/L and A/L admin previews.

Study Radar 1.0 does not send achievement emails or push notifications. Optional in-app page-visit and login tracking is disabled. Admin preview records stay in the current browser and are not written to the production database.

## Technology

- React 19 and TypeScript
- TanStack Start and TanStack Router
- Vite and Tailwind CSS
- Supabase Auth, Postgres, Row Level Security and Storage
- Bun for dependency management, scripts and tests

## Requirements

- Node.js 22 or later
- Bun (current stable release)

## Local development

1. Clone the repository.
2. Create a local environment file from the safe template:

   ```sh
   cp .env.example .env
   ```

3. Add your Supabase project URL and publishable key to `.env`.
4. Install the exact locked dependencies and start the dev server:

   ```sh
   bun install --frozen-lockfile
   bun run dev
   ```

## Environment variables

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase URL used by the browser build |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public/publishable Supabase key used by the browser |
| `SUPABASE_URL` | Supabase URL used by server-side code |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key used by server-side user-authenticated code |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only administrative key; never expose it to the browser or commit its value |

Never commit `.env`, `.env.local`, or any file containing real credentials. The `.env.example` file contains placeholders only.

## Useful commands

```sh
bun run dev       # Local development
bun run lint      # ESLint
bun test tests    # Unit tests
bunx tsc --noEmit # TypeScript check
bun run build     # Production build
bun audit --audit-level=high
```

GitHub Actions runs the locked dependency install, dependency audit, lint, tests, TypeScript check and production build for pull requests targeting `main`.

## Database changes

Supabase SQL migrations live in `supabase/migrations`. Review migrations before applying them. Production migrations, data-retention changes, deployments and publication require an explicit owner-approved operation and an appropriate backup.

## Release scope

This repository is currently focused on completing Study Radar 1.0. Study Radar 2.0 work is deferred until the 1.0 release is stable, secure and verified.
