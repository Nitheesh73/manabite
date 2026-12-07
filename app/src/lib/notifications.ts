import type { Tables } from './supabase';

export type AppNotification = Tables<'notifications'>;
export type NotificationSettings = {
  messages: boolean; mentions: boolean; replies: boolean; recommendations: boolean; polls: boolean; invitations: boolean;
  show_previews: boolean; quiet_hours: { start: string; end: string; tz: string } | null;
};
export const DEFAULT_SETTINGS: NotificationSettings = {
  messages: true, mentions: true, replies: true, recommendations: true, polls: true, invitations: true, show_previews: false, quiet_hours: null,
};
const TOGGLES = ['mentions', 'replies', 'recommendations', 'polls', 'invitations'] as const;
export type ToggleKey = (typeof TOGGLES)[number];
export const TOGGLE_KEYS: readonly ToggleKey[] = TOGGLES;

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function parseSettings(raw: unknown): NotificationSettings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const s = { ...DEFAULT_SETTINGS };
  for (const k of ['messages', 'mentions', 'replies', 'recommendations', 'polls', 'invitations', 'show_previews'] as const) {
    if (typeof o[k] === 'boolean') s[k] = o[k];
  }
  const q = o.quiet_hours as Record<string, unknown> | null | undefined;
  if (q && typeof q.start === 'string' && typeof q.end === 'string' && HHMM.test(q.start) && HHMM.test(q.end)) {
    s.quiet_hours = { start: q.start, end: q.end, tz: typeof q.tz === 'string' ? q.tz : 'UTC' };
  }
  return s;
}

const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
const pl = (n: Pick<AppNotification, 'payload'>) => (n.payload && typeof n.payload === 'object' && !Array.isArray(n.payload) ? (n.payload as Record<string, unknown>) : {});

/** In-app destination for a notification (null = nothing to open). */
export function notificationRoute(n: Pick<AppNotification, 'type' | 'payload'>): string | null {
  const p = pl(n);
  switch (n.type) {
    case 'poll': case 'poll_result': return str(p.poll_id) ? `/poll/${str(p.poll_id)}` : null;
    case 'recommendation': return str(p.group_restaurant_id) ? `/restaurant/${str(p.group_restaurant_id)}` : null;
    case 'mention': case 'reply': case 'message': return '/(tabs)/chat';
    case 'join_request': return '/settings/group';
    case 'invitation': return '/(tabs)/index';
    default: return null;
  }
}

export function notificationText(n: Pick<AppNotification, 'type' | 'payload'>, actor?: string | null): { emoji: string; title: string; body?: string } {
  const p = pl(n);
  const who = actor || 'Someone';
  switch (n.type) {
    case 'poll': return { emoji: '🗳️', title: `${who} started a poll`, body: str(p.title) ?? undefined };
    case 'poll_result': return { emoji: '🏆', title: str(p.winner) ? `Poll result: ${str(p.winner)}` : 'Poll closed', body: str(p.title) ?? undefined };
    case 'recommendation': return { emoji: '📍', title: `${who} saved ${str(p.name) ?? 'a new place'}` };
    case 'mention': return { emoji: '💬', title: `${who} mentioned you` };
    case 'reply': return { emoji: '↩️', title: `${who} replied to you` };
    case 'message': return { emoji: '💬', title: `${who} sent a message` };
    case 'join_request': return { emoji: '🙋', title: 'Someone wants to join the group' };
    case 'invitation': return { emoji: '🎉', title: `You're in ${str(p.group_name) ?? 'the group'}` };
    default: return { emoji: '🔔', title: 'Update from your group' };
  }
}

/** Who caused it, for avatar/name lookup. */
export function notificationActorId(n: Pick<AppNotification, 'payload'>): string | null {
  const p = pl(n);
  return str(p.actor_id) ?? str(p.sender_id) ?? str(p.user_id);
}
