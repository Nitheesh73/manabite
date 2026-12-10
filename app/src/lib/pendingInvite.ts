import { Platform } from 'react-native';

// A friend taps an invite link (https://manabite.pages.dev/join?code=...) before having an account.
// Sign-in sends them away to fetch a code, so keep the invite here and open it right after sign-in.
const KEY = 'manabite.pendingInvite';

export function cleanInviteCode(raw: string | null | undefined): string {
  return String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
}

/** Web only: remember ?code= from a /join link opened while signed out. Call once at startup. */
export function captureInviteFromUrl(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!/^\/join\/?$/.test(url.pathname)) return;
    const code = cleanInviteCode(url.searchParams.get('code'));
    if (code.length >= 8) window.localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  } catch { /* storage blocked: the friend can still type the code */ }
}

/** The remembered invite code (kept for a day), or null. */
export function peekPendingInvite(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as { code?: string; at?: number } | null;
    if (!v?.code || !v.at || Date.now() - v.at > 86_400_000) return null;
    return v.code;
  } catch { return null; }
}

export function clearPendingInvite(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}
