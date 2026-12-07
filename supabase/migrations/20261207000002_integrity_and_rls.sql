-- Integrity triggers (server-derived ownership & group scoping) and RLS.
-- Principle: the client never decides which group a child row belongs to, nor
-- who authored it. BEFORE triggers derive group_id from the parent row and
-- stamp the author from auth.uid(); RLS then checks membership of that group.

-- ---------------------------------------------------------------------------
-- Integrity triggers
-- ---------------------------------------------------------------------------
create or replace function private.stamp_actor(p_given uuid) returns uuid
language sql stable as $$ select coalesce(auth.uid(), p_given) $$;

create or replace function private.tg_group_restaurants() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.added_by := private.stamp_actor(new.added_by);
  else
    new.group_id := old.group_id;
    new.restaurant_id := old.restaurant_id;
    new.added_by := old.added_by;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
create trigger group_restaurants_integrity before insert or update on public.group_restaurants
  for each row execute function private.tg_group_restaurants();

create or replace function private.tg_dishes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    select gr.group_id into strict new.group_id from public.group_restaurants gr where gr.id = new.group_restaurant_id;
    new.added_by := private.stamp_actor(new.added_by);
  else
    new.group_id := old.group_id;
    new.group_restaurant_id := old.group_restaurant_id;
    new.added_by := old.added_by;
    new.created_at := old.created_at;
  end if;
  if new.recommended_by is not null and not exists (
       select 1 from public.group_members m where m.group_id = new.group_id and m.user_id = new.recommended_by) then
    raise exception 'Recommended-by must be a group member' using errcode = '23514';
  end if;
  if new.category_id is not null and not exists (
       select 1 from public.categories c where c.id = new.category_id and (c.group_id is null or c.group_id = new.group_id)) then
    raise exception 'Unknown category' using errcode = '23503';
  end if;
  return new;
end $$;
create trigger dishes_integrity before insert or update on public.dishes
  for each row execute function private.tg_dishes();

create or replace function private.tg_restaurant_reviews() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    select gr.group_id into strict new.group_id from public.group_restaurants gr where gr.id = new.group_restaurant_id;
    new.user_id := private.stamp_actor(new.user_id);
  else
    new.group_id := old.group_id; new.group_restaurant_id := old.group_restaurant_id;
    new.user_id := old.user_id; new.created_at := old.created_at;
    new.edited_at := now();
  end if;
  return new;
end $$;
create trigger restaurant_reviews_integrity before insert or update on public.restaurant_reviews
  for each row execute function private.tg_restaurant_reviews();

create or replace function private.tg_dish_reviews() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    select d.group_id into strict new.group_id from public.dishes d where d.id = new.dish_id;
    new.user_id := private.stamp_actor(new.user_id);
  else
    new.group_id := old.group_id; new.dish_id := old.dish_id;
    new.user_id := old.user_id; new.created_at := old.created_at;
    new.edited_at := now();
  end if;
  return new;
end $$;
create trigger dish_reviews_integrity before insert or update on public.dish_reviews
  for each row execute function private.tg_dish_reviews();

create or replace function private.tg_review_comments() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_parent_review uuid;
begin
  if tg_op = 'INSERT' then
    if new.review_kind = 'restaurant' then
      select r.group_id into strict new.group_id from public.restaurant_reviews r where r.id = new.review_id;
    else
      select r.group_id into strict new.group_id from public.dish_reviews r where r.id = new.review_id;
    end if;
    if new.parent_id is not null then
      select c.review_id into v_parent_review from public.review_comments c where c.id = new.parent_id;
      if v_parent_review is distinct from new.review_id then
        raise exception 'Reply must belong to the same review' using errcode = '23514';
      end if;
    end if;
    new.user_id := private.stamp_actor(new.user_id);
    perform private.check_rate_limit('comment:' || coalesce(auth.uid()::text, 'svc'), 30, interval '1 minute');
  else
    new.group_id := old.group_id; new.review_kind := old.review_kind; new.review_id := old.review_id;
    new.parent_id := old.parent_id; new.user_id := old.user_id; new.created_at := old.created_at;
    new.edited_at := now();
  end if;
  return new;
end $$;
create trigger review_comments_integrity before insert or update on public.review_comments
  for each row execute function private.tg_review_comments();

