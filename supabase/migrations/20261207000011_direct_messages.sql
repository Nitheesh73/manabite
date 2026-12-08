-- Private 1:1 chat between two people who share at least one group.
-- Reuses public.conversations (kind = 'direct') and conversation_members (read cursor, mute).
-- Messages live in public.direct_messages so none of the group-scoped message machinery can expose them.
alter table public.conversations alter column group_id drop not null;
alter table public.conversations
  add column kind text not null default 'group' check (kind in ('group', 'direct')),
  add column user_a uuid references auth.users(id) on delete cascade,
  add column user_b uuid references auth.users(id) on delete cascade,
  add constraint conversations_shape check (
    (kind = 'group' and group_id is not null and user_a is null and user_b is null) or
    (kind = 'direct' and group_id is null and user_a is not null and user_b is not null and user_a < user_b));
create unique index conversations_direct_pair on public.conversations (user_a, user_b) where kind = 'direct';

create or replace function public.is_dm_member(p_conversation_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversations c
                 where c.id = p_conversation_id and c.kind = 'direct' and auth.uid() in (c.user_a, c.user_b))
$$;

-- Direct conversations are visible only to the two people in them.
create policy conversations_read_direct on public.conversations for select to authenticated
  using (kind = 'direct' and auth.uid() in (user_a, user_b));

create table public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  client_id uuid not null,
  body text check (char_length(body) <= 2000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  unique (sender_id, client_id),
  check (deleted_at is not null or char_length(btrim(body)) > 0)
);
create index direct_messages_conversation on public.direct_messages (conversation_id, created_at desc, id desc);
alter table public.direct_messages enable row level security;
create policy dm_read on public.direct_messages for select to authenticated using (public.is_dm_member(conversation_id));
-- No direct writes: everything goes through the RPCs below.
revoke all on public.direct_messages from anon, authenticated;
grant select on public.direct_messages to authenticated;

