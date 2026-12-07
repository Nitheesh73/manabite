import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

const TTL_SECONDS = 60 * 60;

/** Short-lived signed URL for a private object. Cached slightly less than its TTL. */
export function useSignedUrl(bucket: 'media' | 'avatars', path: string | null | undefined) {
  const { data } = useQuery({
    queryKey: ['signed-url', bucket, path],
    enabled: !!path,
    staleTime: (TTL_SECONDS - 300) * 1000,
    gcTime: (TTL_SECONDS - 120) * 1000,
    queryFn: async () => {
      const { data: d, error } = await supabase.storage.from(bucket).createSignedUrl(path!, TTL_SECONDS, { transform: undefined });
      if (error) throw error;
      return d.signedUrl;
    },
  });
  return data ?? null;
}
