// Pure logic for the "Fun corner": no network, no paid AI. Everything is computed from the group's own data.
import { normalizeForSearch } from '@/lib/text';

// ---- 1. Amma's Kitchen Match ------------------------------------------------
export interface MatchDish { id: string; name: string; restaurant_name: string; avg_taste: number | null; review_count: number | null; group_restaurant_id: string; reminds_of_home?: boolean }

const SYNONYMS: Record<string, string[]> = {
  pesarattu: ['dosa', 'pesarattu', 'upma'], gongura: ['gongura', 'andhra'], pulihora: ['pulihora', 'tamarind rice', 'lemon rice', 'puliyogare'],
  pappu: ['dal', 'pappu', 'dhal'], perugu: ['curd', 'perugu', 'raita', 'yogurt'], avakaya: ['pickle', 'avakaya', 'achar'],
  biryani: ['biryani', 'dum', 'pulao'], chepa: ['fish', 'chepa', 'fry'], kodi: ['chicken', 'kodi'], mamsam: ['mutton', 'goat', 'mamsam'],
  idli: ['idli', 'idly', 'sambar'], vada: ['vada', 'vadai', 'bonda'], punugulu: ['punugulu', 'bajji', 'pakora', 'fritters'], payasam: ['payasam', 'kheer', 'halwa'],
};

function tokens(s: string): string[] { return normalizeForSearch(s).split(/[^a-z0-9]+/).filter((t) => t.length > 1); }

/** "biry" matches "biryani": typed words count as prefixes, so results show while typing. */
const prefixOf = (typed: string, word: string) => typed.length >= 2 && word.startsWith(typed);

export function matchAmmaDish(query: string, dishes: MatchDish[], limit = 5): { dish: MatchDish; score: number }[] {
  const q = tokens(query);
  if (!q.length) return [];
  const expanded = new Set(q);
  for (const t of q) {
    for (const [k, v] of Object.entries(SYNONYMS)) {
      // Synonyms only kick in from 3 letters, so "pu" doesn't drag in every "pulao".
      if (t.length >= 3 && (prefixOf(t, k) || v.some((x) => x.split(' ').some((w) => prefixOf(t, w))))) { expanded.add(k); v.forEach((x) => x.split(' ').forEach((w) => expanded.add(w))); }
    }
  }
  const scored = dishes.map((dish) => {
    const dt = tokens(dish.name);
    let score = 0;
    for (const t of dt) {
      if (q.includes(t)) score += 3;
      else if (q.some((x) => prefixOf(x, t))) score += 2.5;
      else if (expanded.has(t)) score += 2;
    }
    if (!score) return { dish, score: 0 };
    score += (dish.avg_taste ?? 0) / 2 + Math.min(dish.review_count ?? 0, 5) / 5 + (dish.reminds_of_home ? 1 : 0);
    return { dish, score };
  });
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
}

// ---- 2. Biryani Battle -------------------------------------------------------
export interface BattleCandidate { id: string; name: string; rating: number; reviews: number }

