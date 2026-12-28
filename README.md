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

## Try without a key

Open public/demo.html in a browser. Reorder the sample, answer the determinant question and print the schedule. The studio is self-contained. Its JSON outline is a local working copy. Save it before closing the page.

## Run the full app

1. Use Node 26 and npm. Run **npm ci**.
2. Create an empty disposable Supabase project. Run every SQL file in **supabase/migrations** in ascending filename order. The baseline is for empty projects only. Existing deployments should check applied versions and back up before applying missing migrations.
3. Copy .env.example to .env. Set both URL entries to your project URL and both publishable entries to its publishable key. Set SUPABASE_SERVICE_ROLE_KEY only on the server for admin actions. Generate STUDY_CREDENTIAL_SECRET privately using 32 random bytes encoded as 64 lowercase hexadecimal characters. Keep the value stable. Never put private credentials in VITE variables.
4. Run **npm run dev**. Add the displayed development origin and its /auth callback to Supabase Auth settings. Use email authentication or configure Google for your own project. Check existing branding, canonical URLs and privacy copy before hosting.
5. Connect your personal provider in the app to create a new AI plan. Search adapters are optional. Google Custom Search takes both a key and engine ID. Model and search availability depend on provider permissions and quota. Never place student credentials in repository files.

## Verify and host

Run **npm test** for types, regression tests, a fresh database build and simulated access checks. Run **npm run build** for the hosting bundle. For a local container use **docker compose up --build** with .env and open http://localhost:3000. Compose expects an external Supabase instance. Test callbacks and storage with synthetic accounts before use.

## Study workflow

Dashboard → Library offers private JSON export, browser lesson logging controls and offline outlines. To schedule a local copy, download an outline, open Offline studio and import it. Use arrows or drag rows. Export CSV or use Print to save a PDF. Your online progress is unchanged. Private backups contain sensitive information and are separate from outlines.

Create flashcards in Library and choose a timed practice preset. These are editable study materials with simulated scoring. They do not constitute an official exam or verified past paper. Use missed-card practice for revision.

## Project map

- src/routes contains pages and authenticated study flows.
- src/components/app contains the planner, library and tutor interfaces.
- src/lib contains generation, provider adapters, scheduling and persistence.
- tests contains local regression checks. No live credentials should be required.
- See CONTRIBUTING.md, SECURITY.md, ROADMAP.md and IMPLEMENTATION.md for development and release notes.

MIT applies to project-owned code. Review the provenance and permissions of artwork, third-party content, dependencies and linked materials separately before redistribution.
