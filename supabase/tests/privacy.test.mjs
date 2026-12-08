// Privacy, moderation and data-rights tests against a LOCAL Supabase stack.
// Run: npx supabase db reset && node --test supabase/tests/privacy.test.mjs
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

const visitsSeenBy = async (client, userId) => {
  const { data, error } = await client.from('visits').select('id').eq('user_id', userId);
  if (error) return 0; // a denied read counts as "cannot see"; positive assertions elsewhere prove the rows exist
  return data.length;
};
const RAVI = '11111111-1111-4111-8111-111111111111';
const SRAVANI = '22222222-2222-4222-8222-222222222222';

// ---------------------------------------------------------------- privacy switches enforced server-side
test('hiding visit stats hides the visits themselves from group-mates, not just the profile page', async () => {
  assert.ok(await visitsSeenBy(kiran, SRAVANI) >= 1, 'visible by default');
  try {
    const hide = await sravani.from('profiles').update({ stats_visibility: { visits: false, reviews: true, map: true, achievements: true } }).eq('id', SRAVANI);
    assert.equal(hide.error, null);
    assert.equal(await visitsSeenBy(kiran, SRAVANI), 0, 'group-mate cannot read hidden visits via the API');
    assert.equal(await visitsSeenBy(ravi, SRAVANI), 0, 'not even the owner of the group can');
    assert.ok(await visitsSeenBy(sravani, SRAVANI) >= 1, 'owner of the data still sees them');
    // a malformed switch must not break reads for the whole group
    await sravani.from('profiles').update({ stats_visibility: { visits: 'yes' } }).eq('id', SRAVANI);
    const bad = await kiran.from('visits').select('id');
    assert.equal(bad.error, null, 'malformed switch value does not raise');
  } finally {
    await admin.from('profiles').update({ stats_visibility: { visits: true, reviews: true, map: true, achievements: true } }).eq('id', SRAVANI);
  }
  assert.ok(await visitsSeenBy(kiran, SRAVANI) >= 1, 'restored');
});

test('a private profile hides visits from everyone else; outsiders never see visits', async () => {
  const ins = await admin.from('visits').upsert({ group_restaurant_id: await grId(kiran, 'Spice Coast Kitchen', 'Irving'), group_id: G, user_id: KIRAN, visited_on: '2026-01-02' },
    { onConflict: 'group_restaurant_id,user_id,visited_on', ignoreDuplicates: true });
  assert.equal(ins.error, null);
  assert.equal(await visitsSeenBy(ravi, KIRAN), 0, 'kiran has a private profile');
  assert.ok(await visitsSeenBy(kiran, KIRAN) >= 1);
  assert.equal(await visitsSeenBy(outsider, SRAVANI), 0);
  assert.equal(await visitsSeenBy(anon, SRAVANI), 0);
});

test('birthday and private profile fields never leak through member_profiles', async () => {
  const { data } = await ravi.from('member_profiles').select('*').eq('id', KIRAN).single();
  assert.equal(data.bio, null);
  assert.equal(data.hometown, null);
  assert.equal(data.spice_tolerance, null);
  assert.ok(!('birthday' in data), 'birthday column is not exposed');
  const direct = await ravi.from('profiles').select('birthday').eq('id', KIRAN);
  assert.equal(direct.data.length, 0, 'raw profiles are self-only');
});

// ---------------------------------------------------------------- data rights
test('export contains only the caller\'s data across every table we hold', async () => {
  const { data: mine } = await sravani.rpc('export_my_data');
  for (const k of ['profile', 'groups', 'restaurants_added', 'dishes_added', 'restaurant_reviews', 'dish_reviews', 'comments', 'reactions', 'visits',
    'collections', 'collection_items', 'poll_votes', 'polls_created', 'blocked_users', 'reports_filed', 'notifications', 'devices', 'attachments', 'messages']) assert.ok(k in mine, `export has ${k}`);
  assert.equal(mine.profile.id, SRAVANI);
  assert.ok(mine.groups.length >= 1 && mine.visits.length >= 1, 'seeded data is exported (not vacuous)');
  for (const v of mine.visits) assert.equal(v.user_id, SRAVANI);
  const { data: ravis } = await ravi.rpc('export_my_data');
  assert.ok(ravis.visits.length >= 1);
  const mineIds = new Set(mine.visits.map((v) => v.id));
  for (const v of ravis.visits) assert.ok(!mineIds.has(v.id), 'another user\'s export never contains this user\'s visits');
  assert.equal(ravis.profile.id, RAVI);
  const anonCall = await anon.rpc('export_my_data');
  assert.ok(anonCall.error, 'signed-out users cannot export');
});

