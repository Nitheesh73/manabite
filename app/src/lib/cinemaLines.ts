// Original Telugu-English food one-liners in the spirit of Telugu cinema (mass entries, punch dialogues).
// Written for ManaBite: short, playful, and never longer than a line. A couple are tiny nods to famous phrases.
export type LineKind = 'loading' | 'empty' | 'success' | 'rating5' | 'greeting';

const LINES: Record<LineKind, string[]> = {
  loading: [
    'Dum biryani laaga, konchem wait cheyyi…',
    'Chef cooking. Mass entry loading…',
    'Idli antha soft ga vastundi…',
    'Thaggedhe le… but food kosam wait chestham!',
    'Chai petti vastunna, ikkade undu…',
    'Pickle tho pettukunte, wait kuda tasty!',
  ],
  empty: [
    'Plate khaali ra babu. Em tindam?',
    'Hero entry ki inka time undi. First place add chey!',
    'Aakali ekkuva, places takkuva. Save chey!',
    'Ee scene lo biryani ledu. Meeru cast cheyandi!',
  ],
  success: [
    'Adiripoyindi! Saved 🔥',
    'Blockbuster! Friends ki cheppali.',
    'Mass ra mama! Done.',
    'Super hit! Idi kuda memory lo undi.',
    'Pakka local ga saved, boss.',
  ],
  rating5: [
    'Five stars? Adiripoyindi, ra!',
    'Idi kada biryani ante! 🍛',
    'Mass ante idhi. Hit ra!',
  ],
  greeting: [
    'Em Tindam?',
    'Biryani time?',
    'Aakali vesthunda?',
    'Chai break?',
  ],
};

/** Deterministic pick when a seed is given (stable during a render), otherwise random per call. */
export function cinemaLine(kind: LineKind, seed?: number): string {
  const list = LINES[kind];
  const i = seed != null ? Math.abs(Math.floor(seed)) % list.length : Math.floor(Math.random() * list.length);
  return list[i]!;
}
export const CINEMA_LINES = LINES;
