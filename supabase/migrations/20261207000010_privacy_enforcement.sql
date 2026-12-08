-- Privacy enforced in the database, not just the UI.
-- 1) A member's visits (and therefore their personal map and journey) are only readable by others if that member's
--    profile is visible to the group AND their stats_visibility.visits switch is on. Owners always see their own.
--    The "reviews" and "achievements" switches only control what the profile page shows: a review posted to a group is group
--    content (it feeds the restaurant's group rating), so it stays readable by group members.
-- 2) export_my_data now includes the caller's data from every user-owned table (see keys below).
create or replace function public.can_see_member_stat(p_owner uuid, p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  -- Only answers for yourself or people you share a group with (no probing of strangers), and a malformed
  -- switch value counts as "visible" instead of raising an error for every row.
  select p_owner = auth.uid() or (public.shares_group_with(p_owner) and exists (
    select 1 from public.profiles p
    where p.id = p_owner and p.visibility = 'group'
      and (case when jsonb_typeof(p.stats_visibility -> p_key) = 'boolean' then (p.stats_visibility ->> p_key)::boolean else true end)));
$$;
revoke all on function public.can_see_member_stat(uuid, text) from public, anon;
grant execute on function public.can_see_member_stat(uuid, text) to authenticated;

drop policy if exists visits_read on public.visits;
create policy visits_read on public.visits for select to authenticated
  using (public.is_group_member(group_id) and public.can_see_member_stat(user_id, 'visits'));

create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_user();
begin
  return jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = v_uid),
    'groups', (select coalesce(jsonb_agg(jsonb_build_object('group_id', m.group_id, 'role', m.role, 'joined_at', m.joined_at)), '[]') from public.group_members m where m.user_id = v_uid),
    'restaurants_added', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.restaurant_cards r where r.added_by = v_uid),
    'dishes_added', (select coalesce(jsonb_agg(to_jsonb(d)), '[]') from public.dishes d where d.added_by = v_uid),
    'restaurant_reviews', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.restaurant_reviews r where r.user_id = v_uid),
    'dish_reviews', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.dish_reviews r where r.user_id = v_uid),
    'comments', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.review_comments c where c.user_id = v_uid),
    'reactions', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.reactions r where r.user_id = v_uid),
    'visits', (select coalesce(jsonb_agg(to_jsonb(v)), '[]') from public.visits v where v.user_id = v_uid),
    'collections', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.collections c where c.owner_id = v_uid),
    'collection_items', (select coalesce(jsonb_agg(to_jsonb(i)), '[]') from public.collection_items i join public.collections c on c.id = i.collection_id where c.owner_id = v_uid),
    'poll_votes', (select coalesce(jsonb_agg(to_jsonb(v)), '[]') from public.poll_votes v where v.user_id = v_uid),
    'blocked_users', (select coalesce(jsonb_agg(to_jsonb(b)), '[]') from public.blocked_users b where b.blocker_id = v_uid),
    'reports_filed', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.reports r where r.reporter_id = v_uid),
    'polls_created', (select coalesce(jsonb_agg(to_jsonb(pl)), '[]') from public.polls pl where pl.created_by = v_uid),
    'notifications', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'type', n.type, 'created_at', n.created_at, 'read_at', n.read_at)), '[]') from public.notifications n where n.user_id = v_uid),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('platform', d.platform, 'created_at', d.created_at)), '[]') from public.device_tokens d where d.user_id = v_uid),
    'attachments', (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from public.attachments a where a.owner_id = v_uid),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'group_id', m.group_id, 'body', m.body, 'created_at', m.created_at)), '[]')
                 from public.messages m where m.sender_id = v_uid and m.deleted_at is null)
  );
end $$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
