/** Pure helpers for the offline review queue (kept free of native deps so they are unit-testable). */
export function isNetworkError(err: unknown): boolean {
  const e = err as { message?: string; status?: number } | null | undefined;
  return !!e && (e.status === 0 || /network request failed|fetch failed|failed to fetch|network error|timed out/i.test(e.message ?? ''));
}

export interface QueuedItem { key: string }

/**
 * Deliver items in order. Success or a permanent (non-network) failure removes the item; a network
 * failure stops the run and keeps it and everything after it for the next attempt.
 */
export async function drainQueue<T extends QueuedItem>(items: T[], submit: (item: T) => Promise<void>): Promise<{ done: string[]; dropped: string[]; remaining: T[] }> {
  const done: string[] = [], dropped: string[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    try { await submit(item); done.push(item.key); } catch (e) {
      if (isNetworkError(e)) return { done, dropped, remaining: items.slice(i) };
      dropped.push(item.key);
    }
  }
  return { done, dropped, remaining: [] };
}
