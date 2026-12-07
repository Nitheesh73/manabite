-- ManaBite core schema
-- Design: canonical place data lives in public.restaurants; everything a group
-- creates (saved restaurants, dishes, reviews, chat, collections) is scoped by
-- group_id and protected by RLS that checks group membership.
-- All client writes that need multi-row consistency go through SECURITY DEFINER
-- RPCs in this file or 0002; direct table writes are limited by RLS.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists citext with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.group_role as enum ('owner', 'admin', 'member');
create type public.join_request_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.category_kind as enum ('cuisine', 'dish', 'tag');
create type public.diet_preference as enum ('vegetarian', 'eggetarian', 'non_vegetarian', 'vegan', 'no_preference');
create type public.profile_visibility as enum ('group', 'private');
create type public.collection_visibility as enum ('private', 'group');
create type public.message_kind as enum ('text', 'image', 'restaurant', 'dish', 'poll', 'system');
create type public.reaction_target as enum ('restaurant_review', 'dish_review', 'dish', 'group_restaurant', 'review_comment');
create type public.food_reaction as enum (
  'helpful', 'fire', 'drool', 'spicy', 'heart', 'paisa_vasool', 'yum', 'meh',
  'never_again', 'biryani_approved', 'home'
);
create type public.report_target as enum ('message', 'restaurant_review', 'dish_review', 'review_comment', 'profile', 'dish', 'group_restaurant', 'attachment');
create type public.report_reason as enum ('spam', 'harassment', 'hate', 'sexual', 'violence', 'misinformation', 'privacy', 'other');
create type public.report_status as enum ('open', 'actioned', 'dismissed');
create type public.spice_feel as enum ('too_mild', 'just_right', 'too_spicy');
create type public.review_kind as enum ('restaurant', 'dish');

-- ---------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------
create or replace function private.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Normalizes free text for duplicate detection and search: lower-case,
-- accents removed, punctuation collapsed. Immutable wrapper so it can be used
-- in generated columns / indexes.
create or replace function public.normalize_text(t text) returns text
language sql immutable parallel safe as $$
  select btrim(regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(t, ''))),
                             '[^[:alnum:][:space:]ఀ-౿]+', ' ', 'g'))
$$;

-- ---------------------------------------------------------------------------
-- Rate limiting (fixed window, per key)
-- ---------------------------------------------------------------------------
create table private.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);

create or replace function private.check_rate_limit(p_key text, p_max integer, p_window interval)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / extract(epoch from p_window)) * extract(epoch from p_window));
  v_hits integer;
begin
  insert into private.rate_limits as r (key, window_start, hits) values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  if v_hits > p_max then
    raise exception 'Rate limit exceeded' using errcode = 'P0429', hint = 'Please wait a moment and try again.';
  end if;
  -- opportunistic cleanup
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Locations (shared reference data)
-- ---------------------------------------------------------------------------
create table public.countries (
  code char(2) primary key check (code ~ '^[A-Z]{2}$'),
  name text not null,
  currency char(3) not null,
  distance_unit text not null default 'km' check (distance_unit in ('km', 'mi')),
  sort_order integer not null default 100
);

create table public.regions (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references public.countries(code),
  code text not null,
  name text not null,
  kind text not null default 'state',
  unique (country_code, code)
);

create table public.cities (
  id uuid primary key default gen_random_uuid(),
  region_id uuid not null references public.regions(id),
  name text not null check (char_length(name) between 1 and 120),
  name_normalized text generated always as (public.normalize_text(name)) stored,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  timezone text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (region_id, name_normalized)
);
create index cities_name_trgm on public.cities using gin (name_normalized extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username extensions.citext unique check (username ~ '^[A-Za-z0-9_\.]{3,24}$'),
  display_name text not null default 'Foodie' check (char_length(display_name) between 1 and 50),
  bio text check (char_length(bio) <= 280),
  avatar_path text,
  avatar_preset text check (avatar_preset in ('biryani','dosa','chai','mirchi_bajji','pizza','burger','dessert','idli','mandi','ice_cream')),
  cover_path text,
  accent_color text not null default 'chili' check (accent_color in ('chili','turmeric','curry_leaf','tamarind','mango','cardamom','plum','ocean')),
  favorite_emoji text check (char_length(favorite_emoji) <= 16),
  food_title text check (char_length(food_title) <= 40),
  current_city_id uuid references public.cities(id) on delete set null,
  hometown text check (char_length(hometown) <= 80),
  favorite_cuisines text[] not null default '{}' check (cardinality(favorite_cuisines) <= 20),
  favorite_dishes text[] not null default '{}' check (cardinality(favorite_dishes) <= 20),
  diet_preference public.diet_preference not null default 'no_preference',
  spice_tolerance smallint check (spice_tolerance between 0 and 5),
  birthday date check (birthday < current_date),
  visibility public.profile_visibility not null default 'group',
  stats_visibility jsonb not null default '{"visits":true,"reviews":true,"map":true,"achievements":true}',
  preferences jsonb not null default '{}',
  notification_settings jsonb not null default '{"messages":true,"mentions":true,"replies":true,"recommendations":true,"polls":true,"invitations":true,"show_previews":false,"quiet_hours":null}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- Auto-create a profile when an auth user is created.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(left(new.raw_user_meta_data ->> 'full_name', 50), ''),
                           nullif(left(split_part(coalesce(new.email, ''), '@', 1), 50), ''),
                           'Foodie'))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Groups & membership