/** Picks two contenders for the week: deterministic for a given week so everyone sees the same pairing. */
export function weekKey(d = new Date()): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${Math.ceil(((+t - +y) / 86400000 + 1) / 7)}`;
}

function hash(s: string): number { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

export function pickContenders(c: BattleCandidate[], week: string): [BattleCandidate, BattleCandidate] | null {
  const pool = [...c].filter((x) => x.reviews > 0).sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name)).slice(0, 8);
  if (pool.length < 2) return null;
  const i = hash(week) % pool.length;
  let j = hash(week + 'x') % pool.length;
  if (j === i) j = (j + 1) % pool.length;
  return [pool[i]!, pool[j]!];
}

// ---- 3. Food Passport --------------------------------------------------------
export interface PassportVisit { restaurantId: string; visited_on: string }
export interface PassportPlace { id: string; region_code: string | null; city_name: string; isIndian: boolean }
export interface Stamp { region: string; cities: string[]; visits: number; first: string }

export const US_STATES: Record<string, string> = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'Washington DC' };

/** Stamps come only from real logged visits to Indian/Telugu-cuisine places, one per state. */
export function buildPassport(visits: PassportVisit[], places: PassportPlace[]): Stamp[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const map = new Map<string, Stamp>();
  for (const v of visits) {
    const p = byId.get(v.restaurantId);
    if (!p || !p.isIndian || !p.region_code) continue;
    const s = map.get(p.region_code) ?? { region: p.region_code, cities: [], visits: 0, first: v.visited_on };
    s.visits += 1;
    if (!s.cities.includes(p.city_name)) s.cities.push(p.city_name);
    if (v.visited_on < s.first) s.first = v.visited_on;
    map.set(p.region_code, s);
  }
  return [...map.values()].sort((a, b) => a.first.localeCompare(b.first));
}

export function passportTitle(n: number): string {
  if (n >= 10) return 'Biryani Ambassador';
  if (n >= 5) return 'Desi Road-Trip Legend';
  if (n >= 2) return 'Spice Traveller';
  return n === 1 ? 'First Stamp, Super Start' : 'Passport is empty. Time to eat!';
}

// ---- 4. Movie-night pairing --------------------------------------------------
export interface MoviePairing { vibe: string; snacks: string[]; line: string; cuisineHint: string }

const VIBES: { re: RegExp; p: MoviePairing }[] = [
  { re: /action|mass|fight|thriller|violence|hero/i, p: { vibe: 'Mass masala', snacks: ['Spicy chicken 65', 'Masala peanuts', 'Cold cola'], line: 'Interval bang ki mundu, plate empty cheyyali!', cuisineHint: 'biryani' } },
  { re: /comedy|fun|laugh|brahmi|entertain/i, p: { vibe: 'Laugh riot', snacks: ['Mirchi bajji', 'Punugulu', 'Hot chai'], line: 'Navvulu tho paatu, bajjilu kuda crunch!', cuisineHint: 'street' } },
  { re: /love|romance|romantic|sad|emotion|family/i, p: { vibe: 'Feel-good family', snacks: ['Pulihora', 'Gulab jamun', 'Filter coffee'], line: 'Emotions ki extra sweet, tappadu!', cuisineHint: 'south indian' } },
  { re: /horror|scary|ghost|suspense/i, p: { vibe: 'Edge of the seat', snacks: ['Popcorn with karam', 'Samosa', 'Masala chai'], line: 'Bhayam vesthe, biryani hug ivvali!', cuisineHint: 'indian' } },
  { re: /comfort|chill|rain|lazy|cartoon|old/i, p: { vibe: 'Cozy and lazy', snacks: ['Maggi with veggies', 'Pakoda', 'Ginger chai'], line: 'Lazy day ki, light and crispy plan!', cuisineHint: 'indian' } },
];

export const MOVIE_MOODS = ['mass', 'comedy', 'family', 'romance', 'horror', 'thriller', 'lazy', 'rainy day'];

export function moviePairing(mood: string): MoviePairing {
  const words = normalizeForSearch(mood).split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
  // Whole words first, then half-typed ones ("com" -> comedy).
  const m = VIBES.find((v) => v.re.test(mood))
    ?? VIBES.find((v) => v.re.source.split('|').some((k) => words.some((w) => k.startsWith(w))));
  return m?.p ?? { vibe: 'Any film, any time', snacks: ['Popcorn', 'Mixture', 'Cold drink'], line: 'Movie edaina, snacks matram must!', cuisineHint: 'indian' };
}

/** Autocomplete for a free-text box: options whose words start with what was typed (or contain it, after 3 letters). */
export function suggest(query: string, options: string[], limit = 6): string[] {
  const q = normalizeForSearch(query).trim();
  if (q.length < 1) return [];
  const seen = new Set<string>();
  const starts: string[] = [];
  const contains: string[] = [];
  for (const o of options) {
    const n = normalizeForSearch(o);
    if (!n || n === q || seen.has(n)) continue;
    seen.add(n);
    if (n.startsWith(q) || n.split(/\s+/).some((w) => w.startsWith(q))) starts.push(o);
    else if (q.length >= 3 && n.includes(q)) contains.push(o);
  }
  return [...starts, ...contains].slice(0, limit);
}

export const HOME_DISHES = Object.keys(SYNONYMS).concat(['gongura pachadi', 'pulihora', 'pesarattu upma', 'ulavacharu', 'bobbatlu', 'ariselu', 'chicken fry', 'mutton curry', 'tomato pappu', 'curd rice']);

// ---- 5. Bill Settle ----------------------------------------------------------
export interface Payer { name: string; paid: number }
export interface Settlement { total: number; share: number; balances: { name: string; balance: number }[]; transfers: { from: string; to: string; amount: number }[]; biggestOwer: { name: string; owes: number } | null }

const cents = (n: number) => Math.round(n * 100);

export function splitBill(people: Payer[]): Settlement {
  const n = people.length;
  const totalC = people.reduce((a, p) => a + cents(p.paid), 0);
  if (!n) return { total: 0, share: 0, balances: [], transfers: [], biggestOwer: null };
  const base = Math.floor(totalC / n), extra = totalC - base * n;
  // Remainder cents go to the first people so shares always add up exactly.
  const bal = people.map((p, i) => ({ name: p.name, c: cents(p.paid) - (base + (i < extra ? 1 : 0)) }));
  const debtors = bal.filter((b) => b.c < 0).map((b) => ({ ...b })).sort((a, b) => a.c - b.c);
  const creditors = bal.filter((b) => b.c > 0).map((b) => ({ ...b })).sort((a, b) => b.c - a.c);
  const transfers: Settlement['transfers'] = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i]!, c = creditors[j]!;
    const amt = Math.min(-d.c, c.c);
    transfers.push({ from: d.name, to: c.name, amount: amt / 100 });
    d.c += amt; c.c -= amt;
    if (d.c === 0) i++;
    if (c.c === 0) j++;
  }
  const worst = [...bal].sort((a, b) => a.c - b.c)[0]!;
  return {
    total: totalC / 100, share: totalC / n / 100,
    balances: bal.map((b) => ({ name: b.name, balance: b.c / 100 })), transfers,
    biggestOwer: worst.c < 0 ? { name: worst.name, owes: -worst.c / 100 } : null,
  };
}

const OWE_LINES = [
  (n: string, a: string) => `${n}, ${a} ivvandi, party ayipoyindi!`,
  (n: string, a: string) => `${n} gaaru, ${a} baaki undi. Hero ante responsibility kuda!`,
  (n: string, a: string) => `Interval ayyindi ${n}. Ippudu ${a} settle cheyyali!`,
];
export function oweLine(name: string, owes: number, seed = 0): string {
  const f = OWE_LINES[Math.abs(seed) % OWE_LINES.length]!;
  return f(name, `$${owes.toFixed(2)}`);
}
