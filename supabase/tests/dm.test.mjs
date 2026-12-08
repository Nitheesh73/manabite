// Direct (1:1) chat tests against a LOCAL Supabase stack.
// Run: npx supabase db reset && node --test supabase/tests/dm.test.mjs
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

const RAVI = '11111111-1111-4111-8111-111111111111';
const SRAVANI = '22222222-2222-4222-8222-222222222222';

test('two group-mates can chat privately; nobody else can read, write or even see the conversation', async () => {
  const { data: conv, error } = await ravi.rpc('open_direct_chat', { p_other: SRAVANI });
  assert.equal(error, null);
  const again = await sravani.rpc('open_direct_chat', { p_other: RAVI });
  assert.equal(again.data, conv, 'same conversation from either side (idempotent)');
  const cid = randomUUID();
  const sent = await ravi.rpc('send_direct_message', { p_conversation_id: conv, p_client_id: cid, p_body: 'hello da' });
  assert.equal(sent.error, null);
  const dup = await ravi.rpc('send_direct_message', { p_conversation_id: conv, p_client_id: cid, p_body: 'hello da' });
  assert.equal(dup.data.id, sent.data.id, 'idempotent per client id');
  assert.equal((await sravani.from('direct_messages').select('body').eq('conversation_id', conv)).data[0].body, 'hello da');
  // a third group member, an outsider and anon see nothing
  for (const who of [kiran, outsider]) {
    assert.equal(((await who.from('direct_messages').select('id')).data ?? []).length, 0);
    assert.equal(((await who.from('conversations').select('id').eq('id', conv)).data ?? []).length, 0);
    assert.ok((await who.rpc('send_direct_message', { p_conversation_id: conv, p_client_id: randomUUID(), p_body: 'intrude' })).error, 'cannot write');
    assert.ok((await who.rpc('mark_direct_read', { p_conversation_id: conv })).error, 'cannot touch read cursor');
  }
  assert.ok((await anon.rpc('open_direct_chat', { p_other: RAVI })).error);
  assert.equal(((await anon.from('direct_messages').select('id')).data ?? []).length, 0);
  // no direct table writes
  assert.ok((await ravi.from('direct_messages').insert({ conversation_id: conv, sender_id: RAVI, client_id: randomUUID(), body: 'x' })).error, 'inserts only via RPC');
  assert.ok((await ravi.from('direct_messages').update({ body: 'edited' }).eq('id', sent.data.id)).error, 'updates only via RPC');
  // group helpers ignore direct chats
  const { data: unread } = await sravani.rpc('unread_counts');
  assert.ok(!unread.some((u) => u.conversation_id === conv));
  // unread + read
  const chats = (await sravani.rpc('my_direct_chats')).data;
  assert.equal(chats.length, 1);
  assert.equal(chats[0].unread, 1);
  assert.equal(chats[0].other_id, RAVI);
  await sravani.rpc('mark_direct_read', { p_conversation_id: conv });
  assert.equal((await sravani.rpc('my_direct_chats')).data[0].unread, 0);
  // notification went to the recipient only, with no message text
  const { data: n } = await sravani.from('notifications').select('payload').eq('type', 'message').order('created_at', { ascending: false }).limit(1);
  assert.equal(n[0].payload.direct, true);
  assert.ok(!('body' in n[0].payload));
});

test('only people who share a group can start a chat; self, strangers and blocked users are refused', async () => {
  assert.ok((await ravi.rpc('open_direct_chat', { p_other: RAVI })).error, 'not yourself');
  assert.ok((await ravi.rpc('open_direct_chat', { p_other: OUTSIDER })).error, 'strangers refused');
  assert.ok((await outsider.rpc('open_direct_chat', { p_other: RAVI })).error);
  await kiran.from('blocked_users').insert({ blocker_id: KIRAN, blocked_id: RAVI });
  try {
    assert.ok((await ravi.rpc('open_direct_chat', { p_other: KIRAN })).error, 'blocked in either direction');
    assert.ok((await kiran.rpc('open_direct_chat', { p_other: RAVI })).error);
  } finally {
    await kiran.from('blocked_users').delete().match({ blocker_id: KIRAN, blocked_id: RAVI });
  }
});

