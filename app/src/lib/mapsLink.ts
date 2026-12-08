import { parseMapsLink } from './geo';

export type MapsInfo = { name?: string; lat?: number; lng?: number; url: string };
const URL_RE = /https?:\/\/[^\s<>"')]+/gi;
const MAPS_HOST = /^(www\.)?(maps\.)?(google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl|maps\.apple\.com)$/i;

/** Pull the maps URL and a likely place name out of whatever the Share sheet produced
 *  (Google shares "Name\nAddress\nhttps://maps.app.goo.gl/…"; Apple shares a URL or "Name\nURL"). */
export function extractMapsShare(text: string): { url: string; hintName?: string } | null {
  const urls = (text.match(URL_RE) ?? []).map((u) => u.replace(/[.,;]+$/, ''));
  const url = urls.find((u) => { try { return MAPS_HOST.test(new URL(u).hostname); } catch { return false; } });
  if (!url) return null;
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^https?:\/\//i.test(l));
  const first = lines[0];
  const hintName = first && first.length <= 80 && !/^-?\d+\.\d+,/.test(first) ? first.replace(/^["“]|["”]$/g, '') : undefined;
  return { url, hintName };
}

const isShortLink = (u: string) => { try { const h = new URL(u).hostname; return h === 'maps.app.goo.gl' || h === 'goo.gl'; } catch { return false; } };

/** Follow a maps short link to its long URL (so coordinates and name can be read). Only Google short-link hosts, https, 6 s cap. */
export async function resolveShortLink(url: string, fetchFn: typeof fetch = fetch): Promise<string | null> {
  if (!isShortLink(url) || !url.startsWith('https://')) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const res = await fetchFn(url, { redirect: 'follow', signal: ctl.signal });
    return res.url && res.url !== url ? res.url : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Full pipeline for pasted/shared text. Returns null if there is no maps link at all. */
export async function readMapsText(text: string, fetchFn: typeof fetch = fetch): Promise<MapsInfo | null> {
  const found = extractMapsShare(text);
  if (!found) return null;
  const longUrl = (await resolveShortLink(found.url, fetchFn)) ?? found.url;
  const parsed = parseMapsLink(longUrl) ?? parseMapsLink(found.url);
  if (!parsed) return { url: found.url, name: found.hintName };
  return { ...parsed, url: found.url, name: parsed.name ?? found.hintName };
}
