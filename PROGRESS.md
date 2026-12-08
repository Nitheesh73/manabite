# Progress (checkpoint 2026-12-08, evening)
Release gates and evidence: RELEASE_READINESS.md. Not production-ready. Migration 10 (privacy enforcement) must be pushed: `npx supabase db push --remote`.
## Emulator check (2026-12-08 night, Windows PC, AVD Medium_Phone_API_37.0)
- EAS preview build installs and runs without Metro; no JS errors or crashes in logcat. Cold start 3.3 s, 129 MB PSS (host RAM nearly exhausted).
- Klipy key present in EAS preview env and in the bundle. Bundle has no service-role/secret key (the `sb_secret_` string is a supabase-js literal).
- Fixed on device: chat opens at latest message, Android keyboard covered chat box/forms (edge-to-edge; lib/useKeyboardInset.ts), clipped big emoji, badge names breaking mid-word. Added salad-bowl launch intro (components/motion/SaladIntro.tsx), real splash icon, FoodArt placeholders instead of emoji.
## V2 (2026-12-08, from S25 testing; none of it run on a device yet)
- Fixes: maps short-link/share-text import (lib/mapsLink.ts), safe-area on restaurant/dish pages, pluralization, display name never the email prefix (NamePrompt, onboarding requires name), review avatar initial, chat list no longer inverted (mirrored text on Android), Explore empty-state clears category.
- Design: tokens per V2 brief (contrast checked), tinted selected chips, themed Alert/toast (components/ui/Dialog.tsx; Alert is a drop-in), mascot, quick actions, empty-city Home state.
- Explore: search box, Places/Dishes, scopes (city/nearby radius/state/all), 6 sorts (lib/explore.ts, tested), persisted filters, clear filters, all-categories sheet.
- Add Place: quick save (name or link, city, cuisine, status, note), details behind More. No visit is created unless "Already visited". Added-by labels on cards/dishes/detail. Add dish: quick add + "Save & add another".
- Groups: switcher on Home/Chat, create group in Settings. Group call: Jitsi room per group (lib/call.ts). GIFs not done (needs free Klipy key).
- Tests: backend 33/33 incl. hosted-parity run (scripts/test-backend-hosted.sh, in CI), Jest 60, tsc/lint clean. On-device list: docs/DEVICE_TEST_CHECKLIST.md.
## Earlier checkpoint 2026-12-07
## Done
- P0 complete (see PLAN.md).
- P1: Collections UI (/collections, /collection/[id], picker from restaurant/dish).
- P1: Visit timeline (/timeline, Profile → Food journey).
- P1: Offline review queue (features/reviews/queue.ts, sync.ts); queued reviews show a notice; cleared on sign-out.
- P1: Telugu te.ts complete for all en keys with coverage test; many screens still use hardcoded English.
- P1: Taste of Home Home section.
- P1: Telugu for newer screens, Map (/map, unverified), deep-link share prefill. P2: Food Wrapped, taste compatibility.
- P2: Achievements badges; Telugu for auth/onboarding/appearance.
- QA pass 2026-12-07 (night): fixed vote race (migration 20261207000008, Alpha must `db push --remote`), realtime duplicate-channel crash (lib/realtime.ts), Android permissions (+POST_NOTIFICATIONS, -storage/overlay), notification channel, map safe-area. Added 6 backend hardening tests, realtime/osm/compat/wrapped/achievement unit tests. Maestro flows in .maestro/ (never run).
- P1: Em Tindam? polls (create from places or ideas, posted to chat, live voting in chat + full screen, close, winner with directions) and Food Roulette (filters, weighted fair pick, reduced-motion aware, hand-off to poll).
## In progress
- Notifications: migration `20261207000007_notifications.sql` on branch `wip/notifications`, NOT yet applied or tested (local Docker daemon stopped). No app code yet.
## Test results (main @ last CI run)
- Backend 25/25, Jest 29/29, tsc clean, lint 0 errors (3 known warnings), iOS + Android bundles export. GitHub CI green.
- Never run on a simulator or device. No E2E tests.
## Known gaps
- Never verified on device/emulator (no Android SDK here): map (Leaflet loads from unpkg), push, deep links, edge-to-edge layout, animations, performance. expo-doctor 18/20 (2 checks need network). npm audit: 20 moderate (expo tooling), 0 high/critical.
- Only reviews have an offline queue; other writes fail with a friendly message. Poll auto-close sends no result notification.
- No map view or share-into-app. Stats visibility is display-only. Polls past `closes_at` send no "result" notification (only explicit close does).
## Blockers (Alpha)
- Supabase project, Apple/Google credentials, EAS project ID, support email, final bundle ID.
## Exact next task
Waiting on Alpha: run `supabase link`/`db push` (README Deployment), paste anon key, support email, EAS init. Then: device test pass, achievements, Android map key. Supabase project ref dpjrsqemkhwmwxfqhijq (sandbox can't reach supabase.com).