create or replace function private.tg_reactions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.user_id := private.stamp_actor(new.user_id);
  new.group_id := case new.target_type
    when 'restaurant_review' then (select group_id from public.restaurant_reviews where id = new.target_id)
    when 'dish_review' then (select group_id from public.dish_reviews where id = new.target_id)
    when 'dish' then (select group_id from public.dishes where id = new.target_id)
    when 'group_restaurant' then (select group_id from public.group_restaurants where id = new.target_id)
    when 'review_comment' then (select group_id from public.review_comments where id = new.target_id)
  end;
  if new.group_id is null then
    raise exception 'Reaction target not found' using errcode = '23503';
  end if;
  return new;
end $$;
create trigger reactions_integrity before insert on public.reactions
  for each row execute function private.tg_reactions();

create or replace function private.tg_visits() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    select gr.group_id into strict new.group_id from public.group_restaurants gr where gr.id = new.group_restaurant_id;
    new.user_id := private.stamp_actor(new.user_id);
  else
    new.group_id := old.group_id; new.group_restaurant_id := old.group_restaurant_id; new.user_id := old.user_id;
  end if;
  return new;
end $$;
create trigger visits_integrity before insert or update on public.visits
  for each row execute function private.tg_visits();

create or replace function private.tg_attachments() returns trigger
language plpgsql as $$
begin
  new.owner_id := private.stamp_actor(new.owner_id);
  if split_part(new.storage_path, '/', 2) <> new.owner_id::text then
    raise exception 'Attachment path must be in the uploader''s folder' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger attachments_integrity before insert on public.attachments
  for each row execute function private.tg_attachments();

create or replace function private.tg_collections() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.owner_id := private.stamp_actor(new.owner_id);
  else
    new.group_id := old.group_id; new.owner_id := old.owner_id; new.system_key := old.system_key;
  end if;
  return new;
end $$;
create trigger collections_integrity before insert or update on public.collections
  for each row execute function private.tg_collections();

create or replace function private.tg_collection_items() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_group uuid; v_item_group uuid;
begin
  select c.group_id into strict v_group from public.collections c where c.id = new.collection_id;
  if new.group_restaurant_id is not null then
    select group_id into v_item_group from public.group_restaurants where id = new.group_restaurant_id;
  else
    select group_id into v_item_group from public.dishes where id = new.dish_id;
  end if;
  if v_item_group is distinct from v_group then
    raise exception 'Item must belong to the collection''s group' using errcode = '23514';
  end if;
  new.added_by := private.stamp_actor(new.added_by);
  return new;
end $$;
create trigger collection_items_integrity before insert on public.collection_items
  for each row execute function private.tg_collection_items();

create or replace function private.tg_restaurant_categories() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.categories c join public.group_restaurants gr on gr.id = new.group_restaurant_id
    where c.id = new.category_id and (c.group_id is null or c.group_id = gr.group_id)) then
    raise exception 'Unknown category' using errcode = '23503';
  end if;
  return new;
end $$;
create trigger restaurant_categories_integrity before insert on public.restaurant_categories
  for each row execute function private.tg_restaurant_categories();

create or replace function private.tg_dish_categories() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.categories c join public.dishes d on d.id = new.dish_id
    where c.id = new.category_id and (c.group_id is null or c.group_id = d.group_id)) then
    raise exception 'Unknown category' using errcode = '23503';
  end if;
  return new;
end $$;
create trigger dish_categories_integrity before insert on public.dish_categories
  for each row execute function private.tg_dish_categories();

create or replace function private.tg_message_reactions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select m.group_id into strict new.group_id from public.messages m where m.id = new.message_id and m.deleted_at is null;
  new.user_id := private.stamp_actor(new.user_id);
  return new;
end $$;
create trigger message_reactions_integrity before insert on public.message_reactions
  for each row execute function private.tg_message_reactions();

create or replace function private.tg_cities() returns trigger
language plpgsql as $$
begin
  new.created_by := private.stamp_actor(new.created_by);
  if auth.uid() is not null then
    perform private.check_rate_limit('city:' || auth.uid()::text, 20, interval '1 hour');
  end if;
  return new;
end $$;
create trigger cities_integrity before insert on public.cities
  for each row execute function private.tg_cities();

