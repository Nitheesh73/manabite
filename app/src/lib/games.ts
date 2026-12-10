// Group games: shared rules helpers, card art metadata and event lines.
// The server (supabase/migrations/*_games.sql) is the referee; these helpers only drive the UI
// (which cards light up, which dosas can move, what the table says happened).

export type GameKind = 'masala' | 'chili' | 'dash';
export type GameStatus = 'lobby' | 'playing' | 'done' | 'cancelled';

export interface GameEvent {
  ev: string;
  seat?: number;
  card?: string;
  color?: string;
  victim?: number;
  victims?: number[];
  dice?: number;
  n?: number;
}

export interface GameState {
  turn?: number;
  alive?: boolean[];
  counts?: number[];
  deck?: number;
  last?: GameEvent;
  // masala
  dir?: number;
  top?: string;
  color?: string;
  drew?: boolean;
  // chili
  left?: number;
  // dash
  dice?: number | null;
  rolled?: boolean;
  sixes?: number;
  seats?: number[];
  tokens?: number[][];
}

export interface Game {
  id: string;
  group_id: string;
  kind: GameKind;
  created_by: string | null;
  status: GameStatus;
  players: string[];
  state: GameState;
  version: number;
  winner_id: string | null;
  created_at: string;
  updated_at: string;
}

export const GAMES: { kind: GameKind; emoji: string; title: string; tagline: string; players: [number, number]; rules: string[] }[] = [
  {
    kind: 'masala', emoji: '🌶️', title: 'Masala Match', tagline: 'Match the spice or the number. Empty your plate first!', players: [2, 6],
    rules: [
      'Everyone gets 7 cards. Play one that matches the spice colour or the number on top.',
      'No match? Pick one from the pot. If it fits you can play it, otherwise your turn passes.',
      '😴 Nap skips the next friend. 🔄 U-turn flips the direction. +2 Extra serving: next friend picks 2 and misses a turn.',
      '🍽️ Thali is wild: choose any spice. +4 Full meals: choose a spice and the next friend picks 4.',
      'First to clear their plate wins.',
    ],
  },
  {
    kind: 'chili', emoji: '💣', title: 'Chili Bomb', tagline: 'Draw from the pot. Dodge the chili bomb. Last one standing wins!', players: [2, 5],
    rules: [
      'The pot hides chili bombs (one fewer than players). End your turn by drawing a card.',
      'Draw a 💣 Chili Bomb and you are out, unless you eat 🥣 Curd Rice: then the bomb goes back into the pot at a secret spot.',
      'Play cards before you draw: 👀 Taste Test peeks at the top 3, 😴 Full Tummy ends your turn without drawing, 🔥 Extra Spicy makes the next friend take 2 turns, 🌀 Masala Mix shuffles the pot, 🍱 Tiffin Raid steals a random card.',
      'Everyone starts with one Curd Rice. Guard it!',
    ],
  },
  {
    kind: 'dash', emoji: '🥞', title: 'Dosa Dash', tagline: 'Roll the dice and race two dosas round the tawa.', players: [2, 4],
    rules: [
      'Each friend has 2 dosas in the batter bowl. Roll a 6 to pour one onto the tawa.',
      'Move round the tawa and back to your corner to serve it. You need the exact roll to serve.',
      'Land on a friend\'s dosa to flip it back into their bowl. Corners are safe banana leaves 🍃.',
      'A 6, a flip or a serve earns another roll. Three 6s in a row and the tawa is too hot: turn over.',
      'Serve both dosas first to win.',
    ],
  },
];
export const gameMeta = (kind: string) => GAMES.find((g) => g.kind === kind) ?? GAMES[0]!;

// ------------------------------------------------------------------ Masala Match cards

export const SPICES: Record<string, { name: string; emoji: string; color: string; ink: string }> = {
  R: { name: 'Chili', emoji: '🌶️', color: '#D63A22', ink: '#FFFFFF' },
  Y: { name: 'Mango', emoji: '🥭', color: '#E9A919', ink: '#2A1C00' },
  G: { name: 'Curry leaf', emoji: '🌿', color: '#2F7D45', ink: '#FFFFFF' },
  P: { name: 'Brinjal', emoji: '🍆', color: '#7B3F61', ink: '#FFFFFF' },
};
export const SPICE_KEYS = ['R', 'Y', 'G', 'P'] as const;

