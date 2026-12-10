#!/usr/bin/env bash
# Run the backend tests the way the HOSTED Supabase project behaves: no default privileges for anon/authenticated.
# Local dev grants them automatically, which hid the "permission denied" bug. Here we strip them, then re-apply only
# what the migrations grant explicitly (the last migration that grants), so a missing GRANT fails the tests.
set -euo pipefail
cd "$(dirname "$0")/.."
${SUPABASE:-npx supabase} db reset
DB=$(docker ps --format '{{.Names}}' | grep -m1 '^supabase_db_')
psql_() { docker exec -i "$DB" psql -U "${PGUSER_:-postgres}" -d postgres -v ON_ERROR_STOP=1; }
psql_ <<'SQL'
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
SQL
PGUSER_=supabase_admin psql_ <<'SQL'
alter default privileges for role supabase_admin in schema public revoke all on tables from anon, authenticated;
alter default privileges for role supabase_admin in schema public revoke all on functions from anon, authenticated;
alter default privileges for role supabase_admin in schema public revoke all on sequences from anon, authenticated;
SQL
# Re-apply the explicit grants exactly as the migration states them.
psql_ < supabase/migrations/20261207000009_explicit_grants.sql
# Migration 9's blanket grant was applied once on the hosted project, before later tables existed. Tables added later get only
# the grants their own migration states, so restate those here (keep in sync when a migration restricts a new table).
psql_ <<'SQL'
revoke insert, update, delete on public.direct_messages from authenticated;
revoke insert, update, delete, truncate on public.games from authenticated;
SQL
node --test --test-concurrency=1 supabase/tests/rls.test.mjs supabase/tests/privacy.test.mjs supabase/tests/dm.test.mjs supabase/tests/games.test.mjs
