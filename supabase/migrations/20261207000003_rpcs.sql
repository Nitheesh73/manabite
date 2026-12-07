-- Server-side operations (RPC). Every SECURITY DEFINER function checks the
-- caller's identity and group role explicitly, and uses an empty search_path.

-- ---------------------------------------------------------------------------
-- Groups
-- ---------------------------------------------------------------------------
create or replace function private.require_user() returns uuid
language plpgsql stable as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  return auth.uid();
end $$;

create or replace function private.require_admin(p_group uuid) returns public.group_role
language plpgsql stable security definer set search_path = '' as $$
declare v_role public.group_role;
begin
  select role into v_role from public.group_members where group_id = p_group and user_id = private.require_user();
  if v_role is null or v_role = 'member' then
    raise exception 'Only group admins can do that' using errcode = '42501';
  end if;
  return v_role;
end $$;

create or replace function private.bootstrap_member(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.conversation_members (conversation_id, user_id)
  select c.id, p_user from public.conversations c where c.group_id = p_group
  on conflict do nothing;
  insert into public.collections (group_id, owner_id, name, emoji, visibility, system_key) values
    (p_group, p_user, 'Favorites', '❤️', 'private', 'favorites'),
    (p_group, p_user, 'Wishlist', '📌', 'private', 'wishlist')
  on conflict do nothing;
end $$;

create or replace function public.create_group(p_name text, p_description text default null)
returns public.groups language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_group public.groups;
begin
  perform private.check_rate_limit('create_group:' || v_uid, 5, interval '1 day');
  insert into public.groups (name, description, created_by) values (btrim(p_name), nullif(btrim(p_description), ''), v_uid)
  returning * into v_group;
  insert into public.group_members (group_id, user_id, role) values (v_group.id, v_uid, 'owner');
  insert into public.conversations (group_id, title) values (v_group.id, v_group.name);
  perform private.bootstrap_member(v_group.id, v_uid);
  perform private.audit(v_group.id, 'group.created', 'group', v_group.id);
  return v_group;
end $$;

-- Invite codes: 10 chars from an unambiguous alphabet (~50 bits). Only a
-- SHA-256 hash is stored; the plaintext is returned once to the creator.
create or replace function public.create_invitation(
  p_group_id uuid, p_expires_in_hours integer default 72, p_max_uses integer default 10,
  p_requires_approval boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(10);
  v_code text := '';
  v_inv public.group_invitations;
  i int;
begin
  perform private.require_admin(p_group_id);
  perform private.check_rate_limit('invite:' || auth.uid(), 20, interval '1 hour');
  if p_expires_in_hours not between 1 and 720 then
    raise exception 'Expiry must be between 1 hour and 30 days' using errcode = '22023';
  end if;
  for i in 0..9 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % length(v_alphabet)) + 1, 1);
  end loop;
  insert into public.group_invitations (group_id, code_hash, code_hint, created_by, expires_at, max_uses, requires_approval)
  values (p_group_id, encode(extensions.digest(v_code, 'sha256'), 'hex'), right(v_code, 2), auth.uid(),
          now() + make_interval(hours => p_expires_in_hours), p_max_uses, p_requires_approval)
  returning * into v_inv;
  perform private.audit(p_group_id, 'invitation.created', 'invitation', v_inv.id,
                        jsonb_build_object('expires_at', v_inv.expires_at, 'max_uses', p_max_uses, 'requires_approval', p_requires_approval));
  return jsonb_build_object('id', v_inv.id, 'code', v_code, 'expires_at', v_inv.expires_at,
                            'max_uses', v_inv.max_uses, 'requires_approval', v_inv.requires_approval);
end $$;

