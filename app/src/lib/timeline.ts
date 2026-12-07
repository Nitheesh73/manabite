export interface VisitLike { id: string; visited_on: string }

/** Group visits (any order) into month sections, newest first. */
export function groupByMonth<T extends VisitLike>(visits: T[], locale = 'en-US'): { key: string; title: string; data: T[] }[] {
  const sorted = [...visits].sort((a, b) => (a.visited_on < b.visited_on ? 1 : a.visited_on > b.visited_on ? -1 : 0));
  const out: { key: string; title: string; data: T[] }[] = [];
  for (const v of sorted) {
    const key = v.visited_on.slice(0, 7);
    let sec = out[out.length - 1];
    if (!sec || sec.key !== key) {
      const [y, m] = key.split('-').map(Number);
      sec = { key, title: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y!, m! - 1, 1))), data: [] };
      out.push(sec);
    }
    sec.data.push(v);
  }
  return out;
}