create or replace function private.tg_restaurants() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := private.stamp_actor(new.created_by);
    if auth.uid() is not null then
      perform private.check_rate_limit('restaurant:' || auth.uid()::text, 60, interval '1 hour');
    end if;
  else
    new.created_by := old.created_by; new.created_at := old.created_at;
    new.provider := old.provider; new.provider_place_id := old.provider_place_id;
  end if;
  -- keep region/country consistent with the city
  select r.id, r.country_code into new.region_id, new.country_code
  from public.cities c join public.regions r on r.id = c.region_id where c.id = new.city_id;
  return new;
end $$;
create trigger restaurants_integrity before insert or update on public.restaurants
  for each row execute function private.tg_restaurants();

create or replace function private.tg_reports() returns trigger
language plpgsql as $$
begin
  new.reporter_id := private.stamp_actor(new.reporter_id);
  if tg_op = 'INSERT' then
    new.status := 'open'; new.resolved_by := null; new.resolved_at := null;
    if auth.uid() is not null then
      perform private.check_rate_limit('report:' || auth.uid()::text, 20, interval '1 hour');
    end if;
  end if;
  return new;
end $$;
create trigger reports_integrity before insert on public.reports
  for each row execute function private.tg_reports();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'countries','regions','cities','profiles','groups','group_members','group_invitations','group_join_requests',
    'categories','restaurants','group_restaurants','restaurant_categories','dishes','dish_categories',
    'restaurant_reviews','dish_reviews','review_comments','reactions','visits','attachments','collections',
    'collection_items','conversations','conversation_members','messages','message_reactions','polls',
    'poll_options','poll_votes','notifications','device_tokens','blocked_users','reports','audit_events',
    'search_synonyms']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
alter table private.rate_limits enable row level security;

-- Reference data
create policy countries_read on public.countries for select to authenticated using (true);
create policy regions_read on public.regions for select to authenticated using (true);
create policy cities_read on public.cities for select to authenticated using (true);
create policy cities_insert on public.cities for insert to authenticated with check (created_by = auth.uid());
create policy synonyms_read on public.search_synonyms for select to authenticated using (true);

-- Profiles: full row only for self. Group-mates read through public.member_profiles.
create policy profiles_self_read on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_self_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Groups
create policy groups_member_read on public.groups for select to authenticated using (public.is_group_member(id));
create policy groups_admin_update on public.groups for update to authenticated
  using (public.is_group_admin(id)) with check (public.is_group_admin(id));
create policy group_members_read on public.group_members for select to authenticated using (public.is_group_member(group_id));
create policy invitations_admin_read on public.group_invitations for select to authenticated using (public.is_group_admin(group_id));
create policy join_requests_read on public.group_join_requests for select to authenticated
  using (user_id = auth.uid() or public.is_group_admin(group_id));

-- Categories
create policy categories_read on public.categories for select to authenticated
  using (group_id is null or public.is_group_member(group_id));
create policy categories_insert on public.categories for insert to authenticated
  with check (group_id is not null and public.is_group_member(group_id) and created_by = auth.uid());
create policy categories_modify on public.categories for update to authenticated
  using (group_id is not null and (created_by = auth.uid() or public.is_group_admin(group_id)))
  with check (group_id is not null and public.is_group_member(group_id));
create policy categories_delete on public.categories for delete to authenticated
  using (group_id is not null and (created_by = auth.uid() or public.is_group_admin(group_id)));

-- Canonical restaurants: visible only if one of my groups saved it, or I created it.
create or replace function public.can_see_restaurant(p_restaurant_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_restaurants gr
    join public.group_members m on m.group_id = gr.group_id and m.user_id = auth.uid()
    where gr.restaurant_id = p_restaurant_id)
  or exists (select 1 from public.restaurants r where r.id = p_restaurant_id and r.created_by = auth.uid())
$$;
create policy restaurants_read on public.restaurants for select to authenticated using (public.can_see_restaurant(id));
create policy restaurants_insert on public.restaurants for insert to authenticated with check (created_by = auth.uid());
create policy restaurants_update on public.restaurants for update to authenticated
  using (public.can_see_restaurant(id)) with check (public.can_see_restaurant(id));

-- Group restaurants
create policy gr_read on public.group_restaurants for select to authenticated using (public.is_group_member(group_id));
create policy gr_insert on public.group_restaurants for insert to authenticated
  with check (public.is_group_member(group_id) and added_by = auth.uid() and public.can_see_restaurant(restaurant_id));
