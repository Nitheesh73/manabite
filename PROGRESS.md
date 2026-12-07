# Progress (updated 2026-12-07)
## Done (P0)
- Backend: schema, forced RLS, RPCs (groups, invites, restaurants, chat, polls, search, export/delete), storage, US/India reference data, dev seed.
- App: theme + UI kit, auth (email OTP, Google, Apple), onboarding, create/join group, home, explore with country→state→city filters, add place (maps link paste, duplicate warning), add dish, place detail with "What should I order here?", dish detail, half-star reviews, comments, reactions, photos, favorites, search, profile + US tile map, member profiles, realtime group chat (outbox retries, replies, reactions, edit/delete/pin), report/block, group admin, account export/delete, legal screens, share card.
- Tooling: CI workflow, EAS profiles, offline query cache.
## Done (P1)
- Em Tindam? polls: create from saved places or own ideas, time presets, auto-close, posted into chat, live voting in chat and full screen, close + decided screen with directions.
- Food Roulette: city/cuisine/source filters, skip recent visits, weighted fair pick, slowing reel (instant with reduced motion), hand-off to a poll.
## Verified
- Backend tests 25/25, Jest 29/29, tsc clean, lint 0 errors, iOS + Android bundles export.
## Not yet verified / gaps
- Never run on a simulator or device. No E2E (Maestro) tests.
- No map view, no share-into-app intent. Stats visibility is display-only.
- P1 remaining: notifications, collections UI, visit timeline, Telugu UI polish, Taste of Home.
## Blocked on Alpha
- GitHub repo, Supabase project, Apple/Google credentials, support email, final bundle ID.
