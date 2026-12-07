/** Poll result summarising (unit tested). */
export interface PollRow {
  option_id: string | null;
  label: string | null;
  vote_count: number | null;
  voter_ids: string[] | null;
  sort_order: number | null;
  group_restaurant_id: string | null;
}

export function summarizePoll<T extends PollRow>(rows: T[], me: string | null | undefined) {
  const sorted = [...rows].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const total = sorted.reduce((a, r) => a + (r.vote_count ?? 0), 0);
  const voters = new Set(sorted.flatMap((r) => r.voter_ids ?? [])).size;
  const top = Math.max(0, ...sorted.map((r) => r.vote_count ?? 0));
  const options = sorted.map((r) => ({
    ...r,
    pct: total ? Math.round(((r.vote_count ?? 0) / total) * 100) : 0,
    mine: !!me && (r.voter_ids ?? []).includes(me),
    leading: top > 0 && (r.vote_count ?? 0) === top,
  }));
  const leaders = options.filter((o) => o.leading);
  return { total, voters, options, leaders, tie: leaders.length > 1, myVotes: options.filter((o) => o.mine).map((o) => o.option_id) };
}

/** Human text for a poll deadline, e.g. "Closes in 2h", "Closed". */
export function pollDeadline(closesAt: string | null, closedAt: string | null, now = Date.now()): string | null {
  if (closedAt) return 'Closed';
  if (!closesAt) return null;
  const ms = new Date(closesAt).getTime() - now;
  if (ms <= 0) return 'Closed';
  const mins = Math.ceil(ms / 60_000);
  if (mins < 60) return `Closes in ${mins}m`;
  const hrs = Math.round(mins / 60);
  return hrs < 48 ? `Closes in ${hrs}h` : `Closes in ${Math.round(hrs / 24)}d`;
}

export function isPollOpen(p: { closes_at: string | null; closed_at: string | null }, now = Date.now()): boolean {
  return !p.closed_at && (!p.closes_at || new Date(p.closes_at).getTime() > now);
}