create policy gr_update on public.group_restaurants for update to authenticated
  using (public.is_group_member(group_id)) with check (public.is_group_member(group_id));
create policy gr_delete on public.group_restaurants for delete to authenticated
  using (added_by = auth.uid() or public.is_group_admin(group_id));

create or replace function public.gr_group(p_gr uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select group_id from public.group_restaurants where id = p_gr
$$;
create policy rc_read on public.restaurant_categories for select to authenticated using (public.is_group_member(public.gr_group(group_restaurant_id)));
create policy rc_insert on public.restaurant_categories for insert to authenticated with check (public.is_group_member(public.gr_group(group_restaurant_id)));
create policy rc_delete on public.restaurant_categories for delete to authenticated using (public.is_group_member(public.gr_group(group_restaurant_id)));

-- Dishes
create policy dishes_read on public.dishes for select to authenticated using (public.is_group_member(group_id));
create policy dishes_insert on public.dishes for insert to authenticated
  with check (public.is_group_member(group_id) and added_by = auth.uid());
create policy dishes_update on public.dishes for update to authenticated
  using (public.is_group_member(group_id)) with check (public.is_group_member(group_id));
create policy dishes_delete on public.dishes for delete to authenticated
  using (added_by = auth.uid() or public.is_group_admin(group_id));

create or replace function public.dish_group(p_dish uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select group_id from public.dishes where id = p_dish
$$;
create policy dc_read on public.dish_categories for select to authenticated using (public.is_group_member(public.dish_group(dish_id)));
create policy dc_insert on public.dish_categories for insert to authenticated with check (public.is_group_member(public.dish_group(dish_id)));
create policy dc_delete on public.dish_categories for delete to authenticated using (public.is_group_member(public.dish_group(dish_id)));

-- Reviews (blocked authors hidden from the blocker)
create policy rr_read on public.restaurant_reviews for select to authenticated
  using (public.is_group_member(group_id) and not public.is_blocked_by_me(user_id));
create policy rr_insert on public.restaurant_reviews for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy rr_update on public.restaurant_reviews for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy rr_delete on public.restaurant_reviews for delete to authenticated
  using (user_id = auth.uid() or public.is_group_admin(group_id));

create policy dr_read on public.dish_reviews for select to authenticated
  using (public.is_group_member(group_id) and not public.is_blocked_by_me(user_id));
create policy dr_insert on public.dish_reviews for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy dr_update on public.dish_reviews for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy dr_delete on public.dish_reviews for delete to authenticated
  using (user_id = auth.uid() or public.is_group_admin(group_id));

create policy comments_read on public.review_comments for select to authenticated
  using (public.is_group_member(group_id) and not public.is_blocked_by_me(user_id));
create policy comments_insert on public.review_comments for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy comments_update on public.review_comments for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy comments_delete on public.review_comments for delete to authenticated
  using (user_id = auth.uid() or public.is_group_admin(group_id));

create policy reactions_read on public.reactions for select to authenticated using (public.is_group_member(group_id));
create policy reactions_insert on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy reactions_delete on public.reactions for delete to authenticated using (user_id = auth.uid());

create policy visits_read on public.visits for select to authenticated using (public.is_group_member(group_id));
create policy visits_insert on public.visits for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy visits_update on public.visits for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy visits_delete on public.visits for delete to authenticated using (user_id = auth.uid());

create policy attachments_read on public.attachments for select to authenticated using (public.is_group_member(group_id));
create policy attachments_insert on public.attachments for insert to authenticated
  with check (owner_id = auth.uid() and public.is_group_member(group_id));
create policy attachments_delete on public.attachments for delete to authenticated
  using (owner_id = auth.uid() or public.is_group_admin(group_id));

-- Collections
create or replace function public.can_read_collection(p_collection uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.collections c where c.id = p_collection
    and (c.owner_id = auth.uid() or (c.visibility = 'group' and public.is_group_member(c.group_id))))
$$;
create or replace function public.can_edit_collection(p_collection uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.collections c where c.id = p_collection
    and (c.owner_id = auth.uid()
         or (c.visibility = 'group' and c.is_collaborative and public.is_group_member(c.group_id))))
$$;
create policy collections_read on public.collections for select to authenticated using (public.can_read_collection(id));
create policy collections_insert on public.collections for insert to authenticated
  with check (owner_id = auth.uid() and public.is_group_member(group_id));
create policy collections_update on public.collections for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy collections_delete on public.collections for delete to authenticated
  using (owner_id = auth.uid() and system_key is null);
create policy ci_read on public.collection_items for select to authenticated using (public.can_read_collection(collection_id));
create policy ci_insert on public.collection_items for insert to authenticated with check (public.can_edit_collection(collection_id));
create policy ci_delete on public.collection_items for delete to authenticated using (public.can_edit_collection(collection_id));

-- Chat
create policy conversations_read on public.conversations for select to authenticated using (public.is_group_member(group_id));
create policy cm_own on public.conversation_members for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy messages_read on public.messages for select to authenticated
  using (public.is_group_member(group_id) and (sender_id is null or not public.is_blocked_by_me(sender_id)));
-- Messages are written only through RPCs (send/edit/delete/pin) for idempotency & moderation.
create policy mr_read on public.message_reactions for select to authenticated using (public.is_group_member(group_id));
create policy mr_insert on public.message_reactions for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy mr_delete on public.message_reactions for delete to authenticated using (user_id = auth.uid());

-- Polls (writes through RPCs, votes direct)
create policy polls_read on public.polls for select to authenticated using (public.is_group_member(group_id));
create or replace function public.poll_group(p_poll uuid) returns uuid
language sql stable security definer set search_path = '' as $$ select group_id from public.polls where id = p_poll $$;
create or replace function public.poll_is_open(p_poll uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.polls p where p.id = p_poll and p.closed_at is null and (p.closes_at is null or p.closes_at > now()))
$$;
create policy po_read on public.poll_options for select to authenticated using (public.is_group_member(public.poll_group(poll_id)));
create policy pv_read on public.poll_votes for select to authenticated using (public.is_group_member(public.poll_group(poll_id)));
create policy pv_insert on public.poll_votes for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(public.poll_group(poll_id)) and public.poll_is_open(poll_id)
              and exists (select 1 from public.poll_options o where o.id = option_id and o.poll_id = poll_votes.poll_id));
create policy pv_delete on public.poll_votes for delete to authenticated
  using (user_id = auth.uid() and public.poll_is_open(poll_id));

-- Notifications / devices / blocks / reports / audit
create policy notifications_own_read on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_own_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_own_delete on public.notifications for delete to authenticated using (user_id = auth.uid());
create policy devices_own on public.device_tokens for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy blocks_own on public.blocked_users for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and public.is_group_member(group_id));
create policy reports_read on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_group_admin(group_id));
create policy reports_admin_update on public.reports for update to authenticated
  using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));
