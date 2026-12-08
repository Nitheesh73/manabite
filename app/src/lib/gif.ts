// GIF search via Klipy (free tier). The key comes from EXPO_PUBLIC_KLIPY_KEY at build time; it is never committed.
// The response shape is read defensively because it could not be tested from the build sandbox.
const BASE = 'https://api.klipy.com/api/v1';
export const GIF_KEY = process.env.EXPO_PUBLIC_KLIPY_KEY ?? '';

export interface Gif { id: string; preview: string; url: string; width: number; height: number }

type Fmt = { url?: string; width?: number; height?: number };
const pick = (files: Record<string, Record<string, Fmt> | undefined> | undefined, sizes: string[], kinds: string[]): Fmt | null => {
  for (const s of sizes) for (const k of kinds) { const f = files?.[s]?.[k]; if (f?.url) return f; }
  return null;
};

export function normalizeGifs(json: unknown): Gif[] {
  const rows = ((json as { data?: { data?: unknown[] } })?.data?.data ?? []) as { id?: string | number; slug?: string; files?: Record<string, Record<string, Fmt>> }[];
  return rows.flatMap((r, i) => {
    const full = pick(r.files, ['md', 'sm', 'hd'], ['gif', 'webp']);
    const prev = pick(r.files, ['sm', 'xs', 'md'], ['gif', 'webp']) ?? full;
    if (!full || !prev) return [];
    return [{ id: String(r.id ?? r.slug ?? i), preview: prev.url!, url: full.url!, width: full.width ?? 200, height: full.height ?? 200 }];
  });
}

export async function searchGifs(q: string, page = 1, fetchFn: typeof fetch = fetch, key = GIF_KEY): Promise<Gif[]> {
  if (!key) throw new Error('GIFs are not set up in this build.');
  const kind = q.trim() ? 'search' : 'trending';
  const url = `${BASE}/${encodeURIComponent(key)}/gifs/${kind}?per_page=24&page=${page}&rating=pg-13&customer_id=manabite${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`;
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`GIF search failed (${res.status})`);
  return normalizeGifs(await res.json());
}

/** A chat message that is only a Klipy-hosted GIF/WebP link renders as an image. */
export const isGifMessage = (body: string | null | undefined): boolean => !!body && /^https:\/\/[a-z0-9.-]*klipy\.[a-z]+\/\S+\.(gif|webp)$/i.test(body.trim());