// ---------------------------------------------------------------- reporting & moderation
test('reports: members can report, duplicates are idempotent, only reporter and admins can read, only admins resolve', async () => {
  const { data: msgs } = await ravi.from('messages').select('id').eq('group_id', G).limit(1);
  const target = msgs[0].id;
  const r1 = await kiran.from('reports').insert({ group_id: G, target_type: 'message', target_id: target, reason: 'spam', details: 'test report' });
  assert.equal(r1.error, null);
  const dup = await kiran.from('reports').insert({ group_id: G, target_type: 'message', target_id: target, reason: 'spam' });
  assert.equal(dup.error?.code, '23505', 'one open report per reporter and target');
  const spoofTarget = randomUUID();
  const spoof = await kiran.from('reports').insert({ group_id: G, reporter_id: RAVI, target_type: 'message', target_id: spoofTarget, reason: 'other' });
  assert.ok(spoof.error || (await admin.from('reports').select('reporter_id').eq('target_id', spoofTarget).single()).data.reporter_id === KIRAN, 'reporter id cannot be forged');
  const out = await outsider.from('reports').insert({ group_id: G, target_type: 'message', target_id: target, reason: 'spam' });
  assert.ok(out.error, 'outsiders cannot report into a group they are not in');
  // visibility
  assert.equal((await sravani.from('reports').select('id').eq('target_id', target)).data.length, 1, 'admin sees it');
  assert.equal((await kiran.from('reports').select('id').eq('target_id', target)).data.length, 1, 'reporter sees their own');
  // a plain member who is not the reporter cannot see it: use outsider and anon
  assert.equal((await outsider.from('reports').select('id').eq('target_id', target)).data.length, 0);
  assert.equal(((await anon.from('reports').select('id')).data ?? []).length, 0);
  // resolve
  const rep = (await sravani.from('reports').select('id').eq('target_id', target).single()).data;
  const bad = await kiran.from('reports').update({ status: 'dismissed' }).eq('id', rep.id).select();
  assert.equal(bad.data?.length ?? 0, 0, 'reporter cannot resolve their own report');
  const ok = await sravani.from('reports').update({ status: 'actioned', resolved_by: SRAVANI, resolved_at: new Date().toISOString() }).eq('id', rep.id).select();
  assert.equal(ok.data.length, 1);
  const rewrite = await sravani.from('reports').update({ reason: 'hate' }).eq('id', rep.id);
  assert.ok(rewrite.error, 'moderators cannot rewrite the report body');
});

test('every reportable target type is accepted by the enum', async () => {
  for (const t of ['message', 'restaurant_review', 'dish_review', 'review_comment', 'profile', 'dish', 'group_restaurant', 'attachment']) {
    const r = await ravi.from('reports').insert({ group_id: G, target_type: t, target_id: randomUUID(), reason: 'other' });
    assert.equal(r.error, null, t);
  }
});

// ---------------------------------------------------------------- blocking
test('blocks: private to the blocker, cannot self-block, cannot block on someone else\'s behalf', async () => {
  const self = await ravi.from('blocked_users').insert({ blocker_id: RAVI, blocked_id: RAVI });
  assert.ok(self.error, 'cannot block yourself');
  const forged = await ravi.from('blocked_users').insert({ blocker_id: SRAVANI, blocked_id: KIRAN });
  assert.ok(forged.error, 'cannot create a block for another user');
  assert.equal((await ravi.from('blocked_users').insert({ blocker_id: RAVI, blocked_id: KIRAN })).error, null);
  assert.equal((await kiran.from('blocked_users').select('*')).data.length, 0, 'the blocked user cannot see who blocked them');
  assert.equal((await ravi.from('blocked_users').select('*')).data.length, 1);
  assert.equal((await ravi.from('blocked_users').delete().match({ blocker_id: RAVI, blocked_id: KIRAN })).error, null);
});
