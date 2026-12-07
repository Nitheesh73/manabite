# Progress (updated 2026-12-07)
## Done (P0)
- Backend: schema, forced RLS, RPCs (groups, invites, restaurants, chat, polls, search, export/delete), storage, US/India reference data, dev seed.
- App: theme + UI kit, auth (email OTP, Google, Apple), onboarding, create/join group, home, explore with country→state→city filters, add place (maps link paste, duplicate warning), add dish, place detail with "What should I order here?", dish detail, half-star reviews, comments, reactions, photos, favorites, search, profile + US tile map, member profiles, realtime group chat (outbox retries, replies, reactions, edit/delete/pin), report/block, group admin, account export/delete, legal screens, share card.
- Tooling: CI workflow, EAS profiles, offline query cache.
## Verified
- Backend tests 24/24, Jest 21/21, tsc clean, lint 0 errors, iOS + Android bundles export.
## Not yet verified / gaps
- Never run on a simulator or device. No E2E (Maestro) tests.
- No map view, no share-into-app intent. Stats visibility is display-only.
- P1 (polls UI, roulette, notifications, Telugu UI polish, Taste of Home) not started.
## Blocked on Alpha
- GitHub repo, Supabase project, Apple/Google credentials, support email, final bundle ID.
