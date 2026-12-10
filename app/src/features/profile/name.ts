import { useAuth } from '../auth/AuthProvider';
import { useMyProfile } from './hooks';

/** The profile name is auto-filled from the email prefix at sign-up. That is not a real name, so treat it as "not set yet". */
export function isPlaceholderName(displayName: string | null | undefined, email: string | null | undefined): boolean {
  const n = (displayName ?? '').trim();
  if (!n || n.toLowerCase() === 'foodie') return true;
  // Case-sensitive on purpose: sign-up copies the (lowercase) email prefix, so "ravi" is the auto-fill,
  // while a member who types "Ravi" has chosen it and must not be asked again.
  const prefix = (email ?? '').split('@')[0] ?? '';
  return !!prefix && n === prefix.slice(0, 50);
}

/** The name a member typed, made distinct from the auto-fill when it matches it (so the prompt doesn't come back). */
export function chosenName(typed: string, email: string | null | undefined): string {
  const t = typed.trim();
  if (!t) return t;
  const fixed = isPlaceholderName(t, email) && t.toLowerCase() !== 'foodie' ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  return fixed;
}

export function useDisplayName() {
  const { session } = useAuth();
  const profile = useMyProfile();
  const raw = profile.data?.display_name;
  const missing = profile.isSuccess && isPlaceholderName(raw, session?.user.email);
  return { name: missing ? '' : raw ?? '', missing, profile };
}
