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
2. `npx supabase db push --remote` (done 2026-12-07, all 7 migrations applied). Never run `seed.sql` in production. Every table has RLS enabled in the migrations.
3. Dashboard → Authentication:
   - URL Configuration → add redirects `manabite://auth/callback`, `manabite-preview://auth/callback`, `manabite-dev://auth/callback`.
   - Email → edit the **Magic Link** (and **Confirm signup**) templates so the body contains `{{ .Token }}` (the 6 to 8 digit code the app accepts); the default template only has a link. OTP length 6 to 8 both work.
   - Supabase's built-in email is capped at a few emails per hour. For real use set free custom SMTP (Dashboard → Authentication → SMTP): e.g. Brevo (300/day free) or Gmail app password.
   - Enable Apple and Google only once those developer accounts exist.
4. Push: `npx supabase functions deploy push --no-verify-jwt`, `npx supabase secrets set PUSH_WEBHOOK_SECRET=<random>`, then Dashboard → Database → Webhooks: INSERT on `public.notifications` → function `push` with header `x-webhook-secret`.
5. App env: the project URL and publishable key (public by design, safe in the app bundle) are already in `app/eas.json` for preview and production. Never add the secret / service-role key. Set `EXPO_PUBLIC_SUPPORT_EMAIL` the same way once chosen.
6. `npx eas login && npx eas init`, then `npx eas build --profile preview`.
