# Progress (checkpoint 2026-12-07)
## Done
- P0 complete (see PLAN.md).
- P1: Collections UI (/collections, /collection/[id], picker from restaurant/dish).
- P1: Visit timeline (/timeline, Profile → Food journey).
- P1: Offline review queue (features/reviews/queue.ts, sync.ts); queued reviews show a notice; cleared on sign-out.
- P1: Telugu te.ts complete for all en keys with coverage test; many screens still use hardcoded English.
- P1: Taste of Home Home section.
- P1: Em Tindam? polls (create from places or ideas, posted to chat, live voting in chat + full screen, close, winner with directions) and Food Roulette (filters, weighted fair pick, reduced-motion aware, hand-off to poll).
## In progress
- Notifications: migration `20261207000007_notifications.sql` on branch `wip/notifications`, NOT yet applied or tested (local Docker daemon stopped). No app code yet.
## Test results (main @ last CI run)
- Backend 25/25, Jest 29/29, tsc clean, lint 0 errors (3 known warnings), iOS + Android bundles export. GitHub CI green.
- Never run on a simulator or device. No E2E tests.
## Known gaps
- No map view or share-into-app. Stats visibility is display-only. Polls past `closes_at` send no "result" notification (only explicit close does).
## Blockers (Alpha)
- Supabase project, Apple/Google credentials, EAS project ID, support email, final bundle ID.
## Exact next task
P1.7 Map view (expo-maps needs native dev build; check Expo SDK 58 docs) and share-into-app. Deploying push needs Alpha's Supabase project + EAS project ID.