-- ---------------------------------------------------------------------------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  description text check (char_length(description) <= 280),
  avatar_path text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger groups_updated_at before update on public.groups
  for each row execute function private.set_updated_at();

create table public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.group_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create unique index group_members_one_owner on public.group_members (group_id) where role = 'owner';
create index group_members_user on public.group_members (user_id);

-- Membership helpers. SECURITY DEFINER so they can be used inside RLS policies
-- without recursive policy evaluation on group_members.
create or replace function public.is_group_member(p_group_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members m where m.group_id = p_group_id and m.user_id = auth.uid())
$$;

create or replace function public.group_role_of(p_group_id uuid) returns public.group_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.group_members m where m.group_id = p_group_id and m.user_id = auth.uid()
$$;

create or replace function public.is_group_admin(p_group_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.group_role_of(p_group_id) in ('owner', 'admin'), false)
$$;

create or replace function public.shares_group_with(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user_id = auth.uid() or exists (
    select 1 from public.group_members a join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = p_user_id)
$$;


create table public.group_invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  code_hash text not null unique,
  code_hint text not null, -- last 2 chars, for admins to tell invites apart
  created_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null,
  max_uses integer not null default 10 check (max_uses between 1 and 100),
  use_count integer not null default 0 check (use_count >= 0),
  requires_approval boolean not null default true,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at and expires_at <= created_at + interval '30 days')
);
create index group_invitations_group on public.group_invitations (group_id);

create table public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  invitation_id uuid references public.group_invitations(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  status public.join_request_status not null default 'pending',
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index group_join_requests_one_pending on public.group_join_requests (group_id, user_id) where status = 'pending';

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups(id) on delete cascade, -- null = built-in
  kind public.category_kind not null,
  slug text not null check (slug ~ '^[a-z0-9_]{2,40}$'),
  name text not null check (char_length(name) between 1 and 40),
  name_te text,
  emoji text,
  is_taste_of_home boolean not null default false,
  sort_order integer not null default 100,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index categories_builtin_slug on public.categories (kind, slug) where group_id is null;
create unique index categories_group_slug on public.categories (group_id, kind, slug) where group_id is not null;

-- ---------------------------------------------------------------------------
-- Restaurants: canonical places + group-owned saved records
-- ---------------------------------------------------------------------------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  branch_name text check (char_length(branch_name) <= 120),
  name_normalized text generated always as (public.normalize_text(name)) stored,
  country_code char(2) not null references public.countries(code),
  region_id uuid references public.regions(id),
  city_id uuid not null references public.cities(id),
  neighborhood text check (char_length(neighborhood) <= 120),
  address_line text check (char_length(address_line) <= 300),
  postal_code text check (char_length(postal_code) <= 16),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  phone text check (char_length(phone) <= 32),
  website text check (website is null or website ~* '^https?://'),
  maps_url text check (maps_url is null or maps_url ~* '^https?://'),
  provider text check (provider in ('google', 'apple', 'osm', 'manual')),
  provider_place_id text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((lat is null) = (lng is null))
);
create unique index restaurants_provider_place on public.restaurants (provider, provider_place_id) where provider_place_id is not null;
create index restaurants_city on public.restaurants (city_id);
create index restaurants_name_trgm on public.restaurants using gin (name_normalized extensions.gin_trgm_ops);
create trigger restaurants_updated_at before update on public.restaurants
  for each row execute function private.set_updated_at();

