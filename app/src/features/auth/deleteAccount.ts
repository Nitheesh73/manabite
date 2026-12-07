import { supabase } from '@/lib/supabase';

async function removeFolder(bucket: 'media' | 'avatars', prefix: string) {
  for (let page = 0; page < 50; page++) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, { limit: 100 });
    if (error || !data?.length) return;
    const paths = data.filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
    if (!paths.length) return;
    await supabase.storage.from(bucket).remove(paths);
  }
}

/** Deletes the caller's uploaded files (Storage policies allow owners to delete
 *  their own folders), then the account itself via RPC. */
export async function deleteMyAccount(userId: string, groupIds: string[]) {
  const { data: blockers } = await supabase.from('group_members').select('group_id, role').eq('user_id', userId).eq('role', 'owner');
  for (const g of blockers ?? []) {
    const { count } = await supabase.from('group_members').select('user_id', { count: 'exact', head: true }).eq('group_id', g.group_id);
    if ((count ?? 0) > 1) throw Object.assign(new Error('Transfer ownership of your groups before deleting your account'), { code: '42501' });
  }
  await removeFolder('avatars', userId);
  for (const g of groupIds) await removeFolder('media', `${g}/${userId}`);
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
}
