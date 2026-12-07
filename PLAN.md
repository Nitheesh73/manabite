# Plan
## P0 (in order; → = depends on)
1. Backend schema, RLS, RPCs, storage, reference data, tests ✅
2. App foundation: theme tokens, fonts, i18n, Supabase client (SecureStore session), Query client, router shell (5 tabs) → 1
3. Auth: email OTP, Google, Apple; onboarding; create/join group with invite code → 2
4. Restaurants: add (manual + maps link paste), duplicate warning, list/filter by country→state→city, detail with "What should I order here?" → 3
5. Dishes + restaurant/dish ratings (half stars, dimensions), comments, food reactions, photos (compress + upload) → 4
6. Search screen (RPC), recent searches; favorites/wishlist → 4
7. Profiles (customization, avatars, titles, stats) → 3
8. Group chat (realtime, pagination, retries, replies, reactions, share restaurant, edit/delete/pin) → 3
9. Moderation (report, block, admin delete), group admin (invites, approvals, roles, transfer, leave), account delete/export → 3
10. App unit tests, CI (lint, types, jest, backend tests), EAS profiles, store docs
## P1
Em Tindam? polls + roulette (schema ready), collections UI, visit timeline, offline cache/queue (expo-sqlite), Telugu UI, push notifications (edge function), Taste of Home.
## P2
Food Wrapped, compatibility, achievements, AI features.
