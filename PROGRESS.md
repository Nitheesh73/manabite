# Progress (checkpoint 2026-12-07)
## Done
- P0 complete (see PLAN.md).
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
`git switch wip/notifications`, start Docker + Supabase (CLAUDE.md), `npx supabase db reset`, add backend tests for the notification gate, triggers and register_device, then build the push Edge Function and app inbox (PLAN.md P1.1). Merge to main only when CI passes.
