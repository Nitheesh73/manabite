// Sends an Expo push for each new row in public.notifications.
// Trigger: Database Webhook (INSERT on notifications) with header `x-webhook-secret: $PUSH_WEBHOOK_SECRET`.
// Respects quiet hours; previews are off unless the user opted in; review text is never included.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const SECRET = Deno.env.get('PUSH_WEBHOOK_SECRET');
const GENERIC = 'New activity in your group';

type Quiet = { start: string; end: string; tz: string } | null;
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export function inQuietHours(q: Quiet, now = new Date()): boolean {
  if (!q) return false;
  let cur: number;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: q.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
    cur = toMin(parts);
  } catch { return false; }
  const s = toMin(q.start), e = toMin(q.end);
  return s <= e ? cur >= s && cur < e : cur >= s || cur < e;
}

function preview(type: string, p: Record<string, unknown>): { title: string; body: string } {
  const s = (v: unknown) => (typeof v === 'string' ? v.slice(0, 80) : '');
  switch (type) {
    case 'poll': return { title: 'New Em Tindam? poll', body: s(p.title) || GENERIC };
    case 'poll_result': return { title: 'Poll result', body: s(p.winner) ? `${s(p.winner)} won` : 'Poll closed' };
    case 'recommendation': return { title: 'New place saved', body: s(p.name) || GENERIC };
    case 'mention': return { title: 'You were mentioned', body: GENERIC };
    case 'reply': return { title: 'New reply', body: GENERIC };
    case 'invitation': return { title: 'You are in!', body: s(p.group_name) || GENERIC };
    case 'join_request': return { title: 'Join request', body: 'Someone wants to join your group' };
    default: return { title: 'ManaBite', body: GENERIC };
  }
}

Deno.serve(async (req) => {
  if (!SECRET || req.headers.get('x-webhook-secret') !== SECRET) return new Response('forbidden', { status: 403 });
  const rec = (await req.json().catch(() => null))?.record;
  if (!rec?.user_id || !rec?.id) return new Response('bad request', { status: 400 });

  const [{ data: profile }, { data: devices }] = await Promise.all([
    db.from('profiles').select('notification_settings').eq('id', rec.user_id).single(),
    db.from('device_tokens').select('token').eq('user_id', rec.user_id),
  ]);
  if (!devices?.length) return new Response('no devices');
  const settings = (profile?.notification_settings ?? {}) as { show_previews?: boolean; quiet_hours?: Quiet };
  if (inQuietHours(settings.quiet_hours ?? null)) return new Response('quiet hours');

  const { title, body } = settings.show_previews === true ? preview(rec.type, rec.payload ?? {}) : { title: 'ManaBite', body: GENERIC };
  const messages = devices.map((d) => ({
    to: d.token, title, body, sound: null, channelId: 'default', priority: 'normal',
    data: { type: rec.type, payload: { poll_id: rec.payload?.poll_id, group_restaurant_id: rec.payload?.group_restaurant_id } },
  }));
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(messages),
  });
  const out = await res.json().catch(() => null);
  // Drop tokens Expo says are dead.
  const dead: string[] = [];
  (out?.data ?? []).forEach((t: { status: string; details?: { error?: string } }, i: number) => {
    if (t.status === 'error' && t.details?.error === 'DeviceNotRegistered') dead.push(devices[i].token);
  });
  if (dead.length) await db.from('device_tokens').delete().in('token', dead);
  return new Response(JSON.stringify({ sent: messages.length, dropped: dead.length }), { headers: { 'content-type': 'application/json' } });
});