create policy audit_admin_read on public.audit_events for select to authenticated using (public.is_group_admin(group_id));

-- Column-level hardening: clients may not rewrite moderation fields on reports.
revoke update on public.reports from authenticated;
grant update (status, resolved_by, resolved_at) on public.reports to authenticated;

-- Group-mate profile view. Runs with owner rights so it can read rows RLS hides,
-- but filters to people who share a group and respects profile visibility.
-- Birthday is never exposed; only "is it today" is.
create or replace view public.member_profiles
with (security_barrier = true) as
select p.id, p.username, p.display_name, p.avatar_path, p.avatar_preset, p.accent_color,
       p.favorite_emoji, p.food_title, p.cover_path,
       case when p.visibility = 'group' or p.id = auth.uid() then p.bio end as bio,
       case when p.visibility = 'group' or p.id = auth.uid() then p.hometown end as hometown,
       case when p.visibility = 'group' or p.id = auth.uid() then p.current_city_id end as current_city_id,
       case when p.visibility = 'group' or p.id = auth.uid() then p.favorite_cuisines else '{}'::text[] end as favorite_cuisines,
       case when p.visibility = 'group' or p.id = auth.uid() then p.favorite_dishes else '{}'::text[] end as favorite_dishes,
       case when p.visibility = 'group' or p.id = auth.uid() then p.diet_preference end as diet_preference,
       case when p.visibility = 'group' or p.id = auth.uid() then p.spice_tolerance end as spice_tolerance,
       (p.visibility = 'group' and p.birthday is not null
         and to_char(p.birthday, 'MM-DD') = to_char(current_date, 'MM-DD')) as birthday_today,
       p.visibility,
       case when p.id = auth.uid() then '{"visits":true,"reviews":true,"map":true,"achievements":true}'::jsonb
            when p.visibility = 'private' then '{"visits":false,"reviews":false,"map":false,"achievements":false}'::jsonb
            else p.stats_visibility end as stats_visibility
