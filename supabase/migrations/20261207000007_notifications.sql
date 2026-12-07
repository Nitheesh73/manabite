-- Notifications: event triggers, per-user settings & block filtering, read-only payloads, device registration.

-- Users may only mark their own notifications read; payload/type are server-owned.
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Map a notification type to its profile.notification_settings key (null = always on).
create or replace function private.notification_setting_key(p_type text) returns text
language sql immutable set search_path = '' as $$
  select case p_type
    when 'message' then 'messages' when 'mention' then 'mentions' when 'reply' then 'replies'
    when 'recommendation' then 'recommendations' when 'poll' then 'polls' when 'poll_result' then 'polls'
    when 'invitation' then 'invitations' when 'join_request' then 'invitations' else null end
$$;

-- Central gate for every notification insert: drop it if the recipient turned the type off,
-- blocked the actor, is the actor, or is no longer in the group.
create or replace function private.notifications_gate() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_key text := private.notification_setting_key(new.type); v_actor uuid; v_settings jsonb;
begin
  v_actor := coalesce(nullif(new.payload ->> 'actor_id', ''), nullif(new.payload ->> 'sender_id', ''), nullif(new.payload ->> 'user_id', ''))::uuid;
  if v_actor is not null and v_actor = new.user_id then return null; end if;
  if v_actor is not null and exists (select 1 from public.blocked_users b where b.blocker_id = new.user_id and b.blocked_id = v_actor) then
    return null;
  end if;
  if new.group_id is not null and new.type <> 'invitation'
     and not exists (select 1 from public.group_members m where m.group_id = new.group_id and m.user_id = new.user_id) then
    return null;
  end if;
  if v_key is not null then
    select notification_settings into v_settings from public.profiles where id = new.user_id;
    if coalesce((v_settings ->> v_key)::boolean, true) = false then return null; end if;
  end if;
  return new;
end $$;
create trigger notifications_gate before insert on public.notifications
  for each row execute function private.notifications_gate();

-- New poll -> every other member.
create or replace function private.notify_poll_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, group_id, type, dedupe_key, payload)
  select m.user_id, new.group_id, 'poll', 'poll:' || new.id || ':' || m.user_id,
         jsonb_build_object('poll_id', new.id, 'actor_id', new.created_by, 'title', new.title)
  from public.group_members m where m.group_id = new.group_id
  on conflict do nothing;
  return null;
end $$;
create trigger polls_notify_created after insert on public.polls
  for each row execute function private.notify_poll_created();

-- Poll closed -> every member (including the creator's friends who voted), with the winner if there is one.
create or replace function private.notify_poll_closed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_winner text;
begin
  if old.closed_at is not null or new.closed_at is null then return null; end if;
  select label into v_winner from public.poll_results where poll_id = new.id and vote_count > 0
  order by vote_count desc limit 1;
  if (select count(*) from public.poll_results where poll_id = new.id and vote_count = (select max(vote_count) from public.poll_results where poll_id = new.id) and vote_count > 0) > 1 then
    v_winner := null;
  end if;
  insert into public.notifications (user_id, group_id, type, dedupe_key, payload)
  select m.user_id, new.group_id, 'poll_result', 'pollres:' || new.id || ':' || m.user_id,
         jsonb_build_object('poll_id', new.id, 'title', new.title, 'winner', v_winner)
  from public.group_members m where m.group_id = new.group_id
  on conflict do nothing;
  return null;
end $$;
create trigger polls_notify_closed after update of closed_at on public.polls
  for each row execute function private.notify_poll_closed();

-- New place saved to the group -> other members (setting: recommendations).
create or replace function private.notify_place_added() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  select name into v_name from public.restaurants where id = new.restaurant_id;
  insert into public.notifications (user_id, group_id, type, dedupe_key, payload)
  select m.user_id, new.group_id, 'recommendation', 'place:' || new.id || ':' || m.user_id,
         jsonb_build_object('group_restaurant_id', new.id, 'actor_id', new.added_by, 'name', v_name)
  from public.group_members m where m.group_id = new.group_id
  on conflict do nothing;
  return null;
end $$;
create trigger group_restaurants_notify after insert on public.group_restaurants
  for each row execute function private.notify_place_added();

-- Join request approved -> the requester.
create or replace function private.notify_join_decided() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'pending' and new.status = 'approved' then
    insert into public.notifications (user_id, group_id, type, dedupe_key, payload)
    values (new.user_id, new.group_id, 'invitation', 'joined:' || new.id,
            jsonb_build_object('group_name', (select name from public.groups where id = new.group_id)))
    on conflict do nothing;
  end if;
  return null;
end $$;
create trigger join_requests_notify after update of status on public.group_join_requests
  for each row execute function private.notify_join_decided();

-- Clear join-request notifications for admins once handled.
create or replace function private.clear_join_notifications() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'pending' and new.status <> 'pending' then
    update public.notifications set read_at = coalesce(read_at, now())
    where type = 'join_request' and group_id = new.group_id and payload ->> 'user_id' = new.user_id::text;
  end if;
  return null;
end $$;
create trigger join_requests_clear after update of status on public.group_join_requests
  for each row execute function private.clear_join_notifications();

create or replace function public.mark_notifications_read(p_ids uuid[] default null) returns integer
language sql security invoker set search_path = '' as $$
  with u as (
    update public.notifications set read_at = now()
    where user_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids))
    returning 1)
  select count(*)::int from u
$$;

-- Device tokens: a device that signs into another account moves to that account.
create or replace function public.register_device(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user();
begin
  if p_platform not in ('ios', 'android') or p_token !~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,200}\]$' then
    raise exception 'Invalid device token' using errcode = '22023';
  end if;
  perform private.check_rate_limit('device:' || v_uid, 20, interval '1 hour');
  insert into public.device_tokens (user_id, token, platform) values (v_uid, p_token, p_platform)
  on conflict (token) do update set user_id = v_uid, platform = excluded.platform, last_seen_at = now();
  -- Keep at most 10 devices per user.
  delete from public.device_tokens where user_id = v_uid and id not in (
    select id from public.device_tokens where user_id = v_uid order by last_seen_at desc limit 10);
end $$;

create or replace function public.unregister_device(p_token text) returns void
language sql security invoker set search_path = '' as $$
  delete from public.device_tokens where token = p_token and user_id = auth.uid()
$$;

revoke all on function public.mark_notifications_read(uuid[]), public.register_device(text, text), public.unregister_device(text) from public, anon;
grant execute on function public.mark_notifications_read(uuid[]), public.register_device(text, text), public.unregister_device(text) to authenticated;

-- Notification inbox updates live (RLS limits each user to their own rows).
alter table public.notifications replica identity full;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