export const isWild = (c: string) => c === 'W' || c === 'W4';
export const cardColor = (c: string) => (isWild(c) ? null : c[0]);
export const cardValue = (c: string) => (isWild(c) ? c : c.slice(1));

export function canPlay(card: string, top: string | undefined, color: string | undefined): boolean {
  if (isWild(card)) return true;
  if (!top) return false;
  return cardColor(card) === color || (!isWild(top) && cardValue(card) === cardValue(top));
}

/** Face of a Masala Match card: big symbol plus a short name for screen readers and the log. */
export function masalaFace(card: string): { big: string; name: string; small?: string } {
  const v = cardValue(card);
  const spice = cardColor(card) ? SPICES[cardColor(card)!] : null;
  const of = spice ? ` ${spice.name}` : '';
  switch (v) {
    case 'S': return { big: '😴', name: `Nap${of}`, small: 'Skip' };
    case 'R': return { big: '🔄', name: `U-turn${of}`, small: 'Reverse' };
    case 'D': return { big: '+2', name: `Extra serving${of}`, small: 'Pick 2' };
    case 'W': return { big: '🍽️', name: 'Thali (wild)', small: 'Any spice' };
    case 'W4': return { big: '+4', name: 'Full meals (wild +4)', small: 'Any spice' };
    default: return { big: v, name: `${v}${of}` };
  }
}

/** Hand order: by spice, then number, wilds last. Keeps the fan tidy. */
export function sortMasalaHand(hand: string[]): string[] {
  const rank = (c: string) => (isWild(c) ? 10 + (c === 'W4' ? 1 : 0) : SPICE_KEYS.indexOf(c[0] as never));
  const val = (c: string) => { const v = cardValue(c); return /^\d$/.test(v) ? Number(v) : { S: 10, R: 11, D: 12 }[v as 'S'] ?? 13; };
  return [...hand].sort((a, b) => rank(a) - rank(b) || val(a) - val(b));
}

// ------------------------------------------------------------------ Chili Bomb cards

export const CHILI_CARDS: Record<string, { emoji: string; name: string; does: string; color: string }> = {
  B: { emoji: '💣', name: 'Chili Bomb', does: 'Out of the game, unless you have Curd Rice', color: '#B92E19' },
  D: { emoji: '🥣', name: 'Curd Rice', does: 'Cools down a chili bomb (used for you)', color: '#7FA7C9' },
  P: { emoji: '👀', name: 'Taste Test', does: 'Peek at the top 3 cards of the pot', color: '#2B6F8E' },
  S: { emoji: '😴', name: 'Full Tummy', does: 'End your turn without drawing', color: '#6E8B3D' },
  A: { emoji: '🔥', name: 'Extra Spicy', does: 'End your turn; the next friend takes 2 turns', color: '#F28C28' },
  X: { emoji: '🌀', name: 'Masala Mix', does: 'Shuffle the pot', color: '#7B3F61' },
  T: { emoji: '🍱', name: 'Tiffin Raid', does: 'Steal a random card from a friend', color: '#7A4A2A' },
};
export const chiliPlayable = (c: string) => ['P', 'S', 'A', 'X', 'T'].includes(c);

