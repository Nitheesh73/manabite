// Maps backend errors to calm, user-facing messages. Never surfaces SQL text
// for unexpected errors (avoids leaking internals into the UI or logs).
type MaybePgError = { code?: string; message?: string } | null | undefined;

const SAFE_MESSAGE_CODES = new Set(['P0001', '42501', '22023', 'P0002', '28000']);

export function friendlyError(err: unknown): string {
  const e = err as MaybePgError;
  if (!e) return 'Something went wrong. Please try again.';
  if (e.message && /network request failed|fetch failed|Failed to fetch/i.test(e.message)) {
    return "You're offline or the connection is weak. We'll keep your changes and you can retry.";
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