test('blocking after chatting stops new messages; only the sender can delete their message; empty and oversized bodies are refused', async () => {
  const { data: conv } = await ravi.rpc('open_direct_chat', { p_other: SRAVANI });
  const m = (await ravi.rpc('send_direct_message', { p_conversation_id: conv, p_client_id: randomUUID(), p_body: 'to delete' })).data;
  assert.ok((await sravani.rpc('delete_direct_message', { p_id: m.id })).error, 'recipient cannot delete');
  assert.equal((await ravi.rpc('delete_direct_message', { p_id: m.id })).error, null);
  assert.equal((await sravani.from('direct_messages').select('body, deleted_at').eq('id', m.id).single()).data.body, null);
  assert.ok((await ravi.rpc('send_direct_message', { p_conversation_id: conv, p_client_id: randomUUID(), p_body: '   ' })).error);
  assert.ok((await ravi.rpc('send_direct_message', { p_conversation_id: conv, p_client_id: randomUUID(), p_body: 'x'.repeat(2001) })).error);
  await sravani.from('blocked_users').insert({ blocker_id: SRAVANI, blocked_id: RAVI });
  try {
    assert.ok((await ravi.rpc('send_direct_message', { p_conversation_id: conv, p_client_id: randomUUID(), p_body: 'still there?' })).error, 'blocked sender refused');
    assert.ok((await sravani.rpc('send_direct_message', { p_conversation_id: conv, p_client_id: randomUUID(), p_body: 'hmm' })).error, 'blocker cannot write either');
  } finally {
    await sravani.from('blocked_users').delete().match({ blocker_id: SRAVANI, blocked_id: RAVI });
  }
});

test('leaving every shared group ends the chat; deleting an account removes the chat and export includes sent messages', async () => {
  const email = `tmp-${randomUUID()}@example.com`;
  const { data: created } = await admin.auth.admin.createUser({ email, password: 'manabite-dev-only', email_confirm: true });
  const tmp = createClient(URL_, ANON, opts);
  await tmp.auth.signInWithPassword({ email, password: 'manabite-dev-only' });
  const { data: inv } = await ravi.rpc('create_invitation', { p_group_id: G, p_requires_approval: false });
  assert.equal((await tmp.rpc('redeem_invitation', { p_code: inv.code })).data.status, 'joined');
  const { data: conv, error } = await tmp.rpc('open_direct_chat', { p_other: RAVI });
  assert.equal(error, null);
  await tmp.rpc('send_direct_message', { p_conversation_id: conv, p_client_id: randomUUID(), p_body: 'from the temp user' });
  const exported = (await tmp.rpc('export_my_data')).data;
  assert.equal(exported.direct_messages_sent.length, 1);
  assert.ok('visits' in exported, 'rest of export intact');
  // remove from group: no longer allowed to send
  await admin.from('group_members').delete().match({ group_id: G, user_id: created.user.id });
  assert.ok((await tmp.rpc('send_direct_message', { p_conversation_id: conv, p_client_id: randomUUID(), p_body: 'ghost' })).error, 'no shared group, no messages');
  // rejoin, then delete the account
  const { data: inv2 } = await ravi.rpc('create_invitation', { p_group_id: G, p_requires_approval: false });
  await tmp.rpc('redeem_invitation', { p_code: inv2.code });
  assert.equal((await tmp.rpc('delete_my_account')).error, null);
  assert.equal(((await admin.from('conversations').select('id').eq('id', conv)).data ?? []).length, 0, 'chat removed with the account');
  assert.equal(((await admin.from('direct_messages').select('id').eq('conversation_id', conv)).data ?? []).length, 0);
});
