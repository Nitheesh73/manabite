-- Fix: parallel vote_poll calls by the same user could leave two votes on a single-choice poll
-- (each call deleted the other's not-yet-committed vote). Serialize per (poll, user).
create or replace function public.vote_poll(p_option_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_poll public.polls;
begin
  select p.* into v_poll from public.polls p join public.poll_options o on o.poll_id = p.id where o.id = p_option_id;
  if v_poll.id is null or not public.is_group_member(v_poll.group_id) then raise exception 'Poll not found' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_poll.id::text || ':' || auth.uid()::text, 0));
  if not public.poll_is_open(v_poll.id) then raise exception 'This poll is closed' using errcode = 'P0001'; end if;
  if not v_poll.allow_multiple then
    delete from public.poll_votes where poll_id = v_poll.id and user_id = auth.uid() and option_id <> p_option_id;
  end if;
  insert into public.poll_votes (poll_id, option_id, user_id) values (v_poll.id, p_option_id, auth.uid()) on conflict do nothing;
end $$;
