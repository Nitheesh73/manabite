# Progress (checkpoint 2026-12-08, evening)
Release gates and evidence: RELEASE_READINESS.md. Not production-ready. Migration 10 is on the live DB. Migration 11 (direct messages) applied to the live DB 2026-12-08; group chat flow re-passed after. Migration 12 (32,109 US Census places in cities; generator supabase/scripts/us-places.mjs) applied 2026-12-08.
## Launch QA (2026-12-10)
- Web export + local Supabase, Playwright at 390/820/1440 px, light and dark, 33 routes: no page errors. Flows clicked through: email sign-up (OTP via admin API), invite link while signed out, onboarding, group chat, 1:1 chat, share picker, polls, add place, dish rating, Back keeps Explore search.
- Fixed: name prompt nagged members whose name matched their email prefix; new members landed on a bare invite-code form (now Welcome; invite links survive sign-in, lib/pendingInvite.ts); Join asks the name; onboarding has "Join my friends' group"; Enter sends chat on laptops (lib/enterToSend.ts) and a click opens the reply/react menu; polls with two branches of one chain failed (duplicate label); duplicate buttons after saving a place; FoodArt pin covered the monogram.
- Not verifiable here: live site, maps (unpkg/OpenFreeMap blocked in sandbox), real OTP emails, iPhone Safari.
## Game night (2026-12-10)
- Live group games at /games (Home quick action + Fun corner): Masala Match (colour/number shedding, 2-6), Chili Bomb (draw-and-dodge, 2-5), Dosa Dash (dice race, 2-4). Original names/art.
- Server is referee: migration 13 (`games` table + `private.game_secrets`, RPCs game_create/join/start/leave/cancel/hand/act). Hands, pot and dice never reach other clients. Idle turns can be hurried after 60 s.
- Tests: supabase/tests/games.test.mjs (privacy + bots play full games), lib/__tests__/games.test.ts. Browser-checked with 3 local players. NOT on the live DB yet: needs `supabase db push` before the web deploy.
## Phone sign-in (2026-12-09)
- Email or phone sign-in, both linkable in Settings > Account (components/auth/SignInMethods.tsx, lib/phone.ts). SMS via Auth Send SMS hook -> edge function send-sms -> SMS Gateway for Android on Alpha's phone (free). Setup: supabase/functions/send-sms/README.md. Phone UI is hidden until the Phone provider is on.
- Map uses MapLibre + OpenFreeMap (keyless); OSM tile servers block app use.
## Brand (2026-12-09)
- New Bittu logo (glossy 3D-style biryani bowl, big shiny eyes). One source: app/src/components/brand/bittuArt.ts. Regenerate icons, PWA icons, splash and README art: `NODE_PATH=$(npm root -g) node scripts/brand/bittu.mjs`. Web has an HTML splash (public/index.html) while JS loads.
## Web (2026-12-08)
- Live at https://manabite.pages.dev (Cloudflare Pages project "manabite", free; account manabite.app@gmail.com). /privacy /terms /guidelines /delete-account are public. Redeploy: `cd app && npm run deploy`. Old address manabite.manabite.workers.dev still up with the 2026-12-09 build (redirect not set up).
## Emulator round 2 (2026-12-08 morning)
- Maestro 02-06 pass on the emulator (signed-in account, "Maestro Test" group). 01 and 07 need a throwaway account (codes can't reach @example.com). Flow fixes: hideKeyboard + scroll to buttons, pick a city, regex for emoji-prefixed text.
- Frame stats (gfxinfo, 12 swipes): Home 12.7% janky p90 28 ms, Explore 12.8% p90 24 ms; emulator baseline (system Settings) 7.6% p90 27 ms. Intro incl. cold start 17% p90 65 ms.
- Intro v2 (3.6 s after JS loads): glow, Bittu bowl squash-bounce, 11 ingredients, toss, blink/blush, curry-leaf steam, letter-by-letter wordmark + star, tagline. Tap to skip; off with reduced motion.
- Fun corner (build 530bf405 from main @ 7a69fb7): all 6 screens open with no JS errors; Bill Settle math, Movie snacks and Amma's Kitchen match checked by hand. Eat near me shows the friendly "servers busy" error: at test time every public Overpass server was down (502/504, private.coffee returning a DB error page), not an app bug.
- Rise: staggered card entrance (first 8) on Home/Explore. Eat near me: Overpass fallback servers (overpass-api.de timed out), friendly location/server errors. Italic empty-state quip was clipped on Android.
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

## Delight round 3 (2026-12-08)
- Contacts invite, Eat near me (OSM), PWA (docs/WEB_PWA.md), Fun corner (`app/fun/*`, logic `lib/fun.ts`): Amma's Kitchen Match, Biryani Battle (creates a poll), Food Passport (real Indian-cuisine visits only), Movie-night pairing, Bill Settle (no payments).
- Verified: jest 88/88, tsc + lint clean, web export boots. Not verified: any of these on a device; Overpass/Klipy live calls.
- Fun-corner data is read-only from existing tables (no new migration).
