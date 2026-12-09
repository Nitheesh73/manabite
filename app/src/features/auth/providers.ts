import { useQuery } from '@tanstack/react-query';
import { env } from '@/lib/env';

/** Which social and phone sign-ins are switched on in Supabase Auth. Buttons for providers that are off stay hidden,
 *  so nobody hits "provider is not enabled". Unknown (offline, error) counts as off. */
export function useAuthProviders() {
  const q = useQuery({
    queryKey: ['auth-providers'],
    staleTime: 3600_000,
    retry: 1,
    enabled: !!env.supabaseUrl,
    queryFn: async () => {
      const res = await fetch(`${env.supabaseUrl}/auth/v1/settings`, { headers: { apikey: env.supabaseAnonKey } });
      if (!res.ok) throw new Error(`settings ${res.status}`);
      const body = (await res.json()) as { external?: Record<string, boolean> };
      return { google: !!body.external?.google, apple: !!body.external?.apple, phone: !!body.external?.phone };
    },
  });
  return q.data ?? { google: false, apple: false, phone: false };
}
