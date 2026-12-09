/** Logo letters for a restaurant name: "Paradise Biryani" -> "PB", "Bawarchi" -> "B", "The Chai Shop" -> "CS". */
const FILLER = new Set(['the', 'a', 'an', 'and', '&', 'of', 'restaurant', 'restaurants', 'cafe', 'café', 'kitchen', 'grill', 'bar', 'house', 'co', 'inc', 'llc']);

export function monogram(name: string | null | undefined): string {
  const words = (name ?? '').split(/[^\p{L}\p{N}&']+/u).filter(Boolean);
  const main = words.filter((w) => !FILLER.has(w.toLowerCase()));
  const use = (main.length ? main : words).slice(0, 2);
  return use.map((w) => [...w][0]!.toUpperCase()).join('') || '?';
}

/** Host of a website, for its favicon: "https://www.paradisebiryani.com/menu" -> "paradisebiryani.com". */
export function siteHost(url: string | null | undefined): string | null {
  const m = /^https?:\/\/(?:www\.)?([^/:?#]+)/i.exec(url ?? '');
  return m ? m[1]!.toLowerCase() : null;
}
