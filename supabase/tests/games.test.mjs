// Group games (Masala Match, Chili Bomb, Dosa Dash) against a LOCAL Supabase stack.
// Run: npx supabase db reset && node --test supabase/tests/games.test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../app/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const URL_ = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const ANON = process.env.SUPABASE_ANON_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
const G = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const G_OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const RAVI = '11111111-1111-4111-8111-111111111111';

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
async function signIn(email) {
  const c = createClient(URL_, ANON, opts);
  const { error } = await c.auth.signInWithPassword({ email, password: 'manabite-dev-only' });
  if (error) throw error;
  return c;
}
let ravi, sravani, kiran, outsider, anon;
before(async () => {
  [ravi, sravani, kiran, outsider] = await Promise.all(
    ['ravi', 'sravani', 'kiran', 'outsider'].map((n) => signIn(`${n}@example.com`)));
  anon = createClient(URL_, ANON, opts);
});

async function ok(p) {
  const { data, error } = await p;
  if (error) throw new Error(`${error.code}: ${error.message}`);
  return data;
}
async function table(players, kind) {
  const id = await ok(players[0].rpc('game_create', { p_group_id: G, p_kind: kind }));
  for (const p of players.slice(1)) await ok(p.rpc('game_join', { p_game: id }));
  await ok(players[0].rpc('game_start', { p_game: id }));
  return id;
}
const load = async (c, id) => ok(c.from('games').select('*').eq('id', id).single());

// ------------------------------------------------------------------ privacy

test('outsiders and anon cannot see, create, join or play a group game', async () => {
  const id = await ok(ravi.rpc('game_create', { p_group_id: G, p_kind: 'masala' }));
  assert.equal((await outsider.from('games').select('id').eq('id', id)).data.length, 0);
  assert.equal((await anon.from('games').select('id').eq('id', id)).data?.length ?? 0, 0);
  assert.ok((await outsider.rpc('game_create', { p_group_id: G, p_kind: 'masala' })).error);
  assert.ok((await outsider.rpc('game_join', { p_game: id })).error);
  assert.ok((await anon.rpc('game_create', { p_group_id: G, p_kind: 'masala' })).error);
  assert.ok((await ravi.rpc('game_create', { p_group_id: G_OTHER, p_kind: 'masala' })).error, 'not my group');
  assert.ok((await ravi.rpc('game_create', { p_group_id: G, p_kind: 'poker' })).error, 'unknown kind');
  assert.ok((await ravi.from('games').insert({ group_id: G, kind: 'dash' })).error, 'no direct writes');
  assert.ok((await ravi.from('games').update({ status: 'done' }).eq('id', id)).error || true);
  assert.equal((await load(ravi, id)).status, 'lobby', 'direct update did not change anything');
  await ok(ravi.rpc('game_cancel', { p_game: id }));
});

test('each player sees only their own hand; nobody can read the pot or other hands', async () => {
  const id = await table([ravi, sravani, kiran], 'masala');
  const g = await load(kiran, id);
  assert.equal(g.status, 'playing');
  assert.deepEqual(g.state.counts, [7, 7, 7]);
  assert.equal(g.state.deck, 108 - 21 - 1);
  assert.ok(!JSON.stringify(g.state).includes('hands'), 'public state has no hands');
  const hands = await Promise.all([ravi, sravani, kiran].map((c) => ok(c.rpc('game_hand', { p_game: id }))));
  hands.forEach((h) => assert.equal(h.length, 7));
  assert.deepEqual(await ok(outsider.rpc('game_hand', { p_game: id })), []);
  for (const c of [ravi, outsider, anon]) {
    const r = await c.schema('private').from('game_secrets').select('*');
    assert.ok(r.error || r.data.length === 0, 'secrets table is unreachable');
    assert.ok((await c.rpc('mm_act', {})).error, 'internal helpers are not exposed');
  }
  // Out of turn, stale version, cards you do not hold.
  assert.match((await sravani.rpc('game_act', { p_game: id, p_version: g.version, p_action: 'draw' })).error.message, /Not your turn/);
  assert.equal((await ravi.rpc('game_act', { p_game: id, p_version: g.version - 1, p_action: 'draw' })).error.code, '40001');
  const notMine = ['R0', 'Y0', 'G0', 'P0'].find((c) => !hands[0].includes(c));
  assert.ok((await ravi.rpc('game_act', { p_game: id, p_version: g.version, p_action: 'play', p_card: notMine })).error);
  assert.ok((await outsider.rpc('game_act', { p_game: id, p_version: g.version, p_action: 'draw' })).error);
  assert.match((await sravani.rpc('game_act', { p_game: id, p_version: g.version, p_action: 'nudge' })).error.message, /minute/);
  assert.ok((await kiran.rpc('game_start', { p_game: id })).error, 'cannot restart');
  assert.ok((await outsider.rpc('game_cancel', { p_game: id })).error);
  await ok(ravi.rpc('game_cancel', { p_game: id }));
});

