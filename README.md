# StudyMap AI

Build a daily study plan from a syllabus or learning goal. Follow topic videos and readings, track sessions, and revisit weak topics through spaced review.

## Current features

- AI-generated course outlines, topic readings, optional video and web search, and quick quizzes.
- Adaptive study sessions, weekly reports, resource replacement and ratings.
- Installable app with a network-free offline notice. Private API responses and study records stay out of the service worker cache.
- Optional daily reminders while the app is open. Calendar export creates a separate daily event with an alert.

- Survival Mode splits the final one to three days into recall, timed practice and corrections. Starter plans prioritize matching focus topics and weak areas.
- Atlas supports English, Hindi, Hinglish, Telugu and Tamil. Choose a language for tutor replies and offline self-checks.
- The Progress tab counts new plans, plans with a logged session, and return study days over the past 30 UTC days.

## Local setup

1. Use Node.js 24 and run `npm install`.
2. Create a separate Supabase project and apply the SQL files in `supabase/migrations` in filename order. Configure authentication and local redirect URLs.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in an ignored `.env.local`. For Google sign-in configure your own Lovable-compatible `VITE_AUTH_BROKER_URL`. Replace example.org in metadata and update contact information before publishing.
4. Set `STUDY_CREDENTIAL_SECRET` on your server to a unique random 32-byte value encoded as 64 lowercase hexadecimal characters. Use a secret manager and keep this value stable. Rotating it makes saved browser connections unreadable.
5. Run `npm run dev`. Use `npx tsc --noEmit` and `npm run build` for production checks. Serve the application at the origin root over HTTPS for installation and service worker support.

Without an AI provider, the app uses starter plans and self-checks. For AI features, configure a supported provider from `src/lib/ai-gateway.server.ts` in your server environment. Keep service-role and provider credentials server-side. Never prefix private credentials with VITE_.

## Tests

Run `node tests/launch.mjs` for reminder, manifest, icon and isolation checks. The other scripts under `tests/` cover roadmap generation, reviews, resources, Atlas rendering and dashboard behavior.
