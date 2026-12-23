# StudyMap AI

Build a daily study plan from a syllabus or learning goal. Follow topic videos and readings, track sessions, and revisit weak topics through spaced review.

## Current features

- AI-generated course outlines, topic readings, optional video and web search, and quick quizzes.
- Roadmap textbooks from curated links and the Open Textbook Library, plus a downloadable study guide for the complete plan.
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

## AI providers

Learners can connect their own provider key from the Atlas API-key dialog:

- NVIDIA NIM (recommended for free-tier availability where the account permits it)
- Groq
- Google Gemini
- OpenRouter
- Mistral AI
- Cerebras

GitHub Models was retired by GitHub on July 30, 2026 and is not available through this application. It must not be presented as a selectable provider. Additional reviewed OpenAI-compatible providers can be added as server adapters.

Provider availability and free-tier limits change. The application does not assume that a provider or model is free and does not switch to a paid model without explicit user consent. Provider credentials are encrypted server-side and bound to the authenticated account and provider.

Server environment variables for provider fallback include `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY`, `CEREBRAS_API_KEY`, `NVIDIA_API_KEY` or `NVIDIA_NIM_API_KEY`, and existing provider-specific search settings. Values may contain multiple comma-separated keys for provider rotation.

## Tests

Run `node tests/launch.mjs` for reminder, manifest, icon and isolation checks. The other scripts under `tests/` cover roadmap generation, reviews, resources, Atlas rendering and dashboard behavior.

## Resource settings

Open Resource settings on a skill plan, exam plan or existing roadmap. Search uses separate credentials from Atlas. Choose Tavily, Brave Search, Exa, Serper or Firecrawl for web search. You can keep multiple encrypted keys on this browser and select one active web service. The optional YouTube Data API v3 connection takes priority for videos.

Course titles go to the open textbook catalog for uncatalogued subjects. Search providers receive relevant subject and topic names as lessons load. Provider quotas and fees may apply. Missing matches fall back to study materials. A generated study guide is separate from an external textbook.

Run `node tests/resource-library.mjs` to check provider response handling, account isolation, saved provider selection and film resources without real credentials.
