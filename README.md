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
| **Planning** | Exam countdowns, skill roadmaps, syllabus import, daily goals, Survival Mode, and starter plans |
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

Open the local URL printed by Vite. Starter plans and self-checks remain available when no AI provider is configured.

---

## AI configuration

StudyMap AI supports both server-managed providers and a per-user browser connection.
Provider availability and free-tier limits change. The application does not assume that a provider or model is free and does not switch to a paid model without explicit user consent. GitHub Models was retired by GitHub on July 30, 2026 and is not available through this application.

### Server provider fallback

The AI gateway can rotate through multiple API keys and providers. It automatically falls through on authentication, quota, rate-limit, and transient server failures.

| Provider | Environment variable | Default model |
| --- | --- | --- |
| OpenAI | `OPENAI_API_KEY` | `gpt-4o-mini` |
| Google Gemini | `GEMINI_API_KEY` | `gemini-2.5-flash` |
| Groq | `GROQ_API_KEY` | `llama-3.3-70b-versatile` |
| OpenRouter | `OPENROUTER_API_KEY` | `meta-llama/llama-3.3-70b-instruct:free` |
| Mistral | `MISTRAL_API_KEY` | `mistral-small-latest` |
| Cerebras | `CEREBRAS_API_KEY` | `llama-3.3-70b` |
| NVIDIA NIM | `NVIDIA_API_KEY` or `NVIDIA_NIM_API_KEY` | `meta/llama-3.3-70b-instruct` |

Any provider key environment variable may contain multiple comma-separated keys, for example:

```dotenv
GEMINI_API_KEY=key-one,key-two,key-three
```

### Personal browser connection

From the app, users can connect Groq, Google Gemini, OpenRouter, Mistral, NVIDIA NIM, or Cerebras. Keys are account-scoped and stored through the server-side credential vault; provider quota and charges remain controlled by the provider.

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

Course titles go to the open textbook catalog for uncatalogued subjects. Search providers receive relevant subject and topic names as lessons load. Missing matches and provider outages fall back to the built-in study material flow. A generated study guide is separate from an external textbook; provider quotas and fees are provider-dependent.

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

The test scripts cover roadmap generation, adaptive behavior, resources, reminders, reviews, PDFs, dashboard behavior, and launch/PWA checks. Run `node tests/launch.mjs` for reminder, manifest, icon, and isolation checks, or `node tests/resource-library.mjs` for provider response handling, account isolation, saved provider selection, and film resources without real credentials.

```bash
node tests/launch.mjs
node tests/resource-library.mjs
node tests/courses.mjs
node tests/review.mjs
node tests/readings.mjs
node tests/adaptive.mjs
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