create or replace function public.revoke_invitation(p_invitation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_group uuid;
begin
  select group_id into v_group from public.group_invitations where id = p_invitation_id;
  if v_group is null then raise exception 'Invitation not found' using errcode = 'P0002'; end if;
  perform private.require_admin(v_group);
  update public.group_invitations set revoked_at = now() where id = p_invitation_id and revoked_at is null;
  perform private.audit(v_group, 'invitation.revoked', 'invitation', p_invitation_id);
end $$;

-- Returns {status: joined|pending|already_member, group_id, group_name}.
-- All invalid states produce one generic error to avoid an enumeration oracle.
create or replace function public.redeem_invitation(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_inv public.group_invitations;
  v_name text;
begin
  perform private.check_rate_limit('redeem:' || v_uid, 10, interval '10 minutes');
  select * into v_inv from public.group_invitations
  where code_hash = encode(extensions.digest(v_code, 'sha256'), 'hex')
  for update;
  if v_inv.id is null or v_inv.revoked_at is not null or v_inv.expires_at <= now() or v_inv.use_count >= v_inv.max_uses then
    raise exception 'This invitation is invalid or has expired' using errcode = 'P0001';
  end if;
  select name into v_name from public.groups where id = v_inv.group_id;
  if exists (select 1 from public.group_members where group_id = v_inv.group_id and user_id = v_uid) then
    return jsonb_build_object('status', 'already_member', 'group_id', v_inv.group_id, 'group_name', v_name);
  end if;
  if v_inv.requires_approval then
    insert into public.group_join_requests (group_id, invitation_id, user_id)
    values (v_inv.group_id, v_inv.id, v_uid)
    on conflict (group_id, user_id) where status = 'pending' do nothing;
    insert into public.notifications (user_id, group_id, type, dedupe_key, payload)
    select m.user_id, v_inv.group_id, 'join_request', 'join:' || v_inv.group_id || ':' || v_uid,
           jsonb_build_object('user_id', v_uid)
    from public.group_members m where m.group_id = v_inv.group_id and m.role in ('owner', 'admin')
    on conflict do nothing;
    return jsonb_build_object('status', 'pending', 'group_id', v_inv.group_id, 'group_name', v_name);
  end if;
  update public.group_invitations set use_count = use_count + 1 where id = v_inv.id;
  insert into public.group_members (group_id, user_id, role) values (v_inv.group_id, v_uid, 'member');
  perform private.bootstrap_member(v_inv.group_id, v_uid);
  perform private.audit(v_inv.group_id, 'member.joined', 'user', v_uid, jsonb_build_object('invitation_id', v_inv.id));
  return jsonb_build_object('status', 'joined', 'group_id', v_inv.group_id, 'group_name', v_name);
end $$;

create or replace function public.decide_join_request(p_request_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_req public.group_join_requests; v_inv public.group_invitations;
begin
  select * into v_req from public.group_join_requests where id = p_request_id for update;
  if v_req.id is null or v_req.status <> 'pending' then
    raise exception 'Request is no longer pending' using errcode = 'P0001';
  end if;
  perform private.require_admin(v_req.group_id);
  if p_approve then
    if v_req.invitation_id is not null then
      select * into v_inv from public.group_invitations where id = v_req.invitation_id for update;
      if v_inv.id is not null then
        if v_inv.revoked_at is not null or v_inv.use_count >= v_inv.max_uses then
          raise exception 'The invitation used for this request is no longer valid' using errcode = 'P0001';
        end if;
        update public.group_invitations set use_count = use_count + 1 where id = v_inv.id;
      end if;
    end if;
    insert into public.group_members (group_id, user_id, role) values (v_req.group_id, v_req.user_id, 'member')
    on conflict do nothing;
    perform private.bootstrap_member(v_req.group_id, v_req.user_id);
  end if;
  update public.group_join_requests
  set status = case when p_approve then 'approved'::public.join_request_status else 'rejected'::public.join_request_status end,
      decided_by = auth.uid(), decided_at = now()
  where id = p_request_id;
  perform private.audit(v_req.group_id, case when p_approve then 'join.approved' else 'join.rejected' end, 'user', v_req.user_id);
end $$;

create or replace function public.set_member_role(p_group_id uuid, p_user_id uuid, p_role public.group_role) returns void
language plpgsql security definer set search_path = '' as $$
declare v_my public.group_role := private.require_admin(p_group_id); v_their public.group_role;
begin
  if p_role = 'owner' then raise exception 'Use transfer_ownership' using errcode = '22023'; end if;
  select role into v_their from public.group_members where group_id = p_group_id and user_id = p_user_id;
  if v_their is null then raise exception 'Not a member' using errcode = 'P0002'; end if;
  if v_their = 'owner' then raise exception 'The owner''s role cannot be changed' using errcode = '42501'; end if;
  if v_my <> 'owner' and (v_their = 'admin' or p_role = 'admin') then
    raise exception 'Only the owner can manage admins' using errcode = '42501';
  end if;
  update public.group_members set role = p_role where group_id = p_group_id and user_id = p_user_id;
  perform private.audit(p_group_id, 'member.role_changed', 'user', p_user_id, jsonb_build_object('role', p_role));
end $$;

create or replace function private.purge_membership(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.group_members where group_id = p_group and user_id = p_user;
  delete from public.conversation_members cm using public.conversations c
    where cm.conversation_id = c.id and c.group_id = p_group and cm.user_id = p_user;
  -- private collections of a departed member are removed; shared content stays with the group.
  delete from public.collections where group_id = p_group and owner_id = p_user and visibility = 'private';
end $$;

create or replace function public.remove_member(p_group_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_my public.group_role := private.require_admin(p_group_id); v_their public.group_role;
begin
  select role into v_their from public.group_members where group_id = p_group_id and user_id = p_user_id;
  if v_their is null then raise exception 'Not a member' using errcode = 'P0002'; end if;
  if v_their = 'owner' then raise exception 'The owner cannot be removed' using errcode = '42501'; end if;
  if v_their = 'admin' and v_my <> 'owner' then raise exception 'Only the owner can remove admins' using errcode = '42501'; end if;
  perform private.purge_membership(p_group_id, p_user_id);
  perform private.audit(p_group_id, 'member.removed', 'user', p_user_id);
end $$;

create or replace function public.transfer_ownership(p_group_id uuid, p_new_owner uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.group_role_of(p_group_id) is distinct from 'owner' then
    raise exception 'Only the owner can transfer ownership' using errcode = '42501';
  end if;
  if not exists (select 1 from public.group_members where group_id = p_group_id and user_id = p_new_owner) or p_new_owner = auth.uid() then
    raise exception 'New owner must be another member' using errcode = '22023';
  end if;
  update public.group_members set role = 'admin' where group_id = p_group_id and user_id = auth.uid();
  update public.group_members set role = 'owner' where group_id = p_group_id and user_id = p_new_owner;
  perform private.audit(p_group_id, 'group.ownership_transferred', 'user', p_new_owner);
end $$;

create or replace function public.leave_group(p_group_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_role public.group_role; v_count int;
begin
  select role into v_role from public.group_members where group_id = p_group_id and user_id = v_uid;
  if v_role is null then return; end if;
  select count(*) into v_count from public.group_members where group_id = p_group_id;
  if v_role = 'owner' and v_count > 1 then
    raise exception 'Transfer ownership before leaving the group' using errcode = '42501';
  end if;
  if v_count = 1 then
    delete from public.groups where id = p_group_id;
  else
    perform private.purge_membership(p_group_id, v_uid);
    perform private.audit(p_group_id, 'member.left', 'user', v_uid);
  end if;
end $$;

create or replace function public.delete_group(p_group_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.group_role_of(p_group_id) is distinct from 'owner' then
    raise exception 'Only the owner can delete the group' using errcode = '42501';
  end if;
  delete from public.groups where id = p_group_id;
end $$;

-- ---------------------------------------------------------------------------
-- Restaurants
-- ---------------------------------------------------------------------------
-- Duplicate candidates *within one group*. A different branch (different
-- address / > 150 m apart) is reported as 'possible_branch', never merged.
create or replace function public.find_restaurant_duplicates(
  p_group_id uuid, p_name text, p_city_id uuid, p_lat double precision default null,
  p_lng double precision default null, p_provider text default null, p_provider_place_id text default null,
  p_address text default null)
returns table (group_restaurant_id uuid, name text, branch_name text, address_line text, city_name text,
               match_reason text, score real)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_group_member(p_group_id) then
    raise exception 'Not a member of this group' using errcode = '42501';
  end if;
  return query
  with cand as (
    select gr.id, r.name, r.branch_name, r.address_line, c.name as city_name,
           extensions.similarity(r.name_normalized, public.normalize_text(p_name)) as name_sim,
           case when p_lat is not null and r.lat is not null then
             -- equirectangular approximation, metres; fine at < 1 km scales
             6371000 * sqrt(power(radians(r.lat - p_lat), 2) + power(radians(r.lng - p_lng) * cos(radians((r.lat + p_lat) / 2)), 2))
           end as dist_m,
           (p_provider_place_id is not null and r.provider = p_provider and r.provider_place_id = p_provider_place_id) as same_place,
           (p_address is not null and r.address_line is not null
             and extensions.similarity(public.normalize_text(r.address_line), public.normalize_text(p_address)) > 0.6) as same_address,
           r.city_id = p_city_id as same_city
    from public.group_restaurants gr
    join public.restaurants r on r.id = gr.restaurant_id
    join public.cities c on c.id = r.city_id
    where gr.group_id = p_group_id
  )
  select cand.id, cand.name, cand.branch_name, cand.address_line, cand.city_name,
         case
           when cand.same_place then 'same_place'
           when cand.name_sim > 0.6 and (cand.same_address or coalesce(cand.dist_m < 150, false)) then 'likely_duplicate'
           when cand.name_sim > 0.6 and cand.same_city then 'possible_branch'
           when cand.name_sim > 0.75 then 'similar_name_elsewhere'
         end,
         (cand.name_sim + case when cand.same_place then 1 else 0 end)::real
  from cand
  where cand.same_place or cand.name_sim > 0.6
  order by 7 desc
  limit 10;
end $$;

-- Atomically creates the canonical restaurant (or reuses one with the same
-- provider place id) and the group's saved record with categories.
create or replace function public.create_group_restaurant(p_group_id uuid, p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_restaurant_id uuid;
  v_gr_id uuid;
  v_cat uuid;
begin
  if not public.is_group_member(p_group_id) then
    raise exception 'Not a member of this group' using errcode = '42501';
  end if;
  if nullif(p ->> 'provider_place_id', '') is not null then
    select id into v_restaurant_id from public.restaurants
    where provider = p ->> 'provider' and provider_place_id = p ->> 'provider_place_id';
  end if;
  if v_restaurant_id is null then
    insert into public.restaurants (name, branch_name, country_code, city_id, neighborhood, address_line, postal_code,
                                    lat, lng, phone, website, maps_url, provider, provider_place_id, created_by)
    values (btrim(p ->> 'name'), nullif(btrim(p ->> 'branch_name'), ''), coalesce(p ->> 'country_code', 'US'),
            (p ->> 'city_id')::uuid, nullif(btrim(p ->> 'neighborhood'), ''), nullif(btrim(p ->> 'address_line'), ''),
            nullif(btrim(p ->> 'postal_code'), ''), (p ->> 'lat')::double precision, (p ->> 'lng')::double precision,
            nullif(btrim(p ->> 'phone'), ''), nullif(btrim(p ->> 'website'), ''), nullif(btrim(p ->> 'maps_url'), ''),
            coalesce(nullif(p ->> 'provider', ''), 'manual'), nullif(p ->> 'provider_place_id', ''), v_uid)
    returning id into v_restaurant_id;
  end if;
  insert into public.group_restaurants (group_id, restaurant_id, added_by, price_level, notes, opening_hours, first_visited_on)
  values (p_group_id, v_restaurant_id, v_uid, (p ->> 'price_level')::smallint, nullif(btrim(p ->> 'notes'), ''),
          nullif(btrim(p ->> 'opening_hours'), ''), (p ->> 'visited_on')::date)
  on conflict (group_id, restaurant_id) do nothing
  returning id into v_gr_id;
  if v_gr_id is null then
    raise exception 'This place is already saved in your group' using errcode = '23505';
  end if;
  for v_cat in select (jsonb_array_elements_text(coalesce(p -> 'category_ids', '[]')))::uuid loop
    insert into public.restaurant_categories (group_restaurant_id, category_id) values (v_gr_id, v_cat) on conflict do nothing;
  end loop;
  if (p ->> 'visited_on') is not null then
    insert into public.visits (group_restaurant_id, user_id, visited_on) values (v_gr_id, v_uid, (p ->> 'visited_on')::date)
    on conflict do nothing;
  end if;
  return v_gr_id;
end $$;

-- ---------------------------------------------------------------------------
-- Chat
-- ---------------------------------------------------------------------------
create or replace function public.send_message(
  p_group_id uuid, p_client_id uuid, p_kind public.message_kind default 'text', p_body text default null,
  p_reply_to_id uuid default null, p_ref_group_restaurant_id uuid default null, p_ref_dish_id uuid default null,
  p_attachment_path text default null, p_mentions uuid[] default '{}', p_ref_poll_id uuid default null)
returns public.messages language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_msg public.messages;
  v_conv uuid;
begin
  -- Idempotent retry: same client_id returns the original message.
  select * into v_msg from public.messages where sender_id = v_uid and client_id = p_client_id;
  if v_msg.id is not null then return v_msg; end if;

  if not public.is_group_member(p_group_id) then
    raise exception 'Not a member of this group' using errcode = '42501';
  end if;
  if p_kind = 'system' then raise exception 'Invalid message kind' using errcode = '22023'; end if;
  perform private.check_rate_limit('msg:' || v_uid, 30, interval '1 minute');
  select id into strict v_conv from public.conversations where group_id = p_group_id;
  if p_reply_to_id is not null and not exists (select 1 from public.messages where id = p_reply_to_id and group_id = p_group_id) then
    raise exception 'Reply target not found' using errcode = '23503';
  end if;
  if p_ref_group_restaurant_id is not null and public.gr_group(p_ref_group_restaurant_id) is distinct from p_group_id then
    raise exception 'Shared restaurant not found' using errcode = '23503';
  end if;
  if p_ref_dish_id is not null and public.dish_group(p_ref_dish_id) is distinct from p_group_id then
    raise exception 'Shared dish not found' using errcode = '23503';
  end if;
  if p_ref_poll_id is not null and public.poll_group(p_ref_poll_id) is distinct from p_group_id then
    raise exception 'Poll not found' using errcode = '23503';
  end if;
  if p_attachment_path is not null and split_part(p_attachment_path, '/', 1) || '/' || split_part(p_attachment_path, '/', 2)
       <> p_group_id::text || '/' || v_uid::text then
    raise exception 'Invalid attachment path' using errcode = '22023';
  end if;

  insert into public.messages (conversation_id, group_id, sender_id, client_id, kind, body, reply_to_id,
                               ref_group_restaurant_id, ref_dish_id, ref_poll_id, attachment_path, mentions)
  values (v_conv, p_group_id, v_uid, p_client_id, p_kind, nullif(btrim(p_body), ''), p_reply_to_id,
          p_ref_group_restaurant_id, p_ref_dish_id, p_ref_poll_id, p_attachment_path,
          coalesce((select array_agg(distinct m.user_id) from public.group_members m
                    where m.group_id = p_group_id and m.user_id = any(coalesce(p_mentions, '{}')) and m.user_id <> v_uid), '{}'))
  on conflict (sender_id, client_id) do nothing
  returning * into v_msg;
  if v_msg.id is null then -- lost a race with a concurrent retry
    select * into v_msg from public.messages where sender_id = v_uid and client_id = p_client_id;
  end if;

  insert into public.conversation_members (conversation_id, user_id, last_read_at) values (v_conv, v_uid, now())
  on conflict (conversation_id, user_id) do update set last_read_at = now();

  -- In-app notifications for mentions & replies (push fan-out is done by the notify edge function).
  insert into public.notifications (user_id, group_id, type, dedupe_key, payload)
  select u, p_group_id, 'mention', 'msg:' || v_msg.id || ':' || u, jsonb_build_object('message_id', v_msg.id, 'sender_id', v_uid)
  from unnest(v_msg.mentions) u
  on conflict do nothing;
  insert into public.notifications (user_id, group_id, type, dedupe_key, payload)
  select r.sender_id, p_group_id, 'reply', 'msg:' || v_msg.id || ':' || r.sender_id,
         jsonb_build_object('message_id', v_msg.id, 'sender_id', v_uid)
  from public.messages r where r.id = p_reply_to_id and r.sender_id is not null and r.sender_id <> v_uid
  on conflict do nothing;
  return v_msg;
end $$;

create or replace function public.edit_message(p_message_id uuid, p_body text) returns public.messages
language plpgsql security definer set search_path = '' as $$
declare v_msg public.messages;
begin
  update public.messages set body = nullif(btrim(p_body), ''), edited_at = now()
  where id = p_message_id and sender_id = private.require_user() and deleted_at is null and kind in ('text', 'image')
    and created_at > now() - interval '48 hours'
  returning * into v_msg;
  if v_msg.id is null then raise exception 'You can only edit your own recent messages' using errcode = '42501'; end if;
  return v_msg;
end $$;

create or replace function public.delete_message(p_message_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_msg public.messages;
begin
  select * into v_msg from public.messages where id = p_message_id;
  if v_msg.id is null then raise exception 'Message not found' using errcode = 'P0002'; end if;
  if v_msg.sender_id is distinct from private.require_user() and not public.is_group_admin(v_msg.group_id) then
    raise exception 'You can only delete your own messages' using errcode = '42501';
  end if;
  update public.messages set body = null, attachment_path = null, ref_group_restaurant_id = null, ref_dish_id = null,
         mentions = '{}', pinned_at = null, deleted_at = now()
  where id = p_message_id;
  delete from public.message_reactions where message_id = p_message_id;
  if v_msg.sender_id is distinct from auth.uid() then
    perform private.audit(v_msg.group_id, 'moderation.message_deleted', 'message', p_message_id);
  end if;
end $$;

create or replace function public.pin_message(p_message_id uuid, p_pinned boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_group uuid;
begin
  select group_id into v_group from public.messages where id = p_message_id and deleted_at is null;
  if v_group is null or not public.is_group_member(v_group) then
    raise exception 'Message not found' using errcode = 'P0002';
  end if;
  update public.messages set pinned_at = case when p_pinned then now() end,
                             pinned_by = case when p_pinned then auth.uid() end
  where id = p_message_id;
end $$;

create or replace function public.mark_conversation_read(p_conversation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.conversations c where c.id = p_conversation_id and public.is_group_member(c.group_id)) then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;
  insert into public.conversation_members (conversation_id, user_id, last_read_at) values (p_conversation_id, auth.uid(), now())
  on conflict (conversation_id, user_id) do update set last_read_at = greatest(excluded.last_read_at, public.conversation_members.last_read_at);
end $$;

create or replace function public.unread_counts() returns table (conversation_id uuid, group_id uuid, unread integer)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.group_id,
         (select count(*)::int from public.messages m
          where m.conversation_id = c.id and m.deleted_at is null and m.sender_id is distinct from auth.uid()
            and m.created_at > coalesce(cm.last_read_at, '-infinity'))
  from public.conversations c
  left join public.conversation_members cm on cm.conversation_id = c.id and cm.user_id = auth.uid()
$$;

-- ---------------------------------------------------------------------------
-- Polls
-- ---------------------------------------------------------------------------
create or replace function public.create_poll(p_group_id uuid, p_title text, p_options jsonb,
  p_city_id uuid default null, p_scheduled_for timestamptz default null, p_closes_at timestamptz default null,
  p_allow_multiple boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_poll uuid; v_opt jsonb; v_i int := 0;
begin
  if not public.is_group_member(p_group_id) then raise exception 'Not a member of this group' using errcode = '42501'; end if;
  if jsonb_array_length(coalesce(p_options, '[]')) not between 2 and 10 then
    raise exception 'A poll needs between 2 and 10 options' using errcode = '22023';
  end if;
  perform private.check_rate_limit('poll:' || auth.uid(), 20, interval '1 hour');
  insert into public.polls (group_id, created_by, title, city_id, scheduled_for, closes_at, allow_multiple)
  values (p_group_id, auth.uid(), btrim(p_title), p_city_id, p_scheduled_for, p_closes_at, p_allow_multiple)
  returning id into v_poll;
  for v_opt in select * from jsonb_array_elements(p_options) loop
    if (v_opt ->> 'group_restaurant_id') is not null
       and public.gr_group((v_opt ->> 'group_restaurant_id')::uuid) is distinct from p_group_id then
      raise exception 'Poll option restaurant not found' using errcode = '23503';
    end if;
    insert into public.poll_options (poll_id, group_restaurant_id, label, sort_order)
    values (v_poll, (v_opt ->> 'group_restaurant_id')::uuid, btrim(v_opt ->> 'label'), v_i);
    v_i := v_i + 1;
  end loop;
  return v_poll;
end $$;

create or replace function public.vote_poll(p_option_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_poll public.polls;
begin
  select p.* into v_poll from public.polls p join public.poll_options o on o.poll_id = p.id where o.id = p_option_id;
  if v_poll.id is null or not public.is_group_member(v_poll.group_id) then raise exception 'Poll not found' using errcode = 'P0002'; end if;
  if not public.poll_is_open(v_poll.id) then raise exception 'This poll is closed' using errcode = 'P0001'; end if;
  if not v_poll.allow_multiple then
    delete from public.poll_votes where poll_id = v_poll.id and user_id = auth.uid() and option_id <> p_option_id;
  end if;
  insert into public.poll_votes (poll_id, option_id, user_id) values (v_poll.id, p_option_id, auth.uid()) on conflict do nothing;
end $$;

create or replace function public.close_poll(p_poll_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_poll public.polls;
begin
  select * into v_poll from public.polls where id = p_poll_id;
  if v_poll.id is null or (v_poll.created_by is distinct from auth.uid() and not public.is_group_admin(v_poll.group_id)) then
    raise exception 'Only the poll creator or an admin can close it' using errcode = '42501';
  end if;
  update public.polls set closed_at = coalesce(closed_at, now()) where id = p_poll_id;
end $$;

-- ---------------------------------------------------------------------------
-- Search (structured; respects RLS because it is SECURITY INVOKER)
-- ---------------------------------------------------------------------------
create or replace function public.expand_search_query(p_query text) returns text
language sql stable security invoker set search_path = '' as $$
  select string_agg(coalesce(s.canonical, w), ' ')
  from regexp_split_to_table(public.normalize_text(p_query), '\s+') w
  left join public.search_synonyms s on s.term = w
  where w <> ''
$$;

-- Text match score in [0,1]: substring hit beats fuzzy word similarity.
create or replace function public.text_match(p_needle text, p_hay text) returns real
language sql immutable parallel safe set search_path = '' as $$
  select case
    when coalesce(p_needle, '') = '' or p_hay is null then 0
    when p_hay like '%' || p_needle || '%' then 0.9
    else extensions.word_similarity(p_needle, p_hay) end::real
$$;

create or replace function public.search_group(p_group_id uuid, p_query text, p_city_id uuid default null,
  p_limit integer default 30)
returns table (kind text, id uuid, group_restaurant_id uuid, title text, subtitle text, city_name text,
               avg_rating numeric, rating_count integer, score real)
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_stop text[] := array['best','in','near','the','at','a','of','for','food','restaurant','restaurants','me','my','place','places','good','top','show','with','and'];
  v_raw text := public.normalize_text(p_query);
  v_exp text := public.expand_search_query(p_query);
  v_city uuid := p_city_id;
  v_city_hit text;
  v_core text; v_core_raw text;
begin
  if not public.is_group_member(p_group_id) then
    raise exception 'Not a member of this group' using errcode = '42501';
  end if;
  if coalesce(length(v_raw), 0) = 0 then return; end if;
  -- "... in <city>": a city the group has places in becomes a filter.
  if v_city is null then
    select c.id, c.name_normalized into v_city, v_city_hit
    from public.cities c
    where exists (select 1 from public.group_restaurants gr join public.restaurants r on r.id = gr.restaurant_id
                  where gr.group_id = p_group_id and r.city_id = c.id)
      and (' ' || v_raw || ' ') like ('% ' || c.name_normalized || ' %')
    order by length(c.name_normalized) desc limit 1;
  end if;
  if v_city_hit is not null then
    v_raw := btrim(replace(' ' || v_raw || ' ', ' ' || v_city_hit || ' ', ' '));
    v_exp := btrim(replace(' ' || coalesce(v_exp, '') || ' ', ' ' || v_city_hit || ' ', ' '));
  end if;
  select coalesce(string_agg(t, ' '), '') into v_core from regexp_split_to_table(coalesce(v_exp, ''), '\s+') t
    where t <> '' and not (t = any(v_stop));
  select coalesce(string_agg(t, ' '), '') into v_core_raw from regexp_split_to_table(v_raw, '\s+') t
    where t <> '' and not (t = any(v_stop));
  if v_core = '' and v_city is null then return; end if;

  return query
  with rest as (
    select 'restaurant'::text as kind, rc.id, rc.id as gr_id, rc.name as title,
           concat_ws(' · ', rc.branch_name, rc.neighborhood) as subtitle, rc.city_name,
           rc.avg_overall as avg_rating, rc.review_count as rating_count,
           case when v_core = '' then 0.5::real else greatest(
             public.text_match(v_core, public.normalize_text(rc.name || ' ' || coalesce(rc.branch_name, ''))),
             public.text_match(v_core_raw, public.normalize_text(rc.name || ' ' || coalesce(rc.branch_name, ''))),
             (select max(greatest(public.text_match(v_core, public.normalize_text(cat.name)),
                                  public.text_match(public.normalize_text(cat.name), v_core),
                                  public.text_match(v_core_raw, coalesce(cat.name_te, ''))))
                * 0.8
              from public.restaurant_categories x join public.categories cat on cat.id = x.category_id
              where x.group_restaurant_id = rc.id),
             public.text_match(v_core, public.normalize_text(concat_ws(' ', rc.notes, rc.neighborhood, rc.region_name))) * 0.6
           )::real end as score
    from public.restaurant_cards rc
    where rc.group_id = p_group_id and (v_city is null or rc.city_id = v_city)
  ),
  dish as (
    select 'dish'::text, dc.id, dc.group_restaurant_id, dc.name,
           concat_ws(' · ', dc.restaurant_name, dc.branch_name), dc.city_name,
           dc.avg_taste, dc.review_count,
           case when v_core = '' then 0::real else greatest(
             public.text_match(v_core, dc.name_normalized),
             public.text_match(v_core_raw, dc.name_normalized),
             (select greatest(public.text_match(v_core, public.normalize_text(cat.name)),
                              public.text_match(public.normalize_text(cat.name), v_core)) * 0.8
              from public.categories cat where cat.id = dc.category_id),
             public.text_match(v_core, public.normalize_text(coalesce(dc.notes, ''))) * 0.5
           )::real end
    from public.dish_cards dc
    where dc.group_id = p_group_id and (v_city is null or dc.city_id = v_city)
  )
  select * from (select * from rest union all select * from dish) u
  where u.score >= 0.4
  order by u.score desc, u.avg_rating desc nulls last, u.rating_count desc
  limit least(greatest(p_limit, 1), 100);
end $$;

-- ---------------------------------------------------------------------------
-- Account: export & deletion
-- ---------------------------------------------------------------------------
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
    'visits', (select coalesce(jsonb_agg(to_jsonb(v)), '[]') from public.visits v where v.user_id = v_uid),
    'collections', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.collections c where c.owner_id = v_uid),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'group_id', m.group_id, 'body', m.body, 'created_at', m.created_at)), '[]')
                 from public.messages m where m.sender_id = v_uid and m.deleted_at is null)
  );
end $$;

-- Deletes the caller's account. Owned groups with other members must be
-- transferred first. Message text is erased; reviews, comments, visits,
-- reactions and private collections are deleted via FK cascades.
-- Media objects are removed by the delete-account edge function (Storage API).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_group uuid;
begin
  if exists (select 1 from public.group_members m where m.user_id = v_uid and m.role = 'owner'
             and (select count(*) from public.group_members x where x.group_id = m.group_id) > 1) then
    raise exception 'Transfer ownership of your groups before deleting your account' using errcode = '42501';
  end if;
  for v_group in select group_id from public.group_members where user_id = v_uid and role = 'owner' loop
    delete from public.groups where id = v_group; -- sole member: remove the group entirely
  end loop;
  update public.messages set body = null, attachment_path = null, mentions = '{}', deleted_at = coalesce(deleted_at, now())
  where sender_id = v_uid;
  delete from public.attachments where owner_id = v_uid;
  delete from auth.users where id = v_uid;
end $$;

-- ---------------------------------------------------------------------------
-- Grants: RPCs callable by signed-in users only.
-- ---------------------------------------------------------------------------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname in ('public', 'private') and p.prokind = 'f'
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
-- private.* helpers are only reachable through public functions / triggers
revoke all on all functions in schema private from authenticated;
grant execute on function private.stamp_actor(uuid), private.check_rate_limit(text, integer, interval),
  private.require_user(), private.set_updated_at() to authenticated;