from public.profiles p
where public.shares_group_with(p.id);
revoke all on public.member_profiles from anon;
grant select on public.member_profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Aggregates (security_invoker => RLS of the caller applies)
-- ---------------------------------------------------------------------------
create or replace view public.group_restaurant_stats with (security_invoker = true) as
select gr.id as group_restaurant_id, gr.group_id,
       count(r.id)::int as review_count,
       round(avg(r.overall), 2) as avg_overall,
       round(avg(r.food), 2) as avg_food,
       round(avg(r.service), 2) as avg_service,
       round(avg(r.ambience), 2) as avg_ambience,
       round(avg(r.cleanliness), 2) as avg_cleanliness,
       round(avg(r.value), 2) as avg_value,
       count(r.id) filter (where r.would_visit_again)::int as would_visit_again_count,
       (select count(*)::int from public.dishes d where d.group_restaurant_id = gr.id) as dish_count,
       (select count(*)::int from public.visits v where v.group_restaurant_id = gr.id) as visit_count,
       (select max(v.visited_on) from public.visits v where v.group_restaurant_id = gr.id) as last_visited_on
from public.group_restaurants gr
left join public.restaurant_reviews r on r.group_restaurant_id = gr.id
group by gr.id;

create or replace view public.dish_stats with (security_invoker = true) as
select d.id as dish_id, d.group_id, d.group_restaurant_id,
       count(r.id)::int as review_count,
       round(avg(r.taste), 2) as avg_taste,
       round(avg(r.authenticity), 2) as avg_authenticity,
       round(avg(r.portion), 2) as avg_portion,
       round(avg(r.value), 2) as avg_value,
       count(r.id) filter (where r.would_order_again)::int as would_order_again_count,
       count(r.id) filter (where r.would_order_again = false)::int as would_not_order_again_count
from public.dishes d
left join public.dish_reviews r on r.dish_id = d.id
group by d.id;

create or replace view public.restaurant_cards with (security_invoker = true) as
select gr.id, gr.group_id, gr.restaurant_id, gr.added_by, gr.price_level, gr.notes, gr.opening_hours, gr.cover_path,
       gr.created_at, gr.updated_at, gr.first_visited_on,
       r.name, r.branch_name, r.neighborhood, r.address_line, r.postal_code, r.lat, r.lng,
       r.phone, r.website, r.maps_url, r.city_id, r.region_id, r.country_code,
       c.name as city_name, rg.name as region_name, rg.code as region_code,
       s.review_count, s.avg_overall, s.avg_food, s.avg_service, s.avg_ambience, s.avg_cleanliness,
       s.avg_value, s.would_visit_again_count, s.dish_count, s.visit_count, s.last_visited_on,
       coalesce((select array_agg(rc.category_id) from public.restaurant_categories rc where rc.group_restaurant_id = gr.id), '{}') as category_ids
from public.group_restaurants gr
join public.restaurants r on r.id = gr.restaurant_id
join public.cities c on c.id = r.city_id
left join public.regions rg on rg.id = r.region_id
join public.group_restaurant_stats s on s.group_restaurant_id = gr.id;

create or replace view public.dish_cards with (security_invoker = true) as
select d.*, s.review_count, s.avg_taste, s.avg_authenticity, s.avg_portion, s.avg_value,
       s.would_order_again_count, s.would_not_order_again_count,
       r.name as restaurant_name, r.branch_name, r.city_id, c.name as city_name, rg.code as region_code
from public.dishes d
join public.dish_stats s on s.dish_id = d.id
join public.group_restaurants gr on gr.id = d.group_restaurant_id
join public.restaurants r on r.id = gr.restaurant_id
join public.cities c on c.id = r.city_id
left join public.regions rg on rg.id = r.region_id;

grant select on public.group_restaurant_stats, public.dish_stats, public.restaurant_cards, public.dish_cards to authenticated;
revoke all on public.group_restaurant_stats, public.dish_stats, public.restaurant_cards, public.dish_cards from anon;