export function sortChiliHand(hand: string[]): string[] {
  const order = 'DPSAXTB';
  return [...hand].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

/** Rough odds the next draw is a bomb: the pot always holds (players still in - 1) bombs. */
export function bombOdds(state: GameState): number {
  const alive = (state.alive ?? []).filter(Boolean).length;
  const deck = state.deck ?? 0;
  if (!deck || alive < 2) return 0;
  return Math.min(1, (alive - 1) / deck);
}

// ------------------------------------------------------------------ Dosa Dash board

export const TRACK = 28;
export const DASH_COLORS = ['#D63A22', '#E9A919', '#2F7D45', '#2B6F8E'];
export const DASH_NAMES = ['Chili', 'Mango', 'Curry leaf', 'Ocean'];

/** Row/column (0..7) of a square on the 8x8 tawa border, clockwise from the top-left corner. */
export function trackCell(abs: number): { row: number; col: number } {
  const a = ((abs % TRACK) + TRACK) % TRACK;
  if (a <= 7) return { row: 0, col: a };
  if (a <= 14) return { row: a - 7, col: 7 };
  if (a <= 21) return { row: 7, col: 7 - (a - 14) };
  return { row: 7 - (a - 21), col: 0 };
}
export const absSquare = (seat: number, pos: number) => (seat * 7 + pos) % TRACK;
export const isSafeSquare = (abs: number) => abs % 7 === 0;

export function dashLegal(pos: number, dice: number): boolean {
  return (pos === -1 && dice === 6) || (pos >= 0 && pos <= 27 && pos + dice <= 28);
}
export function dashMovable(state: GameState, seat: number): number[] {
  const mine = state.tokens?.[seat] ?? [];
  if (!state.rolled || !state.dice) return [];
  return [0, 1].filter((t) => dashLegal(mine[t] ?? -1, state.dice!));
}

// ------------------------------------------------------------------ table talk

export function eventLine(kind: GameKind, e: GameEvent | undefined, name: (seat: number | undefined) => string): string {
  if (!e) return '';
  const who = name(e.seat);
  const vic = name(e.victim ?? e.victims?.[0]);
  switch (e.ev) {
    case 'open': return 'Table is open. Waiting for friends to join…';
    case 'start': return kind === 'dash' ? 'Tawa is hot. Let the race begin! 🔥' : kind === 'chili' ? 'Pot is ready. Who will taste the bomb? 🌶️' : 'Cards dealt. Bhojanam ready, let\'s eat! 🍛';
    case 'left': return `${who} left the table 👋`;
    case 'win': return `${who} wins! 🏆`;
    case 'nudged': return `${who} was too slow, turn skipped ⏰`;
  }
  if (kind === 'masala') {
    switch (e.ev) {
      case 'play': {
        const face = masalaFace(e.card ?? '');
        if (e.card === 'W4') return `${who} served full meals: ${vic} picks 4! Spice is now ${SPICES[e.color ?? '']?.name ?? ''} ${SPICES[e.color ?? '']?.emoji ?? ''}`;
        if (e.card === 'W') return `${who} played a Thali: spice is now ${SPICES[e.color ?? '']?.name ?? ''} ${SPICES[e.color ?? '']?.emoji ?? ''}`;
        if (cardValue(e.card ?? '') === 'D') return `${who} gave ${vic} an extra serving: +2 🍛`;
        if (cardValue(e.card ?? '') === 'S') return `${who} played Nap: next friend sleeps through their turn 😴`;
        if (cardValue(e.card ?? '') === 'R') return `${who} pulled a U-turn 🔄`;
        return `${who} played ${face.name}`;
      }
      case 'draw': return `${who} picked a card from the pot`;
      case 'draw_pass': return `${who} picked a card and passed`;
      case 'pass': return `${who} passed`;
    }
  }
  if (kind === 'chili') {
    switch (e.ev) {
      case 'play':
        switch (e.card) {
          case 'P': return `${who} took a taste test 👀`;
          case 'S': return `${who} is too full to draw 😴`;
          case 'A': return `${who} made it extra spicy: ${vic} takes 2 turns! 🔥`;
          case 'X': return `${who} mixed the masala 🌀`;
          case 'T': return `${who} raided ${vic}'s tiffin 🍱`;
        }
        return `${who} played a card`;
      case 'draw': return `${who} drew a card. Phew! 😅`;
      case 'defuse': return `${who} found a chili bomb but ate curd rice 😮‍💨`;
      case 'boom': return `${who} ate the chili bomb! 💥 Out!`;
    }
  }
  if (kind === 'dash') {
    switch (e.ev) {
      case 'roll': return `${who} rolled a ${e.dice} 🎲`;
      case 'out': return `${who} rolled ${e.dice}: a dosa hits the tawa! 🥞`;
      case 'move': return `${who} rolled ${e.dice} and moved`;
      case 'capture': return `${who} flipped ${vic}'s dosa back to the batter! 🍳`;
      case 'serve': return `${who} served a dosa! 🍽️`;
      case 'no_move': return `${who} rolled ${e.dice}, no moves 🤷`;
      case 'three_sixes': return `Three 6s! Tawa too hot, ${who} passes 🔥`;
    }
  }
  return '';
}

/** Seconds a turn may sit idle before friends can hurry it along (matches the server). */
export const NUDGE_AFTER_S = 60;
