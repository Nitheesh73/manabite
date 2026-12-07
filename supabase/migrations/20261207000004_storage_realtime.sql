-- Storage buckets & policies, and Realtime publication.
-- media:   {group_id}/{user_id}/{uuid}.{jpg|png|webp}  readable by group members
-- avatars: {user_id}/{uuid}.{ext}                       readable by people sharing a group
-- Both buckets are private; the app uses short-lived signed URLs.

create or replace function public.try_uuid(p text) returns uuid
language plpgsql immutable as $$
begin
  return p::uuid;
exception when others then
  return null;
end $$;
grant execute on function public.try_uuid(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy media_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_group_member(public.try_uuid((storage.foldername(name))[1])));
create policy media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media'
              and public.is_group_member(public.try_uuid((storage.foldername(name))[1]))
              and (storage.foldername(name))[2] = auth.uid()::text
              and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp'));
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and ((storage.foldername(name))[2] = auth.uid()::text
                                  or public.is_group_admin(public.try_uuid((storage.foldername(name))[1]))));

create policy avatars_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and public.shares_group_with(public.try_uuid((storage.foldername(name))[1])));
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
              and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp'));
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Realtime: RLS on these tables is applied per subscriber by Supabase Realtime.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages, public.message_reactions, public.poll_votes;
  end if;
end $$;
alter table public.messages replica identity full;
alter table public.message_reactions replica identity full;
