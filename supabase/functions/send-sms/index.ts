// Supabase Auth "Send SMS" hook (HTTPS). Sends sign-in codes through SMS Gateway for Android
// (open source, https://sms-gate.app): the code is texted from Alpha's own Android phone and plan. Free.
// Secrets (never in git): SEND_SMS_HOOK_SECRET ("v1,whsec_..." from Auth > Hooks),
// SMSGATE_USERNAME / SMSGATE_PASSWORD (shown in the gateway app under Cloud server).
// Deploy: `supabase functions deploy send-sms --no-verify-jwt` (Auth signs the request itself).
import { Webhook } from 'npm:standardwebhooks@1.0.0';

const API = Deno.env.get('SMSGATE_URL') ?? 'https://api.sms-gate.app/3rdparty/v1/messages';

const fail = (status: number, message: string) =>
  new Response(JSON.stringify({ error: { http_code: status, message } }), { status, headers: { 'Content-Type': 'application/json' } });

export function smsText(otp: string) {
  return `${otp} is your ManaBite code. It expires soon. Don't share it.`;
}

/** Auth stores numbers without the leading +; the gateway wants E.164. */
export function toE164(phone: string) {
  const digits = phone.replace(/[^\d]/g, '');
  return digits ? `+${digits}` : '';
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('SEND_SMS_HOOK_SECRET');
  const user = Deno.env.get('SMSGATE_USERNAME');
  const pass = Deno.env.get('SMSGATE_PASSWORD');
  if (!secret || !user || !pass) return fail(500, 'SMS is not set up yet');

  const body = await req.text();
  let event: { user?: { phone?: string }; sms?: { otp?: string } };
  try {
    const wh = new Webhook(secret.replace(/^v1,whsec_/, ''));
    event = wh.verify(body, Object.fromEntries(req.headers)) as typeof event;
  } catch {
    return fail(401, 'Bad signature');
  }

  const to = toE164(event.user?.phone ?? '');
  const otp = event.sms?.otp ?? '';
  if (!to || !/^\d{4,10}$/.test(otp)) return fail(400, 'Missing phone or code');

  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${btoa(`${user}:${pass}`)}` },
    body: JSON.stringify({ textMessage: { text: smsText(otp) }, phoneNumbers: [to], ttl: 600 }),
  });
  if (!res.ok) {
    console.error('sms gateway', res.status, (await res.text()).slice(0, 200));
    return fail(502, 'Could not send the text. Try again in a minute, or use email.');
  }
  return new Response('{}', { headers: { 'Content-Type': 'application/json' } });
});
