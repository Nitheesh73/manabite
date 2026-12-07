# Plan
Full product brief: Alpha's first project-chat message (2026-12-07). All its requirements still apply.
## Platform focus
Android first (Alpha, 2026-12-07; test phone Samsung Galaxy S25 Ultra). iOS builds deferred until an Apple Developer account exists. Alpha: everything must be free/open source (no paid services). Android map = Leaflet + OpenStreetMap in a WebView (no key).
## P0 ✅ (done)
Backend + RLS, auth, groups/invites, US state/city filters, restaurants & dishes, search, ratings/comments, photos, favorites, profiles, group chat, design system, animations, moderation, account delete/export, unit + backend tests, CI, EAS profiles.
## P1 (in priority order)
1. Notifications ← NEXT. Branch `wip/notifications` has the migration (untested). Remaining: backend tests, `supabase/functions/push` (Expo Push API, quiet hours, previews off by default, drop DeviceNotRegistered tokens), app inbox + bell badge, tap-to-open routing, settings screen, contextual push opt-in, unregister on sign-out.
2. Collections UI (shared lists beyond favorites/wishlist).
3. Visit history timeline ✅ (/timeline: mine/group, grouped by month; logging already on restaurant page).
4. Offline write queue for reviews ✅ (persisted latest-wins upserts, flush on launch/reconnect/foreground). (chat outbox already exists).
5. Telugu UI completion ← NEXT (te.ts / tenglish.ts are partial; falls back to English).
6. Taste of Home ✅ (Home section from is_taste_of_home categories; Explore accepts ?category=). (categories already flagged `is_taste_of_home`).
7. Map view ✅ UNVERIFIED on device (iOS Apple Maps via expo-maps iOS 18+; Android Leaflet+OSM in WebView, tiles/Leaflet loaded from unpkg/OSM at runtime, sandbox blocked unpkg so never rendered). Share-into-app: `manabite://add/restaurant?url=` prefills; OS share target needs a native module + dev build (not done).
## P2
Food Wrapped ✅ (/wrapped), taste compatibility ✅ (member profile). Achievements ✅ (badges on profiles). Telugu: STOP, Alpha said no more Telugu UI work (2026-12-07); what exists stays, English is default. Still open: AI features (paid, skipped), native share target, 
## Release prerequisites (need Alpha)
Supabase project, Apple/Google sign-in credentials, EAS project, final bundle ID, support email, privacy-policy URL, device testing, Maestro E2E.
