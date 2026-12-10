# Decisions
1. **Modular monolith on Supabase.** Postgres + RLS is the authorization boundary; no custom API server.
2. **Canonical vs group data.** `restaurants` = place facts; readable only by groups that saved it (or its creator). Everything social (`group_restaurants`, dishes, reviews, chat, collections) carries `group_id`. Provider place IDs let groups share a canonical row without exposing each other's activity.
3. **Server-derived ownership.** BEFORE triggers set `group_id` from the parent and author from `auth.uid()`; update triggers freeze immutable columns. Clients cannot forge them.
4. **One review per user per restaurant/dish** (unique). Edits update in place, so averages never double count. Aggregates are `security_invoker` views.
5. **Invites.** 10-char codes from an unambiguous alphabet, SHA-256 hashed at rest, expiry ≤ 30 days, max uses, approval on by default, rate-limited, generic error for all invalid states.
6. **Chat writes via RPC** (`send_message`) with client UUID idempotency (`unique(sender_id, client_id)`) for safe retries. Delete = tombstone (body erased).
7. **Profiles.** `profiles` table is self-only; group-mates read `member_profiles` view, which hides details for private profiles and never exposes birthday.
8. **Media.** Private buckets, path `{group}/{user}/{uuid}.ext`, image MIME only, 10 MB (avatars 5 MB), signed URLs.
9. **Search.** Structured Postgres search (pg_trgm + Telugu/transliteration synonym table + "in <city>" detection). No paid AI. Interface (`search_group`) can later be backed by NL search.
10. **Location.** countries → regions → cities (unique per region, so same-name cities across states stay distinct). Neighborhood/ZIP on the restaurant. US default, miles, USD.
11. **Account deletion** = `delete_my_account` RPC (owner must transfer groups with other members first); message text erased, personal content cascades.
12. Local dev pulls Supabase images from Docker Hub (`SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`) because ECR is blocked in this sandbox.
13. Poll votes are visible to the whole group (it is a group decision). Votes only go through vote_poll/unvote_poll RPCs so single-choice is enforced server-side; create_poll posts the poll into chat atomically.
14. **Notifications.** In-app rows are created by DB triggers/RPCs; one BEFORE INSERT gate drops them if the recipient disabled the type, blocked the actor, or left the group. Push is sent by an Edge Function (Expo Push API, free) from a DB webhook. Previews are off by default; review text is never in a push. Clients may only update `read_at`.
15. **Repo & CI.** Private GitHub `Nitheesh73/manabite`, `main` must stay green (CI: tsc, lint, jest, backend tests). Untested work goes on `wip/*` branches.
16. **Games are server-refereed.** Rules run in plpgsql RPCs; decks/hands/dice live in `private.game_secrets` (no client access), so nobody can peek at cards via the API. Each move carries the table `version` (stale taps rejected). Original food-themed games only, no trademarked names or art.
