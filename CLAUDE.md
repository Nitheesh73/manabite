# ManaBite — engineering instructions
Private friends-group food memory app. Expo SDK 58 (RN 0.88, React 19.3, Expo Router) + Supabase.

## Layout
- `app/` Expo app. Routes in `app/src/app/`; non-route code in `app/src/{components,features,lib,theme,i18n}`.
- `supabase/migrations/` versioned SQL (schema, RLS, RPCs, storage, reference data). `supabase/seed.sql` = dev-only data.
- `supabase/tests/*.test.mjs` backend authorization tests (real local stack).
- Knowledge files: CLAUDE.md, PLAN.md, PROGRESS.md, DECISIONS.md. Keep them short; update in place.

## Rules
- Read PROGRESS.md first, then only the files the next task needs.
- Install packages with `EXPO_OFFLINE=1 npx expo install <pkg>` (api.expo.dev is blocked by the sandbox proxy).
- All group-scoped writes: group_id and author are derived server-side (triggers). Never trust client-sent group_id/user_id.
- Multi-row or privileged operations go through RPCs in `supabase/migrations/*_rpcs.sql`.
- Never ship the service-role key in the app. App uses only EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY.
- Authorization/data-leak failures are release blockers. Add a test in `supabase/tests/` for every new policy/RPC.
- Git: private repo `Nitheesh73/manabite`. Pushing to it is approved; keep `main` green, put untested work on `wip/*`. Ask Alpha before PRs elsewhere, paid services, store releases, or new accounts.
- Never commit secrets or real personal data. Seed data is fictional (`@example.com`).
- Token budget: read only what the task needs; single agent; targeted tests while building, full suite at milestones; milestone reports < 100 words (Completed / Tests / Remaining / Blockers / Next).

## Commands
- Local backend: `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io npx supabase start -x studio,imgproxy,vector,logflare,supavisor,edge-runtime,postgres-meta,mailpit` (needs `dockerd`; if it died: `sudo rm -f /var/run/docker.pid` then start `dockerd` in the background; retry `supabase start` once if the DB health check times out)
- Backend tests: `npx supabase db reset && node --test --test-concurrency=1 supabase/tests/rls.test.mjs supabase/tests/privacy.test.mjs supabase/tests/dm.test.mjs supabase/tests/games.test.mjs`
- App: `cd app && npx tsc --noEmit && npx expo lint && npx jest`
