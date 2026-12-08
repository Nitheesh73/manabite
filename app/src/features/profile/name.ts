import { useAuth } from '../auth/AuthProvider';
import { useMyProfile } from './hooks';

/** The profile name is auto-filled from the email prefix at sign-up. That is not a real name, so treat it as "not set yet". */
export function isPlaceholderName(displayName: string | null | undefined, email: string | null | undefined): boolean {
  const n = (displayName ?? '').trim().toLowerCase();
  if (!n || n === 'foodie') return true;
  const prefix = (email ?? '').split('@')[0]?.toLowerCase();
  return !!prefix && n === prefix.slice(0, 50);
}

export function useDisplayName() {
  const { session } = useAuth();
  const profile = useMyProfile();
  const raw = profile.data?.display_name;
  const missing = profile.isSuccess && isPlaceholderName(raw, session?.user.email);
  return { name: missing ? '' : raw ?? '', missing, profile };
}
