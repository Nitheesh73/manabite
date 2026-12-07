-- Em Tindam? polls: post into group chat atomically, results view, safer option validation.

drop function if exists public.create_poll(uuid, text, jsonb, uuid, timestamptz, timestamptz, boolean);

create or replace function public.create_poll(p_group_id uuid, p_title text, p_options jsonb,
  p_city_id uuid default null, p_scheduled_for timestamptz default null, p_closes_at timestamptz default null,
  p_allow_multiple boolean default false, p_post_to_chat boolean default true)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_poll uuid; v_opt jsonb; v_i int := 0; v_label text; v_gr uuid; v_conv uuid;
begin
  if not public.is_group_member(p_group_id) then raise exception 'Not a member of this group' using errcode = '42501'; end if;
  if jsonb_typeof(p_options) is distinct from 'array' or jsonb_array_length(p_options) not between 2 and 10 then
    raise exception 'A poll needs between 2 and 10 options' using errcode = '22023';
  end if;
  if p_closes_at is not null and p_closes_at <= now() then
    raise exception 'Closing time must be in the future' using errcode = '22023';
  end if;
  perform private.check_rate_limit('poll:' || v_uid, 20, interval '1 hour');
  insert into public.polls (group_id, created_by, title, city_id, scheduled_for, closes_at, allow_multiple)
  values (p_group_id, v_uid, btrim(p_title), p_city_id, p_scheduled_for, p_closes_at, p_allow_multiple)
  returning id into v_poll;
  for v_opt in select * from jsonb_array_elements(p_options) loop
    v_gr := nullif(v_opt ->> 'group_restaurant_id', '')::uuid;
    if v_gr is not null and public.gr_group(v_gr) is distinct from p_group_id then
      raise exception 'Poll option restaurant not found' using errcode = '23503';
    end if;
    v_label := btrim(coalesce(v_opt ->> 'label', ''));
    if v_label = '' and v_gr is not null then
      select r.name into v_label from public.group_restaurants gr join public.restaurants r on r.id = gr.restaurant_id where gr.id = v_gr;
    end if;
    if v_label = '' then raise exception 'Every option needs a name' using errcode = '22023'; end if;
    if exists (select 1 from public.poll_options where poll_id = v_poll and lower(label) = lower(v_label)) then
      raise exception 'Options must be different' using errcode = '22023';
    end if;
    insert into public.poll_options (poll_id, group_restaurant_id, label, sort_order) values (v_poll, v_gr, v_label, v_i);
    v_i := v_i + 1;
  end loop;
  if p_post_to_chat then
    select id into v_conv from public.conversations where group_id = p_group_id;
    if v_conv is not null then
      insert into public.messages (conversation_id, group_id, sender_id, client_id, kind, body, ref_poll_id)
      values (v_conv, p_group_id, v_uid, gen_random_uuid(), 'poll', btrim(p_title), v_poll);
    end if;
  end if;
  return v_poll;
end $$;

-- Votes are visible to the group (it is a group decision), so the voter list is exposed to members only via RLS.
create or replace view public.poll_results with (security_invoker = true) as
select o.id as option_id, o.poll_id, o.label, o.group_restaurant_id, o.sort_order,
       count(v.user_id)::int as vote_count,
       coalesce(array_agg(v.user_id order by v.created_at) filter (where v.user_id is not null), '{}') as voter_ids
from public.poll_options o
left join public.poll_votes v on v.option_id = o.id
group by o.id;

grant select on public.poll_results to authenticated;
revoke all on public.poll_results from anon;

-- Votes go through the RPC only (it enforces single-choice); members may still remove their own vote.
drop policy if exists pv_insert on public.poll_votes;

create or replace function public.unvote_poll(p_option_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_poll uuid;
begin
  select poll_id into v_poll from public.poll_options where id = p_option_id;
  if v_poll is null or not public.is_group_member(public.poll_group(v_poll)) then raise exception 'Poll not found' using errcode = 'P0002'; end if;
  if not public.poll_is_open(v_poll) then raise exception 'This poll is closed' using errcode = 'P0001'; end if;
  delete from public.poll_votes where option_id = p_option_id and user_id = auth.uid();
end $$;

revoke all on function public.create_poll(uuid, text, jsonb, uuid, timestamptz, timestamptz, boolean, boolean) from public, anon;
revoke all on function public.unvote_poll(uuid) from public, anon;
grant execute on function public.create_poll(uuid, text, jsonb, uuid, timestamptz, timestamptz, boolean, boolean) to authenticated;
grant execute on function public.unvote_poll(uuid) to authenticated;

alter table public.polls replica identity full;
alter table public.poll_votes replica identity full;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'polls') then
    alter publication supabase_realtime add table public.polls;
  end if;
end $$;
