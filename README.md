# StudyMap AI

<div align="center">

**Turn any subject, syllabus, or exam goal into a daily study system.**

[![GitHub stars](https://img.shields.io/github/stars/santu7893m/StudyMap-AI?style=for-the-badge)](https://github.com/santu7893m/StudyMap-AI/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/santu7893m/StudyMap-AI?style=for-the-badge)](https://github.com/santu7893m/StudyMap-AI/network/members)
[![GitHub issues](https://img.shields.io/github/issues/santu7893m/StudyMap-AI?style=for-the-badge)](https://github.com/santu7893m/StudyMap-AI/issues)
[![Last commit](https://img.shields.io/github/last-commit/santu7893m/StudyMap-AI?style=for-the-badge)](https://github.com/santu7893m/StudyMap-AI/commits/main)

<br />

<img src="https://raw.githubusercontent.com/santu7893m/StudyMap-AI/main/public/student-illustration.png" alt="StudyMap AI student illustration" width="520" />

**Study with a clear daily plan. Practice what matters. Review what you forget.**

</div>

---

## What StudyMap AI does

StudyMap AI is a full-stack learning workspace for exam preparation and skill-building. It converts learning goals and syllabi into structured roadmaps, connects each topic to lessons and resources, then adapts the study experience from your actual activity.

<table>
  <tr>
    <td><strong>🗺️ Smart Roadmaps</strong><br />Build exam, skill, and syllabus-based plans with focused daily topics.</td>
    <td><strong>🧠 Adaptive Learning</strong><br />Adjust study priorities around weak areas and recent performance.</td>
  </tr>
  <tr>
    <td><strong>📚 Curated Resources</strong><br />Find readings, textbooks, videos, and open learning materials.</td>
    <td><strong>🔁 Spaced Review</strong><br />Bring missed topics back at the right time instead of relying on luck.</td>
  </tr>
  <tr>
    <td><strong>🤖 Atlas AI Tutor</strong><br />Ask questions, explain concepts, and generate language-aware self-checks.</td>
    <td><strong>📊 Progress Analytics</strong><br />Track sessions, consistency, weak topics, completion, and study trends.</td>
  </tr>
</table>

---

## Built for the way students actually study

### Choose a goal

- **Exam plan:** enter an exam, board or competitive test, syllabus, exam date, and available study time.
- **Skill plan:** define a skill, starting level, target, and timeline.
- **Syllabus plan:** use a course outline or learning objective to generate a structured roadmap.

### Follow a focused daily workflow

1. Start from **Today** and open the next recommended topic.
2. Read the generated lesson or open a curated resource.
3. Complete a quiz or quick self-check.
4. Log the session and update topic confidence.
5. Revisit weak topics through scheduled reviews.

### Prepare for a deadline

**Survival Mode** restructures the final few days into recall, timed practice, and correction sessions so a short runway becomes an intentional revision plan.

---

## Feature tour

| Area | Available experience |
| --- | --- |
| **Planning** | Exam countdowns, skill roadmaps, syllabus import, daily goals and Survival Mode |
| **Learning** | Markdown readings, PDF lessons, video learning, topic quizzes, explanations, and source links |
| **Tutor** | Atlas chat with English, Hindi, Hinglish, Telugu, and Tamil support |
| **Retention** | Weak-topic detection, spaced review, corrections, and adaptive session recommendations |
| **Resources** | Open Textbook Library, searchable study materials, YouTube learning, and selectable web providers |
| **Tracking** | Roadmap progress, session logs, streak-style return days, weekly trends, predicted exam score, and analytics |
| **Utilities** | Downloadable study guides, calendar exports, daily in-app reminders, Pomodoro timer, and PWA installation |
| **Privacy** | Browser-encrypted provider keys, account-scoped resource connections, server-side credentials, and private API responses excluded from service-worker caching |

---

## How it works

```text
Learning goal or syllabus
          │
          ▼
Roadmap generation + topic planning
          │
          ▼
Resource discovery + lessons
          │
          ▼
Study session + quiz / self-check
          │
          ▼
Progress and weak-area updates
          │
          ▼
Adaptive review + next-day mission
```

---

## Tech stack

| Category | Technology |
| --- | --- |
| Framework | TanStack Start, TanStack Router |
| UI | React 19, TypeScript, Tailwind CSS, Radix UI |
| State and data | TanStack Query, Supabase |
| AI | Vercel AI SDK, OpenAI-compatible provider gateway |
| Content | React Markdown, KaTeX, Mermaid, jsPDF, PDF.js |
| Charts | Recharts |
| PWA | Web manifest and service worker |
| Build | Vite 8, Nitro adapter |

---

## Local setup

### 1. Prerequisites

- Node.js 24+
- npm
- A Supabase project

### 2. Clone and install

```bash
git clone https://github.com/santu7893m/StudyMap-AI.git
cd StudyMap-AI
npm install
```

### 3. Configure Supabase

1. Create a separate Supabase project.
2. Apply every SQL file from `supabase/migrations` in filename order.
3. Configure authentication and the local redirect URL for `/auth`.

Create `.env.local`:

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key

# Optional browser OAuth broker
VITE_AUTH_BROKER_URL=https://your-broker.example.com/~oauth/initiate

# Server-side credential encryption
STUDY_CREDENTIAL_SECRET=replace_with_a_random_64_character_hex_secret

# Optional server AI provider keys
OPENAI_API_KEY=
GEMINI_API_KEY=
GROQ_API_KEY=
OPENROUTER_API_KEY=
MISTRAL_API_KEY=
CEREBRAS_API_KEY=

# Optional provider priority and model overrides
AI_PROVIDER_ORDER=openai,gemini,groq,openrouter,mistral,cerebras
# Use semicolon-separated provider=model pairs
AI_MODEL_OVERRIDES=gemini=gemini-2.5-flash;groq=llama-3.3-70b-versatile

# Optional server-side web search keys
TAVILY_API_KEY=
FIRECRAWL_API_KEY=
SERPER_API_KEY=
EXA_API_KEY=
```

`STUDY_CREDENTIAL_SECRET` must remain stable. It is a 64-character lowercase hexadecimal string and encrypts saved browser provider connections. Rotating it invalidates previously sealed credentials.

Never expose service-role keys or provider secrets through `VITE_*` variables.

### 4. Start the app

```bash
npm run dev
```

Open the local URL printed by Vite. Existing plans, schedule previews and self-checks remain available without an AI key.

---

## AI configuration

**New roadmaps require a verified personal AI key.** Open a skill or exam form, choose **Connect AI**, select a provider and use **Test and connect**. Saved connections are restored for the same account and browser. Search keys are optional.

Generation stops if the provider fails or returns an unusable plan. The learner can retry or return to the form to change providers. The app does not substitute a generic schedule. Run `node tests/mandatory-key.mjs` to test all three roadmap modes.

### Server provider fallback

Other AI features can use server-managed providers when a personal connection is absent. Server keys cannot satisfy the personal key requirement for roadmap generation.

| Provider | Environment variable | Default model |
| --- | --- | --- |
| OpenAI | `OPENAI_API_KEY` | `gpt-4o-mini` |
| Google Gemini | `GEMINI_API_KEY` | `gemini-2.5-flash` |
| Groq | `GROQ_API_KEY` | `llama-3.3-70b-versatile` |
| OpenRouter | `OPENROUTER_API_KEY` | `meta-llama/llama-3.3-70b-instruct:free` |
| Mistral | `MISTRAL_API_KEY` | `mistral-small-latest` |
| Cerebras | `CEREBRAS_API_KEY` | `gpt-oss-120b` |
| NVIDIA | `NVIDIA_API_KEY` | `meta/llama-3.3-70b-instruct` |

Any provider key environment variable may contain multiple comma-separated keys, for example:

```dotenv
GEMINI_API_KEY=key-one,key-two,key-three
```

### Personal browser connection

Users can connect NVIDIA, Cerebras, Groq, Google Gemini, OpenRouter or Mistral. The server encrypts each personal key for its account and provider. The browser stores the encrypted token when the learner chooses to remember it. Provider quotas and charges may apply.

---

## Resource providers

Resource settings can use separate credentials from Atlas. Providers are browser-account scoped and can be activated independently.

| Resource source | Purpose |
| --- | --- |
| Tavily | Fast AI-oriented web search |
| Brave Search | Privacy-focused web search |
| Exa | Semantic web search |
| Serper | Google SERP search |
| Firecrawl | Search and web discovery |
| YouTube Data API v3 | Priority video discovery |
| Open Textbook Library | Open textbook discovery |

Missing matches and provider outages fall back to the built-in study material flow. Provider quotas and fees are provider-dependent.

---

## Permanent roadmap content

Roadmap plans and progress continue to use the existing owner-scoped `roadmaps` table. The additive migration `20261225050000_permanent_roadmap_content.sql` adds owner-scoped document, resource, and generation-job tables, plus a private `roadmap-pdfs` Storage bucket. It does not remove or rewrite existing roadmap rows.

For a saved roadmap, opening a topic document first checks the database. Completed text is reused without an AI request, and an existing PDF is opened through a short-lived signed URL. If the PDF is absent, the saved text is rendered locally and uploaded; an AI request is only made when no saved document exists or the learner explicitly chooses **Regenerate document**. Generation jobs use a partial unique index and an ownership-checked database claim function to prevent simultaneous requests for the same topic. Failed PDF rendering does not discard the saved text.

Saved-roadmap resource searches are not started automatically when the topic view opens. Learners can explicitly choose **Find or refresh resources**; the UI warns that this may use a connected provider quota. Existing resource metadata embedded in roadmap plans remains intact, and new roadmap resource records are copied into `roadmap_resources`.

### Deploying the storage migration

1. Back up the Supabase project and apply `supabase/migrations/20261225050000_permanent_roadmap_content.sql` in the Supabase SQL Editor (or your normal migration pipeline). Apply it after the existing migrations.
2. Confirm that the `roadmap-pdfs` bucket is private and permits `application/pdf` files up to 20 MiB. The migration creates the bucket and owner-scoped Storage policies.
3. Keep the existing Supabase URL and publishable-key configuration. The authenticated client performs document and Storage operations under the signed-in user's JWT; the new flows do not require a service-role key in the browser.
4. Deploy the application. No data backfill or roadmap recreation is required; existing plans and progress remain in `roadmaps`. Older plans keep their embedded cached links, while newly opened topics can save documents when requested.

The migration adds durable topic documents and metadata, not a bulk generation queue or a completed-resource dashboard. Existing documents are lazy-generated on a learner's first explicit read request; applying the migration or opening an old roadmap does not start generation. Database-backed integration tests require a Supabase project and are not run by the local source tests.

---

## Scripts and validation

```bash
npm run dev        # Start the development server
npm run build      # Create a production build
npm run preview    # Preview the production build
npm run lint       # Run ESLint
npm run format     # Format the repository with Prettier
npx tsc --noEmit   # Run TypeScript type checking
```

The test scripts cover roadmap generation, adaptive behavior, resources, reminders, reviews, PDFs, dashboard behavior, and launch/PWA checks.

```bash
node tests/launch.mjs
node tests/resource-library.mjs
node tests/courses.mjs
node tests/review.mjs
node tests/readings.mjs
node tests/adaptive.mjs
node tests/permanent-roadmap-storage.mjs
```

Some resource tests use mock responses and do not require real provider credentials.

---

## Project structure

```text
src/
├── components/
│   ├── app/       # Dashboard, roadmap, study, review, and tutor experiences
│   ├── learn/     # Lesson and learning hub surfaces
│   ├── landing/   # Public landing page sections
│   └── ui/        # Reusable interface primitives
├── integrations/  # Supabase and authentication integrations
├── lib/           # AI, roadmap, resource, review, and server utilities
└── routes/        # TanStack file-based routes
public/            # PWA assets, illustrations, robots, and offline manifest
supabase/
└── migrations/    # Database schema and application migrations
tests/             # Node-based integration and behavior checks
```

---

## Security notes

- Keep `SUPABASE_SERVICE_ROLE_KEY`, AI keys, search keys, and `STUDY_CREDENTIAL_SECRET` on the server.
- Never add private credentials to browser or `VITE_*` variables.
- Use HTTPS and origin-root hosting for PWA installation and service-worker support.
- Provider credentials should be restricted and rotated when no longer needed.
- Replace example domains and contact metadata before launching a public deployment.

---

## Contributing

Contributions are welcome. For focused changes:

1. Fork the repository.
2. Create a feature branch.
3. Keep changes type-safe and covered by the smallest relevant test.
4. Run `npx tsc --noEmit` and `npm run build`.
5. Open a pull request with screenshots or test evidence for UI changes.

Please report bugs or feature requests through [GitHub Issues](https://github.com/santu7893m/StudyMap-AI/issues).

---

<div align="center">

Built for students who want less guessing and more consistent progress.

<a href="https://github.com/santu7893m/StudyMap-AI/issues">Request a feature</a>
·
<a href="https://github.com/santu7893m/StudyMap-AI/issues">Report a bug</a>
·
<a href="https://github.com/santu7893m/StudyMap-AI">View repository</a>

</div>
