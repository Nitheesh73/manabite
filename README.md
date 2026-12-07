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
Supabase project: `dpjrsqemkhwmwxfqhijq` (Free, us-east-2). The cloud sandbox cannot reach supabase.com, so run these on your own computer in this repo:
1. `npx supabase login`, then `npx supabase link --project-ref dpjrsqemkhwmwxfqhijq` (asks for the database password).
2. `npx supabase db push`. Never run `seed.sql` in production. Every table has RLS enabled in the migrations.
3. Dashboard → Authentication → URL Configuration: add redirect `manabite://auth/callback` (and the Expo dev URL while testing); enable Email, plus Apple and Google once those accounts exist.
4. Push: `npx supabase functions deploy push --no-verify-jwt`, `npx supabase secrets set PUSH_WEBHOOK_SECRET=<random>`, then Dashboard → Database → Webhooks: INSERT on `public.notifications` → function `push` with header `x-webhook-secret`.
5. App env (public values only, never the service-role key): `cd app && npx eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <publishable key> --environment preview --environment production --visibility sensitive` (the URL is already in `eas.json`), and `EXPO_PUBLIC_SUPPORT_EMAIL` the same way.
6. `npx eas login && npx eas init`, then `npx eas build --profile preview`.