-- Start (or reopen) a chat with someone you share a group with. Idempotent.
create or replace function public.open_direct_chat(p_other uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_user(); v_a uuid; v_b uuid; v_id uuid;
begin
  if p_other is null or p_other = v_me then raise exception 'Choose someone else' using errcode = '22023'; end if;
  if not public.shares_group_with(p_other) then raise exception 'You can only message people in your groups' using errcode = '42501'; end if;
  if exists (select 1 from public.blocked_users b where (b.blocker_id = v_me and b.blocked_id = p_other) or (b.blocker_id = p_other and b.blocked_id = v_me)) then
    raise exception 'You can''t message this person' using errcode = '42501';
  end if;
  v_a := least(v_me, p_other); v_b := greatest(v_me, p_other);
  select id into v_id from public.conversations where kind = 'direct' and user_a = v_a and user_b = v_b;
  if v_id is null then
    insert into public.conversations (kind, user_a, user_b) values ('direct', v_a, v_b)
    on conflict (user_a, user_b) where kind = 'direct' do nothing returning id into v_id;
    if v_id is null then select id into v_id from public.conversations where kind = 'direct' and user_a = v_a and user_b = v_b; end if;
    insert into public.conversation_members (conversation_id, user_id) values (v_id, v_a), (v_id, v_b) on conflict do nothing;
  end if;
  return v_id;
end $$;

create or replace function public.send_direct_message(p_conversation_id uuid, p_client_id uuid, p_body text) returns public.direct_messages
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_user(); v_other uuid; v_row public.direct_messages; v_body text := btrim(coalesce(p_body, ''));
begin
  select case when c.user_a = v_me then c.user_b else c.user_a end into v_other
  from public.conversations c where c.id = p_conversation_id and c.kind = 'direct' and v_me in (c.user_a, c.user_b);
  if v_other is null then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  if v_body = '' or char_length(v_body) > 2000 then raise exception 'Message must be 1 to 2000 characters' using errcode = '22023'; end if;
  select * into v_row from public.direct_messages where sender_id = v_me and client_id = p_client_id;
  if found then return v_row; end if;
  if not public.shares_group_with(v_other) then raise exception 'You no longer share a group with this person' using errcode = '42501'; end if;
  if exists (select 1 from public.blocked_users b where (b.blocker_id = v_me and b.blocked_id = v_other) or (b.blocker_id = v_other and b.blocked_id = v_me)) then
    raise exception 'You can''t message this person' using errcode = '42501';
  end if;
  perform private.check_rate_limit('dm:' || v_me::text, 120, interval '1 hour');
  insert into public.direct_messages (conversation_id, sender_id, client_id, body) values (p_conversation_id, v_me, p_client_id, v_body) returning * into v_row;
  insert into public.conversation_members (conversation_id, user_id, last_read_at) values (p_conversation_id, v_me, now())
  on conflict (conversation_id, user_id) do update set last_read_at = greatest(excluded.last_read_at, public.conversation_members.last_read_at);
  insert into public.notifications (user_id, group_id, type, dedupe_key, payload)
  values (v_other, null, 'message', 'dm:' || v_row.id, jsonb_build_object('actor_id', v_me, 'conversation_id', p_conversation_id, 'direct', true));
  return v_row;
end $$;

create or replace function public.delete_direct_message(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.direct_messages set body = null, deleted_at = now() where id = p_id and sender_id = private.require_user() and deleted_at is null;
  if not found then raise exception 'Message not found' using errcode = 'P0002'; end if;
end $$;

create or replace function public.mark_direct_read(p_conversation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_dm_member(p_conversation_id) then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  insert into public.conversation_members (conversation_id, user_id, last_read_at) values (p_conversation_id, auth.uid(), now())
  on conflict (conversation_id, user_id) do update set last_read_at = greatest(excluded.last_read_at, public.conversation_members.last_read_at);
end $$;

-- My direct chats with the other person, last message and unread count.
create or replace function public.my_direct_chats() returns table (conversation_id uuid, other_id uuid, last_body text, last_at timestamptz, unread integer)
language sql stable security definer set search_path = '' as $$
  select c.id, case when c.user_a = auth.uid() then c.user_b else c.user_a end,
         (select m.body from public.direct_messages m where m.conversation_id = c.id order by m.created_at desc limit 1),
         (select m.created_at from public.direct_messages m where m.conversation_id = c.id order by m.created_at desc limit 1),
         (select count(*)::int from public.direct_messages m where m.conversation_id = c.id and m.deleted_at is null and m.sender_id is distinct from auth.uid()
            and m.created_at > coalesce(cm.last_read_at, '-infinity'))
  from public.conversations c
  left join public.conversation_members cm on cm.conversation_id = c.id and cm.user_id = auth.uid()
  where c.kind = 'direct' and auth.uid() in (c.user_a, c.user_b)
$$;

-- The existing group-only helpers must keep ignoring direct conversations.
create or replace function public.unread_counts() returns table (conversation_id uuid, group_id uuid, unread integer)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.group_id,
         (select count(*)::int from public.messages m
          where m.conversation_id = c.id and m.deleted_at is null and m.sender_id is distinct from auth.uid()
            and m.created_at > coalesce(cm.last_read_at, '-infinity'))
  from public.conversations c
  left join public.conversation_members cm on cm.conversation_id = c.id and cm.user_id = auth.uid()
  where c.kind = 'group'
$$;

-- Account deletion removes my direct chats (both sides).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_group uuid;
begin
  if exists (select 1 from public.group_members m where m.user_id = v_uid and m.role = 'owner'
             and (select count(*) from public.group_members x where x.group_id = m.group_id) > 1) then
    raise exception 'Transfer ownership of your groups before deleting your account' using errcode = '42501';
  end if;
  for v_group in select group_id from public.group_members where user_id = v_uid and role = 'owner' loop
    delete from public.groups where id = v_group;
  end loop;
  update public.messages set body = null, attachment_path = null, mentions = '{}', deleted_at = coalesce(deleted_at, now()) where sender_id = v_uid;
  delete from public.conversations where kind = 'direct' and v_uid in (user_a, user_b); -- removes both sides' copy of this chat
  delete from public.attachments where owner_id = v_uid;
  delete from auth.users where id = v_uid;
end $$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.direct_messages;
  end if;
end $$;

-- Grants (hosted projects have no default privileges). RPCs: signed-in users only.
revoke all on function public.is_dm_member(uuid), public.open_direct_chat(uuid), public.send_direct_message(uuid, uuid, text),
  public.delete_direct_message(uuid), public.mark_direct_read(uuid), public.my_direct_chats() from public, anon;
grant execute on function public.is_dm_member(uuid), public.open_direct_chat(uuid), public.send_direct_message(uuid, uuid, text),
  public.delete_direct_message(uuid), public.mark_direct_read(uuid), public.my_direct_chats() to authenticated;

-- Export: add the direct messages I sent to the existing export.
alter function public.export_my_data() rename to export_my_data_base;
create or replace function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.export_my_data_base() || jsonb_build_object('direct_messages_sent',
    (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'conversation_id', m.conversation_id, 'body', m.body, 'created_at', m.created_at)), '[]')
     from public.direct_messages m where m.sender_id = auth.uid() and m.deleted_at is null))
$$;
revoke all on function public.export_my_data(), public.export_my_data_base() from public, anon, authenticated;
grant execute on function public.export_my_data() to authenticated;