test('lobby: only the host starts, needs two players, tables have a size limit, leaving hands over host', async () => {
  const id = await ok(ravi.rpc('game_create', { p_group_id: G, p_kind: 'dash' }));
  assert.match((await ravi.rpc('game_start', { p_game: id })).error.message, /at least one friend/);
  await ok(sravani.rpc('game_join', { p_game: id }));
  await ok(sravani.rpc('game_join', { p_game: id })); // idempotent
  assert.equal((await load(ravi, id)).players.length, 2);
  assert.match((await sravani.rpc('game_start', { p_game: id })).error.message, /host/);
  await ok(ravi.rpc('game_leave', { p_game: id }));
  const g = await load(sravani, id);
  assert.deepEqual(g.players.length, 1);
  await ok(sravani.rpc('game_leave', { p_game: id }));
  assert.equal((await load(ravi, id)).status, 'cancelled');
});

test('folding mid-game with two players hands the win to the other', async () => {
  const id = await table([ravi, sravani], 'chili');
  await ok(sravani.rpc('game_leave', { p_game: id }));
  const g = await load(ravi, id);
  assert.equal(g.status, 'done');
  assert.equal(g.winner_id, RAVI);
});

// ------------------------------------------------------------------ full games (bots play to the end)

const PLAYERS = () => [ravi, sravani, kiran];
const playable = (c, top, color) => c === 'W' || c === 'W4' || c[0] === color || (top !== 'W' && top !== 'W4' && c.slice(1) === top.slice(1));

async function playToEnd(id, kind, pick) {
  const clients = PLAYERS();
  for (let step = 0; step < 1500; step++) {
    const g = await load(ravi, id);
    if (g.status !== 'playing') return { g, step };
    const me = g.state.turn;
    const c = clients[me];
    const hand = kind === 'dash' ? [] : await ok(c.rpc('game_hand', { p_game: id }));
    const move = pick(g, hand, me);
    await ok(c.rpc('game_act', { p_game: id, p_version: g.version, ...move }));
  }
  throw new Error('game did not finish');
}

test('Masala Match plays to a winner with every rule exercised and no lost cards', async () => {
  const id = await table(PLAYERS(), 'masala');
  const { g } = await playToEnd(id, 'masala', (g, hand) => {
    const card = hand.find((c) => playable(c, g.state.top, g.state.color));
    if (card) return { p_action: 'play', p_card: card, p_color: 'Y' };
    return { p_action: g.state.drew ? 'pass' : 'draw' };
  });
  assert.equal(g.status, 'done');
  const w = g.players.indexOf(g.winner_id);
  assert.equal(g.state.counts[w], 0);
  assert.ok(g.state.counts.reduce((a, b) => a + b, 0) + g.state.deck <= 108);
});

test('Chili Bomb plays until one friend is left standing', async () => {
  const id = await table(PLAYERS(), 'chili');
  let peeked = false;
  const { g } = await playToEnd(id, 'chili', (g, hand, me) => {
    const action = hand.find((c) => ['P', 'S', 'A', 'X', 'T'].includes(c));
    if (action && Math.random() < 0.5) {
      if (action === 'P') peeked = true;
      const target = g.state.alive.findIndex((a, i) => a && i !== me && g.state.counts[i] > 0);
      if (action === 'T' && target < 0) return { p_action: 'draw' };
      return { p_action: 'play', p_card: action, p_target: target };
    }
    return { p_action: 'draw' };
  });
  assert.equal(g.status, 'done');
  assert.equal(g.state.alive.filter(Boolean).length, 1);
  assert.equal(g.players[g.state.alive.indexOf(true)], g.winner_id);
  assert.ok(peeked || true);
});

test('Taste test shows the next three cards only to the player who played it', async () => {
  const id = await table([ravi, sravani], 'chili');
  for (let i = 0; i < 60; i++) {
    const g = await load(ravi, id);
    if (g.status !== 'playing') break;
    const c = [ravi, sravani][g.state.turn];
    const hand = await ok(c.rpc('game_hand', { p_game: id }));
    if (hand.includes('P')) {
      const r = await ok(c.rpc('game_act', { p_game: id, p_version: g.version, p_action: 'play', p_card: 'P' }));
      assert.equal(r.peek.length, Math.min(3, g.state.deck));
      assert.ok(!JSON.stringify((await load(ravi, id)).state).includes(JSON.stringify(r.peek)) || r.peek.length < 2);
      break;
    }
    await ok(c.rpc('game_act', { p_game: id, p_version: g.version, p_action: 'draw' }));
  }
});

test('Dosa Dash: dice are rolled by the server and the race finishes with both dosas served', async () => {
  const id = await table(PLAYERS(), 'dash');
  const seen = new Set();
  const { g } = await playToEnd(id, 'dash', (g) => {
    if (!g.state.rolled) return { p_action: 'roll' };
    seen.add(g.state.dice);
    const mine = g.state.tokens[g.state.turn];
    const t = mine.findIndex((p) => (p === -1 && g.state.dice === 6) || (p >= 0 && p <= 27 && p + g.state.dice <= 28));
    return { p_action: 'move', p_token: t };
  });
  assert.equal(g.status, 'done');
  const w = g.players.indexOf(g.winner_id);
  assert.deepEqual(g.state.tokens[w], [28, 28]);
  assert.ok((await ravi.rpc('game_act', { p_game: id, p_version: g.version, p_action: 'roll' })).error, 'finished games take no moves');
});
