// Maps backend errors to calm, user-facing messages. Never surfaces SQL text
// for unexpected errors (avoids leaking internals into the UI or logs).
type MaybePgError = { code?: string; message?: string; status?: number; name?: string } | null | undefined;

const SAFE_MESSAGE_CODES = new Set(['P0001', '42501', '22023', 'P0002', '28000']);

export function friendlyError(err: unknown): string {
  const e = err as MaybePgError;
  if (!e) return 'Something went wrong. Please try again.';
  if (e.message && /network request failed|fetch failed|Failed to fetch/i.test(e.message)) {
    return "You're offline or the connection is weak. We'll keep your changes and you can retry.";
  }
  // Supabase Auth errors carry a string code and an HTTP status.
  switch (e.code) {
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many sign-in emails were requested. Wait a few minutes and try again.';
    case 'email_address_not_authorized':
      return 'The built-in email service only sends to the project owner. Custom SMTP must be set up in Supabase to email other addresses.';
    case 'email_address_invalid':
      return 'That email address was not accepted. Check it and try again.';
    case 'signup_disabled':
      return 'New sign-ups are turned off right now.';
    case 'otp_expired':
      return 'That code expired or is wrong. Request a new one.';
  }
  if (e.name === 'AuthApiError' || (typeof e.status === 'number' && e.status >= 400 && typeof e.code === 'string' && !/^\d{5}$|^P\d{4}$/.test(e.code))) {
    if (e.status === 500 || /sending .*email|smtp/i.test(e.message ?? '')) {
      return `The sign-in email could not be sent. The email service may not be set up yet (ref: ${e.code ?? e.status}).`;
    }
    return `Sign-in failed (ref: ${e.code ?? e.status ?? 'unknown'}). Please try again.`;
  }
  switch (e.code) {
    case 'P0429':
      return "You're doing that a bit fast. Please wait a moment and try again.";
    case '23505':
      return e.message && !/duplicate key/i.test(e.message) ? e.message : 'That already exists.';
    case '23514':
      return 'Some details look invalid. Please check and try again.';
    case 'PGRST116':
      return "We couldn't find that. It may have been removed.";
  }
  if (e.code && SAFE_MESSAGE_CODES.has(e.code) && e.message) return e.message;
  return 'Something went wrong. Please try again.';
}

export function isAuthError(err: unknown): boolean {
  const e = err as MaybePgError;
  return e?.code === '28000' || /JWT expired|invalid JWT|refresh token/i.test(e?.message ?? '');
}
