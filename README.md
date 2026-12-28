# StudyMap AI

StudyMap AI turns a learning goal, syllabus, or exam date into a structured
study plan. It combines AI-generated roadmaps, topic resources, lessons,
quizzes, spaced review, a study tutor, and progress tracking in one workspace.

[![GitHub Stars](https://img.shields.io/github/stars/santu7893m/StudyMap-AI?style=for-the-badge)](https://github.com/santu7893m/StudyMap-AI/stargazers)
[![GitHub Issues](https://img.shields.io/github/issues/santu7893m/StudyMap-AI?style=for-the-badge)](https://github.com/santu7893m/StudyMap-AI/issues)
[![License](https://img.shields.io/github/license/santu7893m/StudyMap-AI?style=for-the-badge)](LICENSE)

## Features

- **Personalized roadmaps:** Create plans for exams, subjects, or skills.
- **Daily study missions:** Prioritize the next topic and keep unfinished work visible.
- **Lessons and resources:** Read generated lessons and open relevant study materials.
- **Atlas AI tutor:** Ask questions and get explanations with retained, owner-scoped memory.
- **Quizzes and review:** Check understanding and revisit weak topics through spaced review.
- **Survival Mode:** Compress the remaining plan when an exam deadline is close.
- **Progress analytics:** Track sessions, streaks, roadmap completion, weak areas, and trends.
- **Library and offline studio:** Save, export, and practice study materials.
- **PWA support:** Install the app and use supported features offline.

## How it works

1. Choose an exam, skill, subject, or syllabus.
2. Set the available study time and target date.
3. StudyMap AI builds a topic roadmap.
4. Open lessons, review resources, and complete quizzes.
5. Use progress and review data to adjust the next study session.

## Technology

| Area | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Tailwind CSS, Radix UI |
| Full-stack framework | TanStack Start, TanStack Router, Nitro |
| Build tooling | Vite |
| Data and auth | Supabase |
| AI | Vercel AI SDK with OpenAI-compatible providers |
| Content | React Markdown, KaTeX, Mermaid, PDF.js, jsPDF |
| Charts and data | TanStack Query, Recharts |

## Try the demo

The standalone practice studio requires no API key or database:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080/public/demo.html`.

The demo is useful for previewing the offline study-studio experience. It does
not connect to Supabase or run the full AI workflow.

## Run locally

### Prerequisites

- Node.js 26 and npm
- A Supabase project
- An OpenAI-compatible AI provider API key, only if you want AI generation

### 1. Install dependencies

```bash
npm ci
```

### 2. Configure Supabase

Copy the environment template:

```bash
cp .env.example .env
```

Set the public and server Supabase values:

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Generate a credential-encryption secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Add the result to `.env`:

```dotenv
STUDY_CREDENTIAL_SECRET=64-character-private-secret
VITE_SITE_URL=http://localhost:5173
```

Keep `SUPABASE_SERVICE_ROLE_KEY` and `STUDY_CREDENTIAL_SECRET` on the server.
Never place private credentials in `VITE_*` variables.

### 3. Apply database migrations

In Supabase SQL Editor, apply every file in `supabase/migrations` in ascending
filename order.

- Use a fresh or disposable project for initial setup.
- Back up existing databases before applying migrations.
- Check that migrations have not already been applied before rerunning them.

### 4. Start the app

```bash
npm run dev
```

Open `http://localhost:5173`.

In Supabase Auth URL Configuration, add the local origin and callback:

- `http://localhost:5173`
- `http://localhost:5173/auth/callback`

Configure email/password authentication or Google sign-in in Supabase.

## AI provider setup

AI providers can be connected from the app. Provider keys are stored for the
signed-in account rather than in the repository.

Search providers are optional. Google Custom Search requires both an API key and
a Custom Search Engine ID. Available models and search services depend on the
provider account, permissions, and quota.

## Docker

Create `.env` first, then build and run the app:

```bash
docker compose up --build
```

The container is available at `http://localhost:3000`.

Docker Compose expects a separately hosted Supabase project. Configure its auth
callback to include `http://localhost:3000/auth/callback`.

## Verification

Run the local test suite:

```bash
npm test
```

Create a production build:

```bash
npm run build
```

Before deploying, test authentication and access with separate synthetic
accounts, verify database migrations on a fresh project, and use separate
development and production environments.

## Project structure

- `src/routes` — application routes and study workflows
- `src/components/app` — roadmap, dashboard, tutor, library, and study tools
- `src/components/landing` — public landing page
- `src/lib` — AI, provider, planning, discovery, and persistence logic
- `supabase/migrations` — database schema and access-policy migrations
- `tests` — local regression and release checks
- `public/demo.html` — standalone study-studio demo

## Documentation

- [CONTRIBUTING.md](CONTRIBUTING.md) — contribution workflow
- [SECURITY.md](SECURITY.md) — security reporting and credential guidance
- [ROADMAP.md](ROADMAP.md) — implementation status
- [IMPLEMENTATION.md](IMPLEMENTATION.md) — implementation notes

## License

MIT applies to project-owned code. Third-party dependencies and linked or
embedded learning materials have separate licenses and must be reviewed before
redistribution.