create table public.group_restaurants (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  added_by uuid references auth.users(id) on delete set null,
  price_level smallint check (price_level between 1 and 4),
  notes text check (char_length(notes) <= 2000),
  opening_hours text check (char_length(opening_hours) <= 500),
  first_visited_on date,
  cover_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, restaurant_id)
);
create index group_restaurants_group_created on public.group_restaurants (group_id, created_at desc);
create trigger group_restaurants_updated_at before update on public.group_restaurants
  for each row execute function private.set_updated_at();

create table public.restaurant_categories (
  group_restaurant_id uuid not null references public.group_restaurants(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  primary key (group_restaurant_id, category_id)
);
create index restaurant_categories_category on public.restaurant_categories (category_id);

-- ---------------------------------------------------------------------------
-- Dishes
-- ---------------------------------------------------------------------------
create table public.dishes (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  group_restaurant_id uuid not null references public.group_restaurants(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  name_normalized text generated always as (public.normalize_text(name)) stored,
  category_id uuid references public.categories(id) on delete set null,
  price_cents integer check (price_cents >= 0 and price_cents < 100000000),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  portion text check (portion in ('small', 'regular', 'large', 'family')),
  spice_level smallint check (spice_level between 0 and 5),
  notes text check (char_length(notes) <= 2000),
  recommended_mods text check (char_length(recommended_mods) <= 500),
  recommended_by uuid references auth.users(id) on delete set null,
  is_must_try boolean not null default false,
  reminds_of_home boolean not null default false,
  photo_path text,
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_restaurant_id, name_normalized)
);
create index dishes_group on public.dishes (group_id, created_at desc);
create index dishes_name_trgm on public.dishes using gin (name_normalized extensions.gin_trgm_ops);
create trigger dishes_updated_at before update on public.dishes
  for each row execute function private.set_updated_at();

create table public.dish_categories (
  dish_id uuid not null references public.dishes(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  primary key (dish_id, category_id)
);

-- ---------------------------------------------------------------------------
-- Reviews (one per user per restaurant / dish; edits update in place so
-- aggregates never double count)
-- ---------------------------------------------------------------------------
create domain public.half_star as numeric(2, 1)
  check (value is null or (value between 0.5 and 5 and (value * 2) = trunc(value * 2)));

create table public.restaurant_reviews (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  group_restaurant_id uuid not null references public.group_restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  overall public.half_star not null,
  food public.half_star,
  service public.half_star,
  ambience public.half_star,
  cleanliness public.half_star,
  value public.half_star,
  body text check (char_length(body) <= 4000),
  would_visit_again boolean,
  visited_on date,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_restaurant_id, user_id)
);
create index restaurant_reviews_group on public.restaurant_reviews (group_id, created_at desc);
create trigger restaurant_reviews_updated_at before update on public.restaurant_reviews
  for each row execute function private.set_updated_at();

create table public.dish_reviews (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  dish_id uuid not null references public.dishes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  taste public.half_star not null,
  authenticity public.half_star,
  portion public.half_star,
  value public.half_star,
  spice_feel public.spice_feel,
  body text check (char_length(body) <= 4000),
  would_order_again boolean,
  last_ordered_on date,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (dish_id, user_id)
);
create index dish_reviews_group on public.dish_reviews (group_id, created_at desc);
create trigger dish_reviews_updated_at before update on public.dish_reviews
  for each row execute function private.set_updated_at();

create table public.review_comments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  review_kind public.review_kind not null,
  review_id uuid not null,
  parent_id uuid references public.review_comments(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  edited_at timestamptz,
  created_at timestamptz not null default now()
);
create index review_comments_review on public.review_comments (review_kind, review_id, created_at);

create table public.reactions (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type public.reaction_target not null,
  target_id uuid not null,
  kind public.food_reaction not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id, kind)
);
create index reactions_target on public.reactions (target_type, target_id);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  group_restaurant_id uuid not null references public.group_restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  visited_on date not null default current_date,
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  unique (group_restaurant_id, user_id, visited_on)
);
create index visits_user on public.visits (user_id, visited_on desc);

-- ---------------------------------------------------------------------------
-- Media attachments (files live in Storage bucket "media" under
-- {group_id}/{user_id}/{uuid}.{ext})
-- ---------------------------------------------------------------------------
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  byte_size integer not null check (byte_size > 0 and byte_size <= 10485760),
  width integer, height integer,
  entity_type text not null check (entity_type in ('group_restaurant', 'dish', 'restaurant_review', 'dish_review', 'message')),
  entity_id uuid not null,
  created_at timestamptz not null default now(),
  check (split_part(storage_path, '/', 1) = group_id::text)
);
create index attachments_entity on public.attachments (entity_type, entity_id);

