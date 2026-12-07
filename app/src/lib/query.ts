import { QueryClient } from '@tanstack/react-query';
import { cacheGet, cacheSet } from './offlineCache';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 30 * 60_000,
      retry: (count, err) => count < 2 && !/JWT|permission|not a member/i.test((err as Error)?.message ?? ''),
      networkMode: 'offlineFirst',
    },
    mutations: { networkMode: 'online', retry: 0 },
  },
});

const isNetworkError = (e: unknown) => /network|fetch|timeout|offline/i.test((e as Error)?.message ?? '');

/** Network-first fetch that persists successful results and falls back to the
 *  last cached copy when offline. Cache is scoped per user. */
export async function withOfflineCache<T>(userId: string | null, key: string, fn: () => Promise<T>): Promise<T> {
  try {
    const data = await fn();
    if (userId) void cacheSet(userId, key, data);
    return data;
  } catch (e) {
    if (userId && isNetworkError(e)) {
      const cached = await cacheGet<T>(userId, key);
      if (cached != null) return cached;
    }
    throw e;
  }
}
