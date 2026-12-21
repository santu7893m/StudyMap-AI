/**
 * Server-only helpers for resource click telemetry.
 * Imported only from server-function handlers (never from the client bundle).
 */

type MinimalSupabase = {
  from: (t: string) => {
    select: (c: string) => {
      eq: (col: string, val: string) => {
        gte: (col: string, val: string) => Promise<{ data: { host: string }[] | null }>;
      };
    };
  };
};

/**
 * Returns the user's most-clicked hosts (descending frequency) in the last
 * `days` days, capped at `limit`. Used to bias resource ranking during
 * roadmap generation toward sources the user actually engages with.
 */
export async function getPreferredHostsForUser(
  supabase: MinimalSupabase,
  userId: string,
  { days = 180, limit = 12 }: { days?: number; limit?: number } = {},
): Promise<string[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabase
    .from("resource_clicks")
    .select("host")
    .eq("user_id", userId)
    .gte("clicked_at", since);
  if (!data) return [];
  const counts = new Map<string, number>();
  for (const row of data) {
    const h = (row.host ?? "").toLowerCase();
    if (!h) continue;
    counts.set(h, (counts.get(h) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([host]) => host);
}
