/** Extracts @mentions for known member usernames / display names (unit tested). */
export function extractMentions(body: string, members: { user_id: string; username?: string | null; display_name?: string | null }[]): string[] {
  const tokens = new Set((body.match(/@([\p{L}\p{N}_.]{2,30})/gu) ?? []).map((t) => t.slice(1).toLowerCase()));
  return members
    .filter((m) => (m.username && tokens.has(m.username.toLowerCase())) || (m.display_name && tokens.has(m.display_name.toLowerCase().replace(/\s+/g, ''))))
    .map((m) => m.user_id);
}
