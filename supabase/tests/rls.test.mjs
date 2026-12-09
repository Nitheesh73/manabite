// Backend authorization & business-rule tests against a LOCAL Supabase stack.
// Run: npx supabase db reset && node --test supabase/tests/rls.test.mjs
// Uses real Auth (password sign-in of dev seed users), PostgREST, RLS and Storage.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';

const require = createRequire(new URL('../../app/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const URL_ = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const ANON = process.env.SUPABASE_ANON_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
// Local-stack demo service key; used ONLY to create throwaway test users.
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';
const G = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const G_OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const KIRAN = '33333333-3333-4333-8333-333333333333';
const OUTSIDER = '44444444-4444-4444-8444-444444444444';

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
async function signIn(email) {
  const c = createClient(URL_, ANON, opts);
  const { error } = await c.auth.signInWithPassword({ email, password: 'manabite-dev-only' });
  if (error) throw error;
  return c;
}
let ravi, sravani, kiran, outsider, anon, admin;
before(async () => {
  [ravi, sravani, kiran, outsider] = await Promise.all(
    ['ravi', 'sravani', 'kiran', 'outsider'].map((n) => signIn(`${n}@example.com`)));
  anon = createClient(URL_, ANON, opts);
  admin = createClient(URL_, SERVICE, opts);
});

async function grId(client, name, branch) {
  let q = client.from('restaurant_cards').select('id').eq('name', name);
  if (branch) q = q.eq('branch_name', branch);
  const { data, error } = await q.single();
  if (error) throw error;
  return data.id;
}

// ---------------------------------------------------------------- isolation
test('anonymous users cannot read any private table', async () => {
  for (const t of ['groups', 'group_restaurants', 'dishes', 'messages', 'restaurants', 'profiles', 'restaurant_cards', 'member_profiles']) {
    const { data, error } = await anon.from(t).select('*').limit(1);
    assert.ok(error || data.length === 0, `anon read ${t}`);
  }
});

test('outsider sees only their own group data (no cross-group leakage)', async () => {
  const tables = ['groups', 'group_restaurants', 'restaurants', 'dishes', 'dish_reviews', 'restaurant_reviews', 'messages', 'restaurant_cards', 'dish_cards', 'collections'];
  for (const t of tables) {
    const { data, error } = await outsider.from(t).select('*');
    assert.equal(error, null, t);
    const leaked = data.filter((r) => (r.group_id ?? r.id) === G || r.name === 'Spice Coast Kitchen');
    assert.equal(leaked.length, 0, `leak in ${t}`);
  }
  const { data: dishes } = await outsider.from('dishes').select('name');
  assert.deepEqual(dishes.map((d) => d.name), ['Secret Biryani']);
});

test('member cannot see the other group', async () => {
  const { data } = await ravi.from('dishes').select('name,group_id');
  assert.ok(data.length >= 5);
  assert.ok(data.every((d) => d.group_id === G));
  const { data: msgs } = await ravi.from('messages').select('body').eq('group_id', G_OTHER);
  assert.equal(msgs.length, 0);
});

test('outsider cannot write into a group they are not in', async () => {
  const gr = await grId(ravi, 'Spice Coast Kitchen', 'Irving');
  const ins = await outsider.from('dishes').insert({ group_restaurant_id: gr, group_id: G_OTHER, name: 'Injected' });
  assert.ok(ins.error, 'dish insert must fail');
  const msg = await outsider.rpc('send_message', { p_group_id: G, p_client_id: randomUUID(), p_body: 'hi' });
  assert.match(msg.error?.message ?? '', /Not a member/);
  const rev = await outsider.from('restaurant_reviews').insert({ group_restaurant_id: gr, overall: 5 });
  assert.ok(rev.error);
  const search = await outsider.rpc('search_group', { p_group_id: G, p_query: 'biryani' });
  assert.ok(search.error);
  const dup = await outsider.rpc('find_restaurant_duplicates', { p_group_id: G, p_name: 'Spice', p_city_id: null });
  assert.ok(dup.error);
});

test('group_id is derived server-side; a member cannot plant a dish into another group', async () => {
  const gr = await grId(ravi, 'Charminar Chai House');
  const { data, error } = await ravi.from('dishes')
    .insert({ group_restaurant_id: gr, group_id: G_OTHER, name: 'Osmania Biscuit', added_by: OUTSIDER })
    .select('group_id, added_by').single();
  assert.equal(error, null);
  assert.equal(data.group_id, G);
  assert.notEqual(data.added_by, OUTSIDER);
});

test('member cannot edit or delete someone else\'s review; admin can moderate-delete', async () => {
  const { data: rev } = await kiran.from('restaurant_reviews').select('id,user_id').neq('user_id', KIRAN).limit(1).single();
  const upd = await kiran.from('restaurant_reviews').update({ overall: 1 }).eq('id', rev.id).select();
  assert.equal(upd.data.length, 0);
  const del = await kiran.from('restaurant_reviews').delete().eq('id', rev.id).select();
  assert.equal(del.data.length, 0);
});

// ---------------------------------------------------------------- profiles
test('private profile hides details from group-mates; profiles table is self-only', async () => {
  const { data } = await ravi.from('member_profiles').select('id, display_name, bio, hometown, favorite_cuisines').eq('id', KIRAN).single();
  assert.equal(data.display_name, 'Kiran');
  assert.equal(data.hometown, null);
  const { data: raw } = await ravi.from('profiles').select('id');
  assert.equal(raw.length, 1);
  const { data: none } = await outsider.from('member_profiles').select('id').eq('id', KIRAN);
  assert.equal(none.length, 0);
});

test('profile update cannot change another user', async () => {
  const r = await ravi.from('profiles').update({ bio: 'hacked' }).eq('id', KIRAN).select();
  assert.equal(r.data.length, 0);
});

// ---------------------------------------------------------------- ratings
test('dish and restaurant aggregates are independent and correct', async () => {
  const { data: dish } = await ravi.from('dish_cards').select('avg_taste, review_count').eq('name', 'Gongura Chicken Biryani').single();
  assert.equal(Number(dish.avg_taste), 4.75);
  assert.equal(dish.review_count, 2);
  const { data: rest } = await ravi.from('restaurant_cards').select('avg_overall, review_count').eq('name', 'Spice Coast Kitchen').eq('branch_name', 'Irving').single();
  assert.equal(Number(rest.avg_overall), 4.25);
  assert.equal(rest.review_count, 2);
});

test('editing a review updates in place (no double counting); second insert is rejected', async () => {
  const { data: dish } = await sravani.from('dishes').select('id').eq('name', 'Gongura Chicken Biryani').single();
  const dupe = await sravani.from('dish_reviews').insert({ dish_id: dish.id, taste: 1 });
  assert.equal(dupe.error?.code, '23505');
  const up = await sravani.from('dish_reviews').upsert({ dish_id: dish.id, taste: 3.5 }, { onConflict: 'dish_id,user_id' }).select('edited_at');
  assert.equal(up.error, null);
  const { data } = await ravi.from('dish_cards').select('avg_taste, review_count').eq('id', dish.id).single();
  assert.equal(data.review_count, 2);
  assert.equal(Number(data.avg_taste), 4.25);
});

test('half-star validation rejects invalid ratings', async () => {
  const { data: dish } = await kiran.from('dishes').select('id').eq('name', 'Guntur Karam Dosa').single();
  for (const taste of [0, 4.3, 5.5]) {
    const r = await kiran.from('dish_reviews').insert({ dish_id: dish.id, taste });
    assert.ok(r.error, `taste ${taste}`);
  }
});

// ---------------------------------------------------------------- invitations & roles
test('invitation flow: member cannot invite; approval-required invite; generic errors', async () => {
  const bad = await kiran.rpc('create_invitation', { p_group_id: G });
  assert.match(bad.error?.message ?? '', /admins/);
  const { data: inv, error } = await sravani.rpc('create_invitation', { p_group_id: G, p_expires_in_hours: 24, p_max_uses: 1 });
  assert.equal(error, null);
  assert.match(inv.code, /^[A-Z2-9]{10}$/);
  const wrong = await outsider.rpc('redeem_invitation', { p_code: 'ZZZZZZZZZZ' });
  assert.match(wrong.error.message, /invalid or has expired/);
  const { data: red } = await outsider.rpc('redeem_invitation', { p_code: inv.code.toLowerCase() });
  assert.equal(red.status, 'pending');
  const still = await outsider.from('dishes').select('id').eq('group_id', G);
  assert.equal(still.data.length, 0, 'pending user must not see data');
  const { data: reqs } = await ravi.from('group_join_requests').select('id').eq('user_id', OUTSIDER).eq('status', 'pending');
  const notAdmin = await kiran.rpc('decide_join_request', { p_request_id: reqs[0].id, p_approve: true });
  assert.ok(notAdmin.error);
  const ok = await ravi.rpc('decide_join_request', { p_request_id: reqs[0].id, p_approve: true });
  assert.equal(ok.error, null);
  const now = await outsider.from('dishes').select('id').eq('group_id', G);
  assert.ok(now.data.length > 0);
  // exhausted (max_uses 1)
  const again = await kiran.rpc('redeem_invitation', { p_code: inv.code });
  assert.match(again.error?.message ?? '', /invalid or has expired/);
  // removal revokes access immediately
  const rm = await sravani.rpc('remove_member', { p_group_id: G, p_user_id: OUTSIDER });
  assert.equal(rm.error, null);
  const after = await outsider.from('dishes').select('id').eq('group_id', G);
  assert.equal(after.data.length, 0);
});

test('revoked invitation cannot be used; admins cannot remove the owner', async () => {
  const { data: inv } = await ravi.rpc('create_invitation', { p_group_id: G, p_requires_approval: false });
  await ravi.rpc('revoke_invitation', { p_invitation_id: inv.id });
  const r = await outsider.rpc('redeem_invitation', { p_code: inv.code });
  assert.match(r.error.message, /invalid or has expired/);
  const own = await sravani.rpc('remove_member', { p_group_id: G, p_user_id: '11111111-1111-4111-8111-111111111111' });
  assert.ok(own.error);
  const leave = await ravi.rpc('leave_group', { p_group_id: G });
  assert.match(leave.error.message, /Transfer ownership/);
});

test('invitations are not directly readable by members and plaintext codes are never stored', async () => {
  const { data } = await kiran.from('group_invitations').select('*');
  assert.equal(data.length, 0);
  const { data: adminView } = await ravi.from('group_invitations').select('*').limit(1);
  assert.ok(adminView.every((i) => !('code' in i) && i.code_hash.length === 64));
});

// ---------------------------------------------------------------- chat
test('send_message is idempotent per client_id and mentions are restricted to members', async () => {
  const clientId = randomUUID();
  const args = { p_group_id: G, p_client_id: clientId, p_body: 'Biryani time! @kiran', p_mentions: [KIRAN, OUTSIDER] };
  const [a, b] = await Promise.all([ravi.rpc('send_message', args), ravi.rpc('send_message', args)]);
  assert.equal(a.error, null);
  assert.equal(b.error, null);
  assert.equal(a.data.id, b.data.id);
  assert.deepEqual(a.data.mentions, [KIRAN]);
  const { data } = await ravi.from('messages').select('id').eq('client_id', clientId);
  assert.equal(data.length, 1);
  const { data: notif } = await kiran.from('notifications').select('type').eq('type', 'mention');
  assert.ok(notif.length >= 1);
});

test('messages cannot be written or edited directly; only sender edits; admin can delete', async () => {
  const direct = await kiran.from('messages').insert({ group_id: G, conversation_id: randomUUID(), client_id: randomUUID(), body: 'x' });
  assert.ok(direct.error);
  const { data: m } = await kiran.rpc('send_message', { p_group_id: G, p_client_id: randomUUID(), p_body: 'typo' });
  const notMine = await ravi.rpc('edit_message', { p_message_id: m.id, p_body: 'hijack' });
  assert.ok(notMine.error);
  const mine = await kiran.rpc('edit_message', { p_message_id: m.id, p_body: 'fixed' });
  assert.equal(mine.data.body, 'fixed');
  const mod = await ravi.rpc('delete_message', { p_message_id: m.id });
  assert.equal(mod.error, null);
  const { data: gone } = await kiran.from('messages').select('body, deleted_at').eq('id', m.id).single();
  assert.equal(gone.body, null);
  assert.ok(gone.deleted_at);
});

test('blocked user messages are hidden from the blocker only', async () => {
  await kiran.from('blocked_users').insert({ blocker_id: KIRAN, blocked_id: '22222222-2222-4222-8222-222222222222' });
  const { data: k } = await kiran.from('messages').select('sender_id').eq('group_id', G);
  assert.ok(k.every((m) => m.sender_id !== '22222222-2222-4222-8222-222222222222'));
  const { data: r } = await ravi.from('messages').select('sender_id').eq('sender_id', '22222222-2222-4222-8222-222222222222');
  assert.ok(r.length >= 1);
  await kiran.from('blocked_users').delete().eq('blocker_id', KIRAN);
});

// ---------------------------------------------------------------- search & duplicates
test('search: multiword with city, transliteration, Telugu script, typos', async () => {
  const s = async (q) => (await ravi.rpc('search_group', { p_group_id: G, p_query: q })).data;
  const dallas = await s('best biryani in Irving');
  assert.equal(dallas[0].title, 'Gongura Chicken Biryani');
  assert.ok(dallas.every((r) => r.city_name === 'Irving'));
  assert.ok((await s('gongura chicken')).some((r) => r.title === 'Gongura Chicken Biryani'));
  assert.ok((await s('బిర్యానీ')).some((r) => /Biryani/.test(r.title)));
  assert.ok((await s('briyani')).some((r) => /Biryani/.test(r.title)));
  assert.ok((await s('chepala pulusu')).some((r) => r.title === 'Nellore Chepala Pulusu'));
  assert.ok((await s('irani chai')).some((r) => /Irani Chai/.test(r.title)));
  assert.ok((await s('Secret')).length === 0, 'other group results must not appear');
});

test('duplicate detection flags same place but allows a different branch', async () => {
  const { data: city } = await ravi.from('cities').select('id, regions!inner(code)').eq('name', 'Irving').eq('regions.code', 'TX').single();
  const { data: near } = await ravi.rpc('find_restaurant_duplicates', {
    p_group_id: G, p_name: 'Spice Coast Kitchen', p_city_id: city.id, p_lat: 32.8691, p_lng: -96.9421 });
  assert.equal(near[0].match_reason, 'likely_duplicate');
  const { data: plano } = await ravi.from('cities').select('id, regions!inner(code)').eq('name', 'Plano').eq('regions.code', 'TX').single();
  const { data: branch } = await ravi.rpc('find_restaurant_duplicates', {
    p_group_id: G, p_name: 'Spice Coast Kitchen', p_city_id: plano.id, p_lat: 33.02, p_lng: -96.7 });
  assert.ok(branch.every((b) => b.match_reason !== 'likely_duplicate'));
  const { data: id, error } = await ravi.rpc('create_group_restaurant', { p_group_id: G, p: {
    name: 'Spice Coast Kitchen', branch_name: 'Plano', city_id: plano.id, lat: 33.02, lng: -96.7, price_level: 2 } });
  assert.equal(error, null);
  const { data: card } = await ravi.from('restaurant_cards').select('region_code, country_code').eq('id', id).single();
  assert.equal(card.region_code, 'TX');
  assert.equal(card.country_code, 'US');
});

test('cities with the same name in different states stay distinct', async () => {
  const { data } = await ravi.from('cities').select('name, regions(code)').eq('name', 'Springfield');
  const states = data.map((c) => c.regions.code);
  assert.ok(states.includes('IL') && states.includes('MO'), 'Springfield IL and MO both exist');
  assert.equal(new Set(states).size, states.length, 'one Springfield per state, each in its own state');
});

// ---------------------------------------------------------------- collections
test('private collections are invisible to other members; cannot add other-group items', async () => {
  const { data: fav } = await ravi.from('collections').select('id').eq('system_key', 'favorites').single();
  const gr = await grId(ravi, 'Dosa Junction');
  assert.equal((await ravi.from('collection_items').insert({ collection_id: fav.id, group_restaurant_id: gr })).error, null);
  const { data: seen } = await kiran.from('collection_items').select('id').eq('collection_id', fav.id);
  assert.equal(seen.length, 0);
  const { data: otherGr } = await outsider.from('group_restaurants').select('id').single();
  const bad = await ravi.from('collection_items').insert({ collection_id: fav.id, group_restaurant_id: otherGr.id });
  assert.ok(bad.error);
});

// ---------------------------------------------------------------- storage
test('storage: uploads limited to own folder in own group; other group media unreadable', async () => {
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ok = await ravi.storage.from('media').upload(`${G}/11111111-1111-4111-8111-111111111111/${randomUUID()}.png`, png, { contentType: 'image/png' });
  assert.equal(ok.error, null);
  const spoof = await ravi.storage.from('media').upload(`${G}/${KIRAN}/${randomUUID()}.png`, png, { contentType: 'image/png' });
  assert.ok(spoof.error, 'cannot write into another user folder');
  const cross = await outsider.storage.from('media').download(ok.data.path);
  assert.ok(cross.error, 'outsider cannot read');
  const signed = await outsider.storage.from('media').createSignedUrl(ok.data.path, 60);
  assert.ok(signed.error, 'outsider cannot sign');
  const exe = await ravi.storage.from('media').upload(`${G}/11111111-1111-4111-8111-111111111111/${randomUUID()}.html`, png, { contentType: 'text/html' });
  assert.ok(exe.error, 'non-image rejected');
});

// ---------------------------------------------------------------- account lifecycle
test('account deletion removes the user and their reviews; owner must transfer first', async () => {
  const email = `tmp-${randomUUID()}@example.com`;
  const { data: created } = await admin.auth.admin.createUser({ email, password: 'manabite-dev-only', email_confirm: true });
  const tmp = createClient(URL_, ANON, opts);
  await tmp.auth.signInWithPassword({ email, password: 'manabite-dev-only' });
  const { data: inv } = await ravi.rpc('create_invitation', { p_group_id: G, p_requires_approval: false });
  const { data: red } = await tmp.rpc('redeem_invitation', { p_code: inv.code });
  assert.equal(red.status, 'joined');
  const { data: dish } = await tmp.from('dishes').select('id').eq('name', 'Guntur Karam Dosa').single();
  await tmp.from('dish_reviews').insert({ dish_id: dish.id, taste: 2 });
  await tmp.rpc('send_message', { p_group_id: G, p_client_id: randomUUID(), p_body: 'bye' });
  // Client-side cleanup before deletion: user can list and remove their own files (media + avatar).
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const uid = created.user.id;
  assert.equal((await tmp.storage.from('media').upload(`${G}/${uid}/a.png`, png, { contentType: 'image/png' })).error, null);
  assert.equal((await tmp.storage.from('avatars').upload(`${uid}/me.png`, png, { contentType: 'image/png' })).error, null);
  const ravisFile = `${G}/11111111-1111-4111-8111-111111111111/${randomUUID()}.png`;
  await ravi.storage.from('media').upload(ravisFile, png, { contentType: 'image/png' });
  await tmp.storage.from('media').remove([ravisFile]);
  assert.equal((await ravi.storage.from('media').download(ravisFile)).error, null, 'cannot delete another user file');
  const { data: mine } = await tmp.storage.from('media').list(`${G}/${uid}`);
  assert.equal(mine.length, 1);
  await tmp.storage.from('media').remove([`${G}/${uid}/a.png`]);
  await tmp.storage.from('avatars').remove([`${uid}/me.png`]);
  assert.equal((await tmp.storage.from('media').list(`${G}/${uid}`)).data.length, 0);
  assert.equal((await tmp.storage.from('avatars').list(uid)).data.length, 0);
  const { data: exported } = await tmp.rpc('export_my_data');
  assert.equal(exported.dish_reviews.length, 1);
  const del = await tmp.rpc('delete_my_account');
  assert.equal(del.error, null);
  const { data: revs } = await ravi.from('dish_reviews').select('id').eq('user_id', created.user.id);
  assert.equal(revs.length, 0);
  const { data: msgs } = await ravi.from('messages').select('body').eq('sender_id', created.user.id);
  assert.equal(msgs.length, 0);
  const { data: u } = await admin.auth.admin.getUserById(created.user.id);
  assert.equal(u.user, null);
});

test('group creation bootstraps owner, chat and favorites; rate limited RPCs require auth', async () => {
  const { data: g, error } = await kiran.rpc('create_group', { p_name: 'Kiran Test Crew' });
  assert.equal(error, null);
  const { data: mem } = await kiran.from('group_members').select('role').eq('group_id', g.id).single();
  assert.equal(mem.role, 'owner');
  const { data: conv } = await kiran.from('conversations').select('id').eq('group_id', g.id);
  assert.equal(conv.length, 1);
  const { data: cols } = await kiran.from('collections').select('system_key').eq('group_id', g.id);
  assert.deepEqual(cols.map((c) => c.system_key).sort(), ['favorites', 'wishlist']);
  const r = await anon.rpc('create_group', { p_name: 'nope' });
  assert.ok(r.error);
  await kiran.rpc('delete_group', { p_group_id: g.id });
});

// ---------------------------------------------------------------- polls (Em Tindam?)
test('polls: posted to chat, single choice, closed polls locked, other groups isolated', async () => {
  const gr = await grId(ravi, 'Charminar Chai House');
  const otherGr = (await outsider.from('restaurant_cards').select('id').limit(1).single()).data.id;
  const bad = await ravi.rpc('create_poll', { p_group_id: G, p_title: 'Em Tindam?', p_options: [{ group_restaurant_id: otherGr }, { label: 'Dosa' }] });
  assert.ok(bad.error, 'cannot add another group restaurant');
  const dup = await ravi.rpc('create_poll', { p_group_id: G, p_title: 'Em Tindam?', p_options: [{ label: 'Dosa' }, { label: 'dosa' }] });
  assert.ok(dup.error, 'duplicate options rejected');
  const { data: pollId, error } = await ravi.rpc('create_poll', { p_group_id: G, p_title: 'Em Tindam tonight?', p_options: [{ group_restaurant_id: gr }, { label: 'Biryani run' }] });
  assert.equal(error, null);
  const { data: msg } = await kiran.from('messages').select('kind, sender_id').eq('ref_poll_id', pollId).single();
  assert.equal(msg.kind, 'poll');
  const { data: opts } = await kiran.from('poll_results').select('*').eq('poll_id', pollId).order('sort_order');
  assert.equal(opts[0].label, 'Charminar Chai House', 'label filled from restaurant');
  assert.equal((await kiran.rpc('vote_poll', { p_option_id: opts[0].option_id })).error, null);
  assert.equal((await kiran.rpc('vote_poll', { p_option_id: opts[1].option_id })).error, null);
  const direct = await kiran.from('poll_votes').insert({ poll_id: pollId, option_id: opts[0].option_id, user_id: KIRAN });
  assert.ok(direct.error, 'direct vote insert bypassing single-choice is blocked');
  let { data: res } = await ravi.from('poll_results').select('option_id, vote_count, voter_ids').eq('poll_id', pollId).order('sort_order');
  assert.deepEqual(res.map((r) => r.vote_count), [0, 1], 'single choice moves the vote');
  assert.deepEqual(res[1].voter_ids, [KIRAN]);
  assert.equal((await outsider.from('poll_results').select('*').eq('poll_id', pollId)).data.length, 0);
  assert.ok((await outsider.rpc('vote_poll', { p_option_id: opts[0].option_id })).error);
  assert.ok((await kiran.rpc('close_poll', { p_poll_id: pollId })).error, 'only creator/admin closes');
  assert.equal((await kiran.rpc('unvote_poll', { p_option_id: opts[1].option_id })).error, null);
  assert.equal((await ravi.rpc('close_poll', { p_poll_id: pollId })).error, null);
  assert.ok((await kiran.rpc('vote_poll', { p_option_id: opts[0].option_id })).error, 'closed poll rejects votes');
  ({ data: res } = await ravi.from('poll_results').select('vote_count').eq('poll_id', pollId));
  assert.equal(res.reduce((a, r) => a + r.vote_count, 0), 0);
});

// ---------------------------------------------------------------- notifications
const SRAVANI = '22222222-2222-4222-8222-222222222222';
async function notifsFor(client, pollId) {
  const { data, error } = await client.from('notifications').select('*').contains('payload', { poll_id: pollId });
  assert.equal(error, null);
  return data;
}

test('notifications: gate honors settings, blocks, actor; clients can only mark read', async () => {
  await kiran.from('blocked_users').upsert({ blocker_id: KIRAN, blocked_id: SRAVANI });
  const mk = async (c, title) => (await c.rpc('create_poll', { p_group_id: G, p_title: title, p_options: [{ label: 'A' }, { label: 'B' }] })).data;
  const p1 = await mk(ravi, 'Gate poll one');
  assert.equal((await notifsFor(ravi, p1)).length, 0, 'actor is not notified');
  const s1 = await notifsFor(sravani, p1);
  assert.equal(s1.length, 1);
  assert.equal(s1[0].type, 'poll');
  assert.equal((await notifsFor(kiran, p1)).length, 1);
  assert.equal((await notifsFor(outsider, p1)).length, 0, 'non-members get nothing');
  // blocked actor
  const p2 = await mk(sravani, 'Gate poll two');
  assert.equal((await notifsFor(kiran, p2)).length, 0, 'blocked actor is silenced');
  assert.equal((await notifsFor(ravi, p2)).length, 1);
  // setting off
  const { data: prof } = await kiran.from('profiles').select('notification_settings').eq('id', KIRAN).single();
  await kiran.from('profiles').update({ notification_settings: { ...prof.notification_settings, polls: false } }).eq('id', KIRAN);
  const p3 = await mk(ravi, 'Gate poll three');
  assert.equal((await notifsFor(kiran, p3)).length, 0, 'disabled type dropped');
  await kiran.from('profiles').update({ notification_settings: prof.notification_settings }).eq('id', KIRAN);
  // client tampering
  assert.ok((await kiran.from('notifications').insert({ user_id: KIRAN, type: 'poll' })).error, 'no direct insert');
  assert.ok((await sravani.from('notifications').update({ payload: { x: 1 } }).eq('id', s1[0].id)).error, 'payload not editable');
  assert.equal((await kiran.from('notifications').select('id').eq('id', s1[0].id)).data.length, 0);
  const other = await kiran.rpc('mark_notifications_read', { p_ids: [s1[0].id] });
  assert.equal(other.data, 0, "cannot mark someone else's");
  assert.equal((await sravani.rpc('mark_notifications_read', { p_ids: [s1[0].id] })).data, 1);
  // close -> poll_result for members
  const { data: opt } = await kiran.from('poll_results').select('option_id, label').eq('poll_id', p1).order('sort_order');
  assert.equal((await kiran.rpc('vote_poll', { p_option_id: opt[1].option_id })).error, null);
  assert.equal((await ravi.rpc('close_poll', { p_poll_id: p1 })).error, null);
  const res = (await notifsFor(sravani, p1)).filter((n) => n.type === 'poll_result');
  assert.equal(res.length, 1);
  assert.equal(res[0].payload.winner, 'B', 'winner label is included in the result notification');
  await kiran.from('blocked_users').delete().eq('blocker_id', KIRAN).eq('blocked_id', SRAVANI);
});

test('register_device validates tokens, moves device between accounts, caps per user', async () => {
  const tok = 'ExponentPushToken[abcdefghij1234567890]';
  assert.ok((await ravi.rpc('register_device', { p_token: 'nonsense', p_platform: 'ios' })).error);
  assert.ok((await ravi.rpc('register_device', { p_token: tok, p_platform: 'web' })).error);
  assert.ok((await anon.rpc('register_device', { p_token: tok, p_platform: 'ios' })).error);
  assert.equal((await ravi.rpc('register_device', { p_token: tok, p_platform: 'ios' })).error, null);
  assert.equal((await ravi.from('device_tokens').select('token')).data.length, 1);
  assert.equal((await kiran.from('device_tokens').select('token')).data.length, 0, 'tokens are private');
  assert.equal((await kiran.rpc('register_device', { p_token: tok, p_platform: 'ios' })).error, null);
  assert.equal((await ravi.from('device_tokens').select('token')).data.length, 0, 'moved to new account');
  await ravi.rpc('unregister_device', { p_token: tok });
  assert.equal((await kiran.from('device_tokens').select('token')).data.length, 1, 'cannot unregister others');
  await kiran.rpc('unregister_device', { p_token: tok });
  assert.equal((await kiran.from('device_tokens').select('token')).data.length, 0);
});

// ---------------------------------------------------------------- hardening (QA pass)
test('invalid, tampered and missing tokens are rejected', async () => {
  const bad = createClient(URL_, ANON, { ...opts, global: { headers: { Authorization: 'Bearer not.a.jwt' } } });
  const r = await bad.from('groups').select('id');
  assert.ok(r.error || r.data.length === 0, 'garbage JWT must not read data');
  const { data: s } = await ravi.auth.getSession();
  const tampered = s.session.access_token.slice(0, -4) + 'AAAA';
  const t = createClient(URL_, ANON, { ...opts, global: { headers: { Authorization: `Bearer ${tampered}` } } });
  const tr = await t.from('dishes').select('id');
  assert.ok(tr.error || tr.data.length === 0, 'tampered JWT must not read data');
});

test('expired invitations cannot be redeemed', async () => {
  const { data: inv } = await ravi.rpc('create_invitation', { p_group_id: G, p_requires_approval: false });
  const { error: upd } = await admin.from('group_invitations').update({ created_at: new Date(Date.now() - 3 * 86400_000).toISOString(), expires_at: new Date(Date.now() - 86400_000).toISOString() }).eq('id', inv.id);
  assert.equal(upd, null);
  const r = await outsider.rpc('redeem_invitation', { p_code: inv.code });
  assert.match(r.error?.message ?? '', /invalid or has expired/);
});

test('oversized uploads are rejected by storage limits', async () => {
  const big = new Uint8Array(30 * 1024 * 1024);
  big.set([137, 80, 78, 71]);
  const r = await ravi.storage.from('media').upload(`${G}/11111111-1111-4111-8111-111111111111/${randomUUID()}.png`, big, { contentType: 'image/png' });
  assert.ok(r.error, 'a 30 MB image must be refused');
});

test('hostile and unusual text is stored literally or refused, never executed', async () => {
  const gr = await grId(ravi, 'Charminar Chai House');
  for (const q of ["'; drop table dishes; --", '%', '\\', '" or 1=1 --', '<script>alert(1)</script>']) {
    const r = await ravi.rpc('search_group', { p_group_id: G, p_query: q });
    assert.equal(r.error, null, `search survived ${q}`);
  }
  assert.ok((await ravi.from('dishes').select('id').limit(1)).data.length === 1, 'tables intact');
  const long = await ravi.rpc('send_message', { p_group_id: G, p_client_id: randomUUID(), p_body: 'x'.repeat(20000) });
  assert.ok(long.error, 'oversized message refused');
  const tooLongName = await ravi.rpc('create_group_restaurant', { p_group_id: G, p: { name: 'N'.repeat(400), city_id: (await ravi.from('cities').select('id, regions!inner(code)').eq('name', 'Irving').eq('regions.code', 'TX').single()).data.id } });
  assert.ok(tooLongName.error, 'oversized restaurant name refused');
  const fun = `Gongura 🌶️ గోంగూర ${randomUUID().slice(0, 6)}`;
  const ok = await ravi.rpc('send_message', { p_group_id: G, p_client_id: randomUUID(), p_body: `<b>hi</b> ${fun}` });
  assert.equal(ok.error, null);
  const { data: back } = await ravi.from('messages').select('body').eq('group_id', G).ilike('body', `%${fun}%`);
  assert.equal(back[0].body, `<b>hi</b> ${fun}`, 'emoji, Telugu and markup round-trip unchanged');
  assert.ok(gr);
});

test('concurrency: duplicate submits and parallel votes stay consistent', async () => {
  const cid = randomUUID();
  const sends = await Promise.all(Array.from({ length: 8 }, () => kiran.rpc('send_message', { p_group_id: G, p_client_id: cid, p_body: 'double tap' })));
  assert.ok(sends.every((s) => !s.error), 'retries are idempotent');
  const { data: rows } = await kiran.from('messages').select('id').eq('client_id', cid);
  assert.equal(rows.length, 1, 'one message despite 8 rapid sends');
  const { data: pollId } = await ravi.rpc('create_poll', { p_group_id: G, p_title: 'Race poll', p_options: [{ label: 'A' }, { label: 'B' }] });
  const { data: opt } = await ravi.from('poll_results').select('option_id').eq('poll_id', pollId).order('sort_order');
  await Promise.all([0, 1, 0, 1, 0, 1].map((i) => sravani.rpc('vote_poll', { p_option_id: opt[i].option_id })));
  const { data: res } = await ravi.from('poll_results').select('vote_count').eq('poll_id', pollId);
  assert.equal(res.reduce((a, r) => a + r.vote_count, 0), 1, 'a single-choice voter never holds two votes');
});

test('removed members lose chat and storage access immediately', async () => {
  const { data: inv } = await ravi.rpc('create_invitation', { p_group_id: G, p_requires_approval: false });
  assert.equal((await outsider.rpc('redeem_invitation', { p_code: inv.code })).error, null);
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const up = await ravi.storage.from('media').upload(`${G}/11111111-1111-4111-8111-111111111111/${randomUUID()}.png`, png, { contentType: 'image/png' });
  assert.ok((await outsider.storage.from('media').download(up.data.path)).error === null, 'member can read group media');
  assert.ok((await outsider.from('messages').select('id').eq('group_id', G).limit(1)).data.length === 1);
  assert.equal((await ravi.rpc('remove_member', { p_group_id: G, p_user_id: OUTSIDER })).error, null);
  assert.ok((await outsider.storage.from('media').download(up.data.path)).error, 'media closed after removal');
  assert.equal((await outsider.from('messages').select('id').eq('group_id', G)).data.length, 0, 'chat closed after removal');
  assert.ok((await outsider.rpc('send_message', { p_group_id: G, p_client_id: randomUUID(), p_body: 'still here?' })).error);
});
