# ManaBite

Private, invite-only food memory app for a friends group (iOS and Android). Expo SDK 58 + Supabase.

## Run locally
1. Start Docker, then the backend: `npx supabase start` (see CLAUDE.md for the trimmed service list) and `npx supabase db reset` (applies migrations and dev seed data).
2. `cd app && cp .env.example .env.local` and fill in `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` from `npx supabase status`.
3. `npm install && npx expo start`. Dev seed users: `ravi@example.com`, `sravani@example.com`, `kiran@example.com` (password `manabite-dev-only`, local only).

## Tests
- App: `cd app && npx tsc --noEmit && npx expo lint && npx jest`
- Backend authorization: `npx supabase db reset && node --test supabase/tests/rls.test.mjs`
- CI runs both on every PR (`.github/workflows/ci.yml`).

## Security model
- Row-level security is forced on every table; anonymous access is revoked. Group IDs and authors are set by the server, never by the client.
- The app only holds the public anon key. The service-role key is never shipped.
- Invite codes are stored hashed, expire, can be revoked, and are rate-limited.
- Photos live in private buckets and are served through short-lived signed URLs.
- Chat is protected by RLS and TLS. It is **not** end-to-end encrypted.
- No analytics SDK is included. Private chat and review content must never be sent to analytics.

## Deployment (needs owner approval at every step)
1. Create a Supabase project, run `npx supabase link` and `npx supabase db push`. Do not run `seed.sql` in production.
2. Enable the Email, Apple and Google auth providers and set the redirect URL `manabite://auth/callback`.
3. `eas init`, then `eas build --profile preview` for internal testers, and `--profile production` for the stores.
4. Before store submission: final bundle ID, privacy policy URL, support email, App Privacy / Data Safety forms (see `docs/legal/`).
