import type { Source } from "./discovery";
type Hit = { title?: string; url?: string };
export async function providerSearch(
  source: Exclude<Source, "youtube">,
  key: string,
  query: string,
  domains: string[] = [],
  exclude: string[] = [],
): Promise<Hit[]> {
  const scoped = [
    query,
    domains.length
      ? "(" + domains.map((d) => "site:" + d).join(" OR ") + ")"
      : "",
    ...exclude.map((d) => "-site:" + d),
  ]
    .join(" ")
    .trim();
  const includeDomains = domains.length ? domains : undefined;
  const excludeDomains = exclude.length ? exclude : undefined;
  const providers = {
    tavily: [
      "https://api.tavily.com/search",
      { Authorization: "Bearer " + key },
      {
        query,
        max_results: 8,
        search_depth: "basic",
        include_domains: includeDomains,
        exclude_domains: excludeDomains,
      },
    ],
    serper: [
      "https://google.serper.dev/search",
      { "X-API-KEY": key },
      { q: scoped, num: 8 },
    ],
    exa: [
      "https://api.exa.ai/search",
      { "x-api-key": key },
      { query, numResults: 8, includeDomains, excludeDomains },
    ],
    firecrawl: [
      "https://api.firecrawl.dev/v2/search",
      { Authorization: "Bearer " + key },
      { query: scoped, limit: 8 },
    ],
    brave: [
      "https://api.search.brave.com/res/v1/web/search?" +
        new URLSearchParams({ q: scoped, count: "8", safesearch: "strict" }),
      { "X-Subscription-Token": key },
      undefined,
    ],
  } as const;
  const [endpoint, auth, payload] = providers[source];
  const response = await fetch(endpoint, {
    method: payload ? "POST" : "GET",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    redirect: "manual",
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw Error(String(response.status));
  const data = (await response.json()) as any;
  const rows =
    data.results ?? data.organic ?? data.data?.web ?? data.web?.results;
  if (!Array.isArray(rows)) throw Error("Unexpected search response");
  return rows
    .map((r) => ({ url: r?.url ?? r?.link, title: r?.title }))
    .filter((r) => typeof r.url === "string" && typeof r.title === "string");
}
