const HOST = process.env.EXPO_PUBLIC_JITSI_HOST ?? 'meet.jit.si';

/** One stable Jitsi room per group. The room name is derived from the group id, so only people who have the link join. */
export function callUrl(groupId: string): string {
  return `https://${HOST}/ManaBite-${groupId.replace(/-/g, '')}`;
}
