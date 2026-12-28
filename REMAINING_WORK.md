# StudyMap AI — Copilot baseline (historical)

See IMPLEMENTATION.md for the current delivery. The original Copilot status below is historical. The production usage, quiz, library and XP schema updates have since been applied. The earlier permanent content migration was previously applied separately.

This document separates work already implemented and locally verified from work
that Codex or an authorized operator still needs to complete. It is a status
snapshot; completion of local tests does not imply live-provider or production
verification. See [ROADMAP.md](./ROADMAP.md) for the implementation sequence.

## What has been completed from the plan

### Learning plans, content, and resources

- Resource candidates are checked for topic relevance, and search-result pages
  are rejected as direct readings. Course-overview links are labeled separately
  from exact topic coverage; incomplete coverage remains visible and repairable.
- Existing roadmap content is loaded from storage rather than regenerated when
  reopening a plan.
- Skill outlines normalize repeated concepts and reject known generic or
  overlong exercise prompts. Local curriculum tests cover 15 unrelated
  subjects.
- Topic-document generation records the provider/model and provider-reported
  input/output token counts. The UI reports observed usage and does not invent
  provider cost estimates.
- Open textbook and learning-resource lookup, curated course/film resources,
  multiple search adapters, account-isolated provider-key selection, resource
  repair, and study-guide PDF export are implemented.

### Dashboard, workspace, and study tools

- Removed inert Profile/Settings menu entries and added retryable roadmap-load
  errors instead of misleading empty states.
- Improved roadmap search, empty-result guidance, keyboard navigation, roadmap
  progress semantics, focus indicators, and the mobile lesson workspace.
- Added accessible lesson resource tabs, labeled video frames and watched
  progress, and focus-managed dialogs for Atlas and full-screen reading.
- Added keyboard controls for resizing the Atlas splitter.
- Added daily study reminders, browser notification permission-state reporting,
  Google Calendar links, and `.ics` calendar export.
- Added 7/30/90-day recorded study analytics, learning-habit summaries, and
  explicit unavailable-data states. Cross-roadmap search includes nested
  course/topic text.

### Atlas, adaptive learning, and assessments

- Atlas chat history is bounded and chronological; edit/resend uses the same
  history limits, and retrieval/history failures are reported rather than
  silently omitted.
- Atlas memory controls use owner-scoped persistence and accessible forget
  actions. Plan proposals are previewed, require confirmation, and are rejected
  when stale or invalid. Pending proposals survive navigation/refresh in the
  same browser tab.
- Adaptive schedules account for unfinished lessons, overdue review work, and
  exam cutoffs. Recorded quiz evidence reports latest score, average, trend, and
  missing/unavailable evidence distinctly.
- Quiz attempts store questions, answers, and server-calculated scores with
  owner-scoped access and idempotent retries. The review panel shows recent
  attempts and lets learners inspect saved questions, answers, and explanations.
- MCQ and true/false question types are supported in saved quiz payloads.

### Security, accessibility, and local release checks

- Password visibility controls are labeled and keyboard accessible.
- Account deletion explicitly cleans up user-owned Atlas memories, quiz
  attempts, roadmap documents/resources, generation jobs, and private roadmap
  PDFs before deleting the auth user; cleanup failures are logged.
- Added owner-scoped database/storage policy checks, a keyboard skip link,
  reduced-motion CSS and Framer Motion support, and focusable main landmarks.
- Local MJS/CJS regression tests, TypeScript checking, production builds, and
  `npm run check:release` have passed. The release check validates migration
  ordering and required Supabase server bindings.
- No remote database migration or external deployment has been performed.

## What Codex / an authorized operator has to complete

### 1. Deploy and verify the backend

- Configure server bindings `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in
  the intended deployment environment.
- Back up the intended Supabase project, test migrations in a non-production
  environment, then apply them in timestamp order:
  1. `supabase/migrations/20261225050000_permanent_roadmap_content.sql`
  2. `supabase/migrations/20261226080000_generation_job_usage.sql`
  3. `supabase/migrations/20261226190000_atlas_memories.sql`
  4. `supabase/migrations/20261226192000_quiz_attempts.sql`
- Verify the resulting schema, RLS policies, private PDF bucket, and account
  deletion behavior against at least two authenticated user identities.
- Test upload limits/MIME validation, rate limits, cascades, and cleanup with
  real Supabase storage/database permissions. Do not treat static migration
  checks as proof of live isolation.

### 2. Finish product features not yet delivered

- Add persistent notes, flashcards, and conversations where required by the
  original plan; persistent quiz attempt history is implemented.
- Expand assessments beyond MCQ and true/false; add broader exam simulation and
  cross-attempt/topic mastery evidence.
- Evaluate and implement FSRS or knowledge graphs if still required; current
  review scheduling is simpler spaced repetition, not FSRS.
- Persist Atlas proposals across browser tabs/devices; current proposal recovery
  is scoped to the same browser tab.
- Complete all requested Atlas modes and continue validating roadmap-aware tutor
  context and retrieval quality.
- Complete semantic cross-course library search, annotations, organization,
  and export workflows beyond existing resource search and PDF generation.
- Build creative/technical career and project workflows with evaluated
  outcomes, and address anti-farming gamification.
- Complete the broader onboarding, provider/model routing and discovery,
  resumable generation, and product redesign requirements from the original
  plan.

### 3. Complete live quality and release acceptance

- With Supabase configured, verify authenticated dashboard, roadmap, lesson,
  password-toggle, quiz persistence, notification, and PDF flows in a hydrated
  browser. Local authenticated UI review is currently blocked by missing local
  Supabase URL/key configuration.
- Verify browser notification delivery across supported browsers and document
  lifecycle limits; permission-state messaging alone does not prove delivery.
- Run keyboard/screen-reader and WCAG 2.2 AA checks, review mobile layouts
  visually, and measure real performance on target devices.
- Review authorization and RLS across all private paths, upload/external-resource
  handling, rate limits, offline behavior, and hosting-specific constraints.
- Run live AI/search provider tests only with explicitly configured credentials
  and quota; current provider tests use mocked responses.
- Complete integration/end-to-end tests and verify production data preservation
  and deployment compatibility before release.

## Known validation limits

- The repository has no ESLint configuration, so ESLint has not been run.
- Local tests, type checks, and builds do not deploy migrations or validate a
  live Supabase project, real provider behavior, cross-user RLS, or browser
  notification delivery.
- The original plan is not complete until the remaining product work and
  environment-dependent acceptance checks above are done.
