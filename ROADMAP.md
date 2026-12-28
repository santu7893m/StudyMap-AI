# StudyMap AI implementation roadmap

Work is delivered sprint by sprint. A checkbox is complete only after the
listed behavior is implemented and its relevant checks pass.

## Sprint 1 — Roadmap generation and resources

- [x] Audit roadmap generation, resource discovery, persistence, and current regression tests.
- [x] Reject search-result pages as educational resources and textbook picks.
- [x] Require search candidates to match the requested topic before ranking them.
- [x] Keep broad course-overview links separate from topic-specific resource coverage.
- [x] Reject repeated skill-outline concepts and known generic/overlong exercises.
- [x] Exercise skill-outline generation against 15 unrelated subjects.
- [x] Preserve the existing database-first save/reopen behavior without triggering generation on reopen.
- [x] Run focused and full regression tests, TypeScript, and production build.
- [ ] Run lint (blocked: no ESLint configuration exists in this workspace).
- [ ] Verify prerequisite ordering and schedule realism with real-provider curricula; local fixtures cannot establish educational quality.
- [ ] Verify generation-job recovery and duplicate-request behavior across refreshes and concurrent retries.

Acceptance criteria:

- Search-result URLs are never returned or saved as direct readings or textbooks.
- A course overview or reused review link cannot increment topic-specific resource coverage.
- An unresolved exact match stays visibly incomplete; a labeled broader resource may be saved but cannot count as topic-specific coverage.
- Generation waits for discovery to finish and requires usable direct links before saving.
- AI/provider failures do not save a generic roadmap.
- Reopening a saved roadmap uses persisted content and does not trigger AI generation or paid discovery.

## Sprint 2 — Provider integrations and document generation

- [x] Audit provider key handling, provider selection, cost visibility, and saved document generation.
- [x] Persist provider/model and provider-reported input/output token counts for generated topic-document jobs.
- [x] Show actual token counts after generation; report unavailable usage and cost honestly.
- [ ] Apply `20261226080000_generation_job_usage.sql` to the target Supabase project before deploying this change.
- [x] Test provider failures and saved-document reuse.

Acceptance criteria:

- Saved topic documents are reused without another AI request unless the user explicitly regenerates them.
- Token counts are stored only when reported by the provider; unknown values remain null.
- Provider cost is not estimated or displayed without known pricing.

## Sprint 3 — Dashboard and roadmap workspace

- [ ] Audit dashboard, roadmap workspace, and lesson-page usability.
- [x] Remove inert Profile and Settings menu items until those screens are implemented.
- [x] Show a retryable roadmap-load error instead of a misleading empty state.
- [x] Label dashboard roadmap search and show focus on section navigation.
- [x] Expose dashboard roadmap progress meters to assistive technology.
- [x] Give dashboard study analytics accessible chart and progress semantics.
- [x] Show a clear, recoverable state when roadmap search has no matches.
- [x] Make the desktop Atlas splitter keyboard-operable and expose its current size.
- [x] Give lesson-page Atlas drawers dialog semantics and managed focus.
- [x] Name embedded learning videos and expose viewing progress accessibly.
- [x] Manage focus and Escape dismissal in the full-screen document reader.
- [x] Use dynamic viewport sizing for the lesson workspace on mobile.
- [x] Make lesson resource tabs accessible with keyboard navigation.
- [x] Show clear keyboard focus on lesson navigation and action controls.
- [x] Respect system reduced-motion preferences for animated UI.
- [ ] Implement responsive, accessible improvements without replacing StudyMap AI's identity.
- [x] Verify reduced-motion CSS behavior with browser preference emulation.
- [ ] Verify keyboard navigation, Framer Motion behavior in-browser, and full mobile workspace layouts.

## Sprint 4 — Atlas, adaptive learning, and assessments

- [x] Bound Atlas chat history to recent messages and preserve prompt order.
- [x] Test history bounds, order, edit cutoff, and query failures.
- [x] Surface Atlas retrieval-cache errors and test citation/cache behavior.
- [x] Add owner-scoped Atlas memory persistence and accessible, retryable
  memory controls with safe database errors.
- [x] Test Atlas memory owner scoping, context limits, and safe failures; run
  the local regression suite, TypeScript check, and production build.
- [x] Preview Atlas plan proposals and require confirmation before an
  owner-scoped, stale-plan-checked update is applied.
- [x] Test proposal summaries, conditional application, stale proposals, and
  safe database errors; pass local regression, typecheck, and build.
- [x] Restore proposals across refresh/navigation in the same tab and test
  stored-payload validation and cleanup.
- [x] Report unavailable Atlas study context honestly instead of implying no
  activity or zero statistics; test missing and failed data queries.
- [x] Count due reviews left outside an exam window as remaining work and test
  the exam-day cutoff case.
- [x] Persist quiz attempts with server-calculated scores, owner-scoped access,
  idempotent retries, and recent-attempt history.
- [x] Test scoring and invalid answers, attempt persistence/RLS invariants, and
  pass the local regression suite, TypeScript check, and production build.
- [ ] Persist pending proposals across browser tabs/devices.
- [ ] Audit tutoring context, mastery evidence, assessments, and persistence.
- [ ] Implement focused improvements with owner-scoped access and measurable evidence.
- [x] Validate quiz mastery against recorded attempt evidence and missed-day
  carry-forward in adaptive schedule reports.
- [ ] Expand beyond MCQ/true-false formats and add cross-attempt mastery trends.

## Sprint 5 — Analytics, calendar, library, and career features

- [x] Audit recorded learning activity and show unavailable analytics distinctly
  from empty activity.
- [x] Test recorded-session aggregation, invalid/future rows, calendar export,
  and reminder boundaries.
- [x] Add cross-roadmap title/topic search and notification permission-state reporting.
- [ ] Complete browser notification delivery verification and external annotation/export features.

## Sprint 6 — Security, performance, accessibility, and release quality

- [x] Make sign-in and sign-up password visibility controls keyboard-accessible and clearly labeled.
- [x] Review account deletion, owner-scoped RLS migrations, private roadmap PDF
  storage policies, and add account/PDF cleanup coverage.
- [ ] Complete multi-user RLS verification and upload/rate-limit acceptance checks.
- [x] Add a global keyboard skip link, reduced-motion CSS/Framer support, and
  focusable dashboard/roadmap main landmarks.
- [ ] Complete browser accessibility and performance measurements, multi-user
  RLS verification, and upload/rate-limit acceptance checks.
- [x] Run local regressions, type checks, production build, and a release-check
  test covering migration order and required Supabase server bindings.
