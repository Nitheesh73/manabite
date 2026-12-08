-- Hosted Supabase projects can be created WITHOUT default table privileges for the Data API roles
-- (local dev has them), so signed-in users got "permission denied" and saw no groups. Grant explicitly.
-- Row access is still decided by RLS; column/privilege restrictions below are re-applied after the blanket grant.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- Re-apply deliberate restrictions that the blanket grant above would otherwise widen.
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke update on public.reports from authenticated;
grant update (status, resolved_by, resolved_at) on public.reports to authenticated;

-- anon (signed-out) must never reach data tables or views.
revoke all on all tables in schema public from anon;
-- Anonymous callers may not run RPCs either.
revoke execute on all functions in schema public from anon;
