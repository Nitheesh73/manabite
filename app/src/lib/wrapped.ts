export interface WVisit { visited_on: string; group_restaurant_id: string; city: string | null }
export interface WDish { name: string; taste: number }
export interface Wrapped {
  year: number; visits: number; places: number; cities: string[]; topPlaceId: string | null; topPlaceVisits: number;
  busiestMonth: string | null; dishesRated: number; topDish: string | null; avgTaste: number | null;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Year-in-food summary from the person's own visits and dish ratings. */
export function buildWrapped(year: number, visits: WVisit[], dishes: WDish[]): Wrapped {
  const v = visits.filter((x) => x.visited_on.startsWith(`${year}-`));
  const perPlace = new Map<string, number>();
  const perMonth = new Array<number>(12).fill(0);
  for (const x of v) {
    perPlace.set(x.group_restaurant_id, (perPlace.get(x.group_restaurant_id) ?? 0) + 1);
    perMonth[Number(x.visited_on.slice(5, 7)) - 1]!++;
  }
  const top = [...perPlace.entries()].sort((a, b) => b[1] - a[1])[0];
  const maxMonth = Math.max(...perMonth);
  const bestDish = [...dishes].sort((a, b) => b.taste - a.taste)[0];
  return {
    year, visits: v.length, places: perPlace.size,
    cities: [...new Set(v.map((x) => x.city).filter((c): c is string => !!c))].sort(),
    topPlaceId: top?.[0] ?? null, topPlaceVisits: top?.[1] ?? 0,
    busiestMonth: maxMonth > 0 ? MONTHS[perMonth.indexOf(maxMonth)]! : null,
    dishesRated: dishes.length, topDish: bestDish?.name ?? null,
    avgTaste: dishes.length ? Math.round((dishes.reduce((s, d) => s + d.taste, 0) / dishes.length) * 10) / 10 : null,
  };
}