-- ---------------------------------------------------------------------------
-- Collections
-- ---------------------------------------------------------------------------
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  description text check (char_length(description) <= 280),
  emoji text,
  cover_path text,
  visibility public.collection_visibility not null default 'private',
  is_collaborative boolean not null default false,
  system_key text check (system_key in ('favorites', 'wishlist', 'never_again', 'taste_of_home')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index collections_system_per_user on public.collections (group_id, owner_id, system_key) where system_key is not null;
create trigger collections_updated_at before update on public.collections
  for each row execute function private.set_updated_at();

create table public.collection_items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections(id) on delete cascade,
  group_restaurant_id uuid references public.group_restaurants(id) on delete cascade,
  dish_id uuid references public.dishes(id) on delete cascade,
  added_by uuid references auth.users(id) on delete set null,
  note text check (char_length(note) <= 280),
  created_at timestamptz not null default now(),
  check (num_nonnulls(group_restaurant_id, dish_id) = 1)
);
create unique index collection_items_restaurant on public.collection_items (collection_id, group_restaurant_id) where group_restaurant_id is not null;
create unique index collection_items_dish on public.collection_items (collection_id, dish_id) where dish_id is not null;

-- ---------------------------------------------------------------------------
-- Chat
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null unique references public.groups(id) on delete cascade,
  title text,
  created_at timestamptz not null default now()
);

-- Per-user conversation state (read cursor, mute). Membership itself is
-- derived from group_members.
create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  muted_until timestamptz,
  primary key (conversation_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  client_id uuid not null,
  kind public.message_kind not null default 'text',
  body text check (char_length(body) <= 4000),
  reply_to_id uuid references public.messages(id) on delete set null,
  ref_group_restaurant_id uuid references public.group_restaurants(id) on delete set null,
  ref_dish_id uuid references public.dishes(id) on delete set null,
  ref_poll_id uuid,
  attachment_path text,
  mentions uuid[] not null default '{}' check (cardinality(mentions) <= 50),
  pinned_at timestamptz,
  pinned_by uuid references auth.users(id) on delete set null,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (sender_id, client_id),
  check (kind <> 'text' or deleted_at is not null or char_length(btrim(body)) > 0)
);
create index messages_conversation_created on public.messages (conversation_id, created_at desc, id desc);
create index messages_pinned on public.messages (conversation_id) where pinned_at is not null;

create table public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

-- ---------------------------------------------------------------------------
-- Polls (Em Tindam?)
-- ---------------------------------------------------------------------------
create table public.polls (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  city_id uuid references public.cities(id),
  scheduled_for timestamptz,
  closes_at timestamptz,
  closed_at timestamptz,
  allow_multiple boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  group_restaurant_id uuid references public.group_restaurants(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  sort_order integer not null default 0
);

create table public.poll_votes (
  poll_id uuid not null references public.polls(id) on delete cascade,
  option_id uuid not null references public.poll_options(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (option_id, user_id)
);
create index poll_votes_poll on public.poll_votes (poll_id);

-- ---------------------------------------------------------------------------
-- Notifications, devices, moderation, audit
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid references public.groups(id) on delete cascade,
  type text not null check (type in ('message', 'mention', 'reply', 'recommendation', 'poll', 'poll_result', 'invitation', 'join_request', 'moderation')),
  dedupe_key text,
  payload jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user on public.notifications (user_id, created_at desc);

create table public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique check (char_length(token) <= 512),
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table public.blocked_users (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create or replace function public.is_blocked_by_me(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocked_users b where b.blocker_id = auth.uid() and b.blocked_id = p_user_id)
$$;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  reporter_id uuid references auth.users(id) on delete set null,
  target_type public.report_target not null,
  target_id uuid not null,
  reason public.report_reason not null,
  details text check (char_length(details) <= 1000),
  status public.report_status not null default 'open',
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index reports_one_open_per_reporter on public.reports (reporter_id, target_type, target_id) where status = 'open';

create table public.audit_events (
  id bigint generated always as identity primary key,
  group_id uuid references public.groups(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_events_group on public.audit_events (group_id, created_at desc);

create or replace function private.audit(p_group uuid, p_action text, p_target_type text, p_target uuid, p_meta jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_events (group_id, actor_id, action, target_type, target_id, metadata)
  values (p_group, auth.uid(), p_action, p_target_type, p_target, coalesce(p_meta, '{}'));
$$;

-- Telugu / transliteration synonyms used by search query expansion
create table public.search_synonyms (
  term text primary key,
  canonical text not null
);
