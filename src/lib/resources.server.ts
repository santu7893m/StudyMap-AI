// Server-only helpers for live resource discovery.
// Primary: Tavily (fast, clean, purpose-built for AI agents).
// Fallback: Firecrawl (kept for graceful degradation).
// Used both by on-demand server functions in resources.functions.ts and by
// roadmap generation to pre-fetch + cache resources once.

import {
  isValidDocsUrl,
  isValidYoutubeVideoUrl,
  siteFromUrl,
  TRUSTED_YT_CHANNELS,
  TRUSTED_DOC_HOSTS,
  PENALIZED_DOC_HOSTS,
  PAID_OR_UPSELL_HOSTS,
  FREE_TEXTBOOK_HOSTS,
  isPaidOrUpsellHost,
  isFreeTextbookHost,
  IFRAME_FRIENDLY_HOSTS,
  type DocsResource,
  type YoutubeResource,
} from "./url-validation";

export type FirecrawlResult = { url?: string; title?: string; description?: string };

type SearchOpts = {
  limit?: number;
  tbs?: string;
  includeDomains?: string[];
  excludeDomains?: string[];
};

// ─── Tavily (primary) ─────────────────────────────────────────────────────
// https://docs.tavily.com/docs/rest-api/api-reference

const TAVILY_ENDPOINT = "https://api.tavily.com/search";

function tbsToTavilyDays(tbs?: string): number | undefined {
  if (!tbs) return undefined;
  // Accept common google-style shortcuts we already use.
  if (tbs === "qdr:d") return 1;
  if (tbs === "qdr:w") return 7;
  if (tbs === "qdr:m") return 30;
  if (tbs === "qdr:y") return 365;
  if (tbs === "qdr:y2") return 730;
  return undefined;
}

export async function tavilySearch(
  query: string,
  opts: SearchOpts = {},
): Promise<FirecrawlResult[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new Error("TAVILY_API_KEY is not configured");
  const body: Record<string, unknown> = {
    api_key: key,
    query,
    search_depth: "basic",
    max_results: Math.min(opts.limit ?? 10, 20),
    include_answer: false,
    include_raw_content: false,
  };
  if (opts.includeDomains?.length) body.include_domains = opts.includeDomains;
  if (opts.excludeDomains?.length) body.exclude_domains = opts.excludeDomains;
  const days = tbsToTavilyDays(opts.tbs);
  if (days) body.days = days;

  const res = await fetch(TAVILY_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Tavily search failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    results?: Array<{ url?: string; title?: string; content?: string }>;
  };
  return (json.results ?? []).map((r) => ({
    url: r.url,
    title: r.title,
    description: r.content,
  }));
}

// ─── Firecrawl (fallback) ─────────────────────────────────────────────────

const FIRECRAWL_ENDPOINT = "https://api.firecrawl.dev/v2/search";

export async function firecrawlSearch(
  query: string,
  opts: SearchOpts = {},
): Promise<FirecrawlResult[]> {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) throw new Error("FIRECRAWL_API_KEY is not configured");
  // Firecrawl uses google-style operators; translate include/exclude domains.
  let q = query;
  if (opts.includeDomains?.length) {
    q += " " + opts.includeDomains.map((d) => `site:${d}`).join(" OR ");
  }
  if (opts.excludeDomains?.length) {
    q += " " + opts.excludeDomains.map((d) => `-site:${d}`).join(" ");
  }
  const body: Record<string, unknown> = { query: q, limit: opts.limit ?? 10 };
  if (opts.tbs) body.tbs = opts.tbs;
  const res = await fetch(FIRECRAWL_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Firecrawl search failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as { success?: boolean; data?: { web?: FirecrawlResult[] } };
  return json?.data?.web ?? [];
}

// ─── Serper (Google SERP) ─────────────────────────────────────────────────
// https://serper.dev/  POST https://google.serper.dev/search

const SERPER_ENDPOINT = "https://google.serper.dev/search";

function tbsToSerperDateRestrict(tbs?: string): string | undefined {
  // Serper accepts google's `tbs` directly.
  return tbs;
}

export async function serperSearch(
  query: string,
  opts: SearchOpts = {},
): Promise<FirecrawlResult[]> {
  const key = process.env.SERPER_API_KEY;
  if (!key) throw new Error("SERPER_API_KEY is not configured");
  let q = query;
  if (opts.includeDomains?.length) {
    q += " " + opts.includeDomains.map((d) => `site:${d}`).join(" OR ");
  }
  if (opts.excludeDomains?.length) {
    q += " " + opts.excludeDomains.map((d) => `-site:${d}`).join(" ");
  }
  const body: Record<string, unknown> = { q, num: Math.min(opts.limit ?? 10, 20) };
  const tbs = tbsToSerperDateRestrict(opts.tbs);
  if (tbs) body.tbs = tbs;
  const res = await fetch(SERPER_ENDPOINT, {
    method: "POST",
    headers: { "X-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Serper search failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    organic?: Array<{ link?: string; title?: string; snippet?: string }>;
  };
  return (json.organic ?? []).map((r) => ({
    url: r.link,
    title: r.title,
    description: r.snippet,
  }));
}

// ─── Exa (semantic search) ────────────────────────────────────────────────
// https://docs.exa.ai/  POST https://api.exa.ai/search

const EXA_ENDPOINT = "https://api.exa.ai/search";

function tbsToExaStartDate(tbs?: string): string | undefined {
  const days = tbsToTavilyDays(tbs);
  if (!days) return undefined;
  const d = new Date(Date.now() - days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export async function exaSearch(query: string, opts: SearchOpts = {}): Promise<FirecrawlResult[]> {
  const key = process.env.EXA_API_KEY;
  if (!key) throw new Error("EXA_API_KEY is not configured");
  const body: Record<string, unknown> = {
    query,
    numResults: Math.min(opts.limit ?? 10, 20),
    type: "auto",
    contents: { text: { maxCharacters: 400 } },
  };
  if (opts.includeDomains?.length) body.includeDomains = opts.includeDomains;
  if (opts.excludeDomains?.length) body.excludeDomains = opts.excludeDomains;
  const startDate = tbsToExaStartDate(opts.tbs);
  if (startDate) body.startPublishedDate = startDate;
  const res = await fetch(EXA_ENDPOINT, {
    method: "POST",
    headers: { "x-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Exa search failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    results?: Array<{ url?: string; title?: string; text?: string; snippet?: string }>;
  };
  return (json.results ?? []).map((r) => ({
    url: r.url,
    title: r.title,
    description: r.snippet ?? r.text,
  }));
}

// ─── Provider router ──────────────────────────────────────────────────────
// Chain: Tavily → Serper → Exa → Firecrawl. First success wins. Providers
// without a configured API key are skipped silently. If every provider fails
// the last error throws — cache-first callers catch it and return stale/fallback.
type Provider = {
  name: string;
  hasKey: boolean;
  run: (q: string, o: SearchOpts) => Promise<FirecrawlResult[]>;
};

export async function liveSearch(query: string, opts: SearchOpts = {}): Promise<FirecrawlResult[]> {
  const providers: Provider[] = [
    { name: "tavily", hasKey: !!process.env.TAVILY_API_KEY, run: tavilySearch },
    { name: "serper", hasKey: !!process.env.SERPER_API_KEY, run: serperSearch },
    { name: "exa", hasKey: !!process.env.EXA_API_KEY, run: exaSearch },
    { name: "firecrawl", hasKey: !!process.env.FIRECRAWL_API_KEY, run: firecrawlSearch },
  ];
  let lastErr: unknown = new Error("No search providers configured");
  for (const p of providers) {
    if (!p.hasKey) continue;
    try {
      const results = await p.run(query, opts);
      console.info(`[liveSearch] ${p.name} ok (${results.length}) q="${query.slice(0, 80)}"`);
      return results;
    } catch (err) {
      lastErr = err;
      console.warn(`[liveSearch] ${p.name} failed:`, err instanceof Error ? err.message : err);
    }
  }
  throw lastErr;
}

function dedupeByUrl(results: FirecrawlResult[]): FirecrawlResult[] {
  const seen = new Set<string>();
  const out: FirecrawlResult[] = [];
  for (const r of results) {
    if (!r?.url) continue;
    const k = r.url.split("#")[0];
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return out;
}

function topicTokens(topic: string): string[] {
  return topic
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
}

function titleMatchScore(title: string, tokens: string[]): number {
  if (!title) return 0;
  const lower = title.toLowerCase();
  let hits = 0;
  for (const t of tokens) if (lower.includes(t)) hits++;
  return hits;
}

// ─── YouTube ranking ──────────────────────────────────────────────────────

function rankYoutube(r: FirecrawlResult, topicTok: string[]): number {
  if (!r.url || !isValidYoutubeVideoUrl(r.url)) return -1;
  const url = r.url.toLowerCase();
  if (url.includes("/shorts/")) return -1;

  const title = r.title ?? "";
  const desc = r.description ?? "";
  const blob = `${title} ${desc}`.toLowerCase();
  let score = 0;

  // ─── Duration guardrail ───────────────────────────────────────────────
  // If the title/desc self-reports a very long runtime (10h+), the video is
  // almost always a "complete course" mega-compilation. Hard-reject it for
  // per-topic queries — a student learning ONE topic doesn't need 16h.
  //  (Whole-course fetches use `full course` in the query which triggers a
  //   different code path — this only prunes videos that leak into per-topic
  //   pools.)
  const bigHrMatch = blob.match(/\b(\d{1,3})\s*(?:hours?|hrs?|h)\b/);
  if (bigHrMatch) {
    const hrs = parseInt(bigHrMatch[1], 10);
    if (hrs >= 10) return -1;
    if (hrs >= 5) score -= 6;
    else if (hrs >= 3) score -= 3;
  }
  // Right-sized signals: "12 min", "in 30 minutes", "15-minute intro"
  const minMatch = blob.match(/\b(\d{1,3})\s*(?:min(?:ute)?s?)\b/);
  if (minMatch) {
    const mins = parseInt(minMatch[1], 10);
    if (mins >= 5 && mins <= 40) score += 4;
    else if (mins > 40 && mins <= 90) score += 1;
    else if (mins > 180) score -= 3;
  }

  // Trusted-channel boost
  for (const ch of TRUSTED_YT_CHANNELS) {
    if (blob.includes(ch)) {
      score += 8;
      break;
    }
  }
  // Topic relevance
  score += titleMatchScore(title, topicTok) * 3;
  // Education signals
  if (/\b(tutorial|explained|lecture|guide|introduction|crash course)\b/.test(blob))
    score += 2;
  // "full course" is fine only when the topic itself is broad — otherwise
  // treat as a mismatch signal (per-topic fetches shouldn't return 12h courses).
  if (/\bfull course\b/.test(blob) && topicTok.length <= 3) score -= 4;
  // Recency hints
  const yearMatch = blob.match(/\b(20\d{2})\b/);
  if (yearMatch) {
    const y = parseInt(yearMatch[1], 10);
    if (y >= 2024) score += 3;
    else if (y >= 2022) score += 1;
    else if (y < 2018) score -= 1;
  }
  // Penalize fluff
  if (/\b(shorts?|reaction|vlog|drama|stream highlight)\b/.test(blob)) score -= 4;
  if (/\blive (stream|class)\b/.test(blob)) score -= 2;

  return score;
}

function hostOf(url: string | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Additive boost when a candidate lives on a host the user has previously
 * clicked. The list is a small set of normalized hostnames (e.g. "mdn.io",
 * "openstax.org") derived from the user's `resource_clicks` history.
 */
function preferredHostBoost(url: string, preferred?: Set<string>): number {
  if (!preferred?.size) return 0;
  const h = hostOf(url);
  if (!h) return 0;
  if (preferred.has(h)) return 4;
  for (const p of preferred) {
    if (h.endsWith(`.${p}`)) return 3;
  }
  return 0;
}

export function pickBestYoutube(
  results: FirecrawlResult[],
  topic: string,
  preferredHosts?: Set<string>,
): YoutubeResource | null {
  const tok = topicTokens(topic);
  const scored = results
    .map((r) => ({ r, s: rankYoutube(r, tok) + preferredHostBoost(r.url ?? "", preferredHosts) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s);
  const best = scored[0]?.r;
  if (!best?.url) return null;
  const title = (best.title ?? "").replace(/\s*-\s*YouTube\s*$/i, "").trim();
  if (!title) return null;
  let channel: string | undefined;
  const desc = best.description ?? "";
  const m = desc.match(/^([^·•|—\-:]+?)\s*[·•|—\-:]/);
  if (m) channel = m[1].trim().slice(0, 60);
  return { url: best.url, title, channel };
}

// ─── Docs ranking ─────────────────────────────────────────────────────────

function rankDocs(r: FirecrawlResult, topicTok: string[]): number {
  if (!r.url || !isValidDocsUrl(r.url)) return -1;
  let host = "";
  try {
    host = new URL(r.url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return -1;
  }
  if (PENALIZED_DOC_HOSTS.has(host)) return -1;
  // Hard-drop any host that ends in a penalized domain (e.g. subdomains).
  for (const h of PENALIZED_DOC_HOSTS) {
    if (host.endsWith(`.${h}`)) return -1;
  }
  // Hard-reject any paid / upsell host so we never surface a paywalled link.
  if (isPaidOrUpsellHost(r.url)) return -1;

  const title = r.title ?? "";
  const desc = r.description ?? "";
  const blob = `${title} ${desc}`.toLowerCase();
  let score = 0;

  // Trusted host boost
  for (const h of TRUSTED_DOC_HOSTS) {
    if (host === h || host.endsWith(`.${h}`)) {
      score += 8;
      break;
    }
  }
  // Big boost for iframe-friendly hosts — they actually render in the reader
  // instead of hitting "refused to connect".
  for (const h of IFRAME_FRIENDLY_HOSTS) {
    if (host === h || host.endsWith(`.${h}`)) {
      score += 10;
      break;
    }
  }
  // Path depth (avoid landing pages)
  try {
    const path = new URL(r.url).pathname.replace(/\/+$/, "");
    const depth = path.split("/").filter(Boolean).length;
    if (depth >= 2) score += 2;
    if (depth >= 3) score += 1;
  } catch {
    /* noop */
  }
  // Topic relevance
  score += titleMatchScore(title, topicTok) * 3;
  // Good signals
  if (/\b(documentation|docs|guide|tutorial|reference|chapter|notes)\b/.test(blob)) score += 2;
  // Listicle penalty
  if (/\b(top \d+|best \d+|\d+ best|listicle)\b/.test(blob)) score -= 3;
  // Recency
  const yearMatch = blob.match(/\b(20\d{2})\b/);
  if (yearMatch) {
    const y = parseInt(yearMatch[1], 10);
    if (y >= 2024) score += 2;
    else if (y < 2017) score -= 1;
  }

  return score;
}

export function pickBestDocs(
  results: FirecrawlResult[],
  topic: string,
  opts: { textbookOnly?: boolean; preferredHosts?: Set<string> } = {},
): DocsResource | null {
  return pickRankedDocs(results, topic, opts)[0] ?? null;
}

/** Ranked, filtered docs candidates (top-N) for later verification. */
export function pickRankedDocs(
  results: FirecrawlResult[],
  topic: string,
  opts: { textbookOnly?: boolean; preferredHosts?: Set<string> } = {},
  n = 6,
): DocsResource[] {
  const tok = topicTokens(topic);
  const scored = results
    .map((r) => ({ r, s: rankDocs(r, tok) + preferredHostBoost(r.url ?? "", opts.preferredHosts) }))
    .filter((x) => x.s >= 0)
    .filter((x) => {
      if (!opts.textbookOnly) return true;
      const url = x.r.url ?? "";
      if (!isFreeTextbookHost(url)) return false;
      if (!isDirectTextbookUrl(url)) {
        console.warn("[pickRankedDocs] non-direct textbook rejected:", url);
        return false;
      }
      return true;
    })
    .sort((a, b) => b.s - a.s)
    .slice(0, n);
  const out: DocsResource[] = [];
  for (const { r } of scored) {
    if (!r.url) continue;
    const title = (r.title ?? "").trim();
    if (!title) continue;
    if (isPaidOrUpsellHost(r.url)) continue;
    const host = new URL(r.url).hostname.replace(/^www\./, "").toLowerCase();
    const isTrustedFree =
      TRUSTED_DOC_HOSTS.has(host) ||
      IFRAME_FRIENDLY_HOSTS.has(host) ||
      FREE_TEXTBOOK_HOSTS.has(host) ||
      [...TRUSTED_DOC_HOSTS, ...IFRAME_FRIENDLY_HOSTS, ...FREE_TEXTBOOK_HOSTS].some((h) =>
        host.endsWith(`.${h}`),
      );
    out.push({ url: r.url, title, source: siteFromUrl(r.url), free: isTrustedFree });
  }
  return out;
}

/** True if URL is a real chapter/PDF/page inside a free textbook host — not a
 *  homepage or search index. Textbook picks MUST pass this check. */
export function isDirectTextbookUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  let u: URL;
  try { u = new URL(rawUrl); } catch { return false; }
  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  const path = u.pathname.toLowerCase();
  if (path.includes("/special:search") || u.searchParams.has("search")) return false;
  if (path.endsWith(".pdf")) return true;
  if (host === "openstax.org") return /\/books\/[^/]+\/pages\/[^/]+/.test(path);
  if (host === "en.wikibooks.org" || host === "wikibooks.org")
    return path.startsWith("/wiki/") && !path.includes("special:");
  if (host === "ocw.mit.edu")
    return /\/courses\/[^/]+\/(pages|resources)\//.test(path);
  if (host.endsWith("libretexts.org")) return path.includes("/bookshelves/");
  if (host === "ncert.nic.in") return path.includes("/textbook") || path.includes("/ebooks");
  if (host === "saylor.org") return path.includes("/site/textbooks");
  if (host === "open.umn.edu") return path.startsWith("/opentextbooks/textbooks/");
  if (host === "gutenberg.org") return /\/(ebooks|files|cache)\//.test(path);
  if (host === "doc.rust-lang.org") return path.startsWith("/book");
  if (host === "docs.python.org") return path.length > 3 && path !== "/3/" && path !== "/";
  return false;
}

// ─── Link verification (persistent cache in link_verifications) ─────────

const VERIFY_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const memVerify = new Map<string, Promise<{ ok: boolean; finalUrl?: string; reason?: string }>>();

function isPaywallishPath(path: string): boolean {
  const p = path.toLowerCase();
  return (
    p.startsWith("/signin") ||
    p.startsWith("/login") ||
    p.startsWith("/subscribe") ||
    p.startsWith("/pricing") ||
    p.startsWith("/checkout") ||
    p.startsWith("/paywall") ||
    p.startsWith("/upgrade") ||
    p.startsWith("/plans")
  );
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctl.signal, redirect: "follow" });
  } finally {
    clearTimeout(t);
  }
}

/** HEAD-check a URL. Cached 7 days. Rejects paywalls, redirects to paid hosts,
 *  non-2xx, and non-document content types. Fails open on infra errors. */
export async function verifyUrl(
  url: string,
): Promise<{ ok: boolean; finalUrl?: string; reason?: string }> {
  if (!url) return { ok: false, reason: "empty" };
  // YouTube URLs pass format validation upstream and are stable — skip HTTP check.
  if (/^https?:\/\/(www\.|m\.)?youtube\.com\//.test(url)) return { ok: true, finalUrl: url };

  const key = url.split("#")[0];
  const cached = memVerify.get(key);
  if (cached) return cached;

  const run = (async () => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: row } = await supabaseAdmin
        .from("link_verifications")
        .select("ok,final_url,reason,checked_at")
        .eq("url", key)
        .maybeSingle();
      if (row && Date.now() - new Date(row.checked_at).getTime() < VERIFY_TTL_MS) {
        return {
          ok: !!row.ok,
          finalUrl: row.final_url ?? undefined,
          reason: row.reason ?? undefined,
        };
      }

      let result: { ok: boolean; finalUrl?: string; reason?: string };
      try {
        let res = await fetchWithTimeout(
          key,
          { method: "HEAD", headers: { "User-Agent": "Mozilla/5.0 StudyMapBot" } },
          4500,
        );
        if (res.status >= 400 || res.status === 405) {
          res = await fetchWithTimeout(
            key,
            {
              method: "GET",
              headers: { "User-Agent": "Mozilla/5.0 StudyMapBot", Range: "bytes=0-2048" },
            },
            5000,
          );
        }
        const finalUrl = res.url || key;
        let final: URL;
        try { final = new URL(finalUrl); } catch { final = new URL(key); }
        const ctype = (res.headers.get("content-type") || "").toLowerCase();
        if (res.status < 200 || res.status >= 400) {
          result = { ok: false, finalUrl, reason: `status_${res.status}` };
        } else if (isPaidOrUpsellHost(finalUrl)) {
          result = { ok: false, finalUrl, reason: `paid_host` };
        } else if (isPaywallishPath(final.pathname)) {
          result = { ok: false, finalUrl, reason: "paywall_path" };
        } else if (
          ctype &&
          !ctype.startsWith("text/html") &&
          !ctype.startsWith("application/pdf") &&
          !ctype.startsWith("text/plain") &&
          !ctype.startsWith("application/xhtml")
        ) {
          result = { ok: false, finalUrl, reason: `ctype:${ctype.split(";")[0]}` };
        } else {
          result = { ok: true, finalUrl };
        }
      } catch (err) {
        result = { ok: false, reason: err instanceof Error ? err.name : "fetch_failed" };
      }

      await supabaseAdmin.from("link_verifications").upsert(
        {
          url: key,
          ok: result.ok,
          final_url: result.finalUrl ?? null,
          reason: result.reason ?? null,
          checked_at: new Date().toISOString(),
        },
        { onConflict: "url" },
      );
      return result;
    } catch (err) {
      console.warn("[verifyUrl] infra error:", err);
      return { ok: true, finalUrl: url }; // fail-open
    }
  })();

  memVerify.set(key, run);
  setTimeout(() => memVerify.delete(key), 5 * 60_000);
  return run;
}

export async function pickFirstVerifiedDoc(
  candidates: DocsResource[],
): Promise<DocsResource | null> {
  for (const c of candidates) {
    const v = await verifyUrl(c.url);
    if (v.ok) return c;
    console.info("[verify] doc rejected:", c.url, v.reason);
  }
  return null;
}

// ─── Combined search ──────────────────────────────────────────────────────

type MultiQuery = {
  q: string;
  tbs?: string;
  limit?: number;
  includeDomains?: string[];
  excludeDomains?: string[];
};

async function multiSearch(queries: MultiQuery[]): Promise<FirecrawlResult[]> {
  const settled = await Promise.allSettled(
    queries.map((x) =>
      liveSearch(x.q, {
        limit: x.limit ?? 12,
        tbs: x.tbs,
        includeDomains: x.includeDomains,
        excludeDomains: x.excludeDomains,
      }),
    ),
  );
  const all: FirecrawlResult[] = [];
  for (const r of settled) if (r.status === "fulfilled") all.push(...r.value);
  return dedupeByUrl(all);
}

/** Paid/upsell hosts that must never enter the pool. Passed as excludeDomains
 *  on every doc query so providers never return them in the first place. */
const PAID_EXCLUDES = Array.from(PAID_OR_UPSELL_HOSTS);

const DOC_EXCLUDES = [
  "youtube.com",
  "reddit.com",
  "instagram.com",
  "tiktok.com",
  "facebook.com",
  "pinterest.com",
  "quora.com",
  ...PAID_EXCLUDES,
];

/** Wikipedia fallback for a *topic* — narrow, allows framing, always free. */
function wikipediaFallback(topic: string): DocsResource {
  return {
    url: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(topic)}&go=Go`,
    title: `${topic} — Wikipedia`,
    source: "en.wikipedia.org",
    free: true,
  };
}

/** Open-textbook fallback for the *whole-roadmap* doc. Points at Wikibooks —
 *  a real book-style resource — not a generic Wikipedia search page. */
function openTextbookFallback(courseName: string): DocsResource {
  return {
    url: `https://en.wikibooks.org/w/index.php?search=${encodeURIComponent(courseName)}&title=Special:Search&go=Go`,
    title: `${courseName} — Wikibooks (open textbook)`,
    source: "en.wikibooks.org",
    free: true,
  };
}

export async function searchTopicResources(
  topic: string,
  courseContext: string,
  opts: { preferredHosts?: Set<string> } = {},
): Promise<{
  youtube: YoutubeResource | null;
  docs: DocsResource | null;
}> {
  // ─── Multi-pass search strategy (Resource Curation Directive) ────────
  // Pass 1: Targeted platform queries for YouTube (full courses, tutorials)
  const ytPool = await multiSearch([
    { q: `${topic} ${courseContext} full course`, limit: 8, includeDomains: ["youtube.com"] },
    { q: `${topic} tutorial`, limit: 8, includeDomains: ["youtube.com"] },
    { q: `${topic} explained`, limit: 8, tbs: "qdr:y2", includeDomains: ["youtube.com"] },
    // India-specific pass
    { q: `${topic} ${courseContext} hindi`, limit: 6, includeDomains: ["youtube.com"] },
  ]);

  // Pass 2: Targeted platform queries for documentation / articles
  const docPool = await multiSearch([
    // Official docs pass
    { q: `${topic} ${courseContext} documentation`, limit: 8, excludeDomains: DOC_EXCLUDES },
    // Free tutorials pass (recency-filtered)
    { q: `${topic} tutorial free 2024 OR 2025`, limit: 8, tbs: "qdr:y2", excludeDomains: DOC_EXCLUDES },
    // Platform-specific: freeCodeCamp, Khan Academy, MIT OCW
    {
      q: `${topic} ${courseContext}`,
      limit: 6,
      includeDomains: ["freecodecamp.org", "khanacademy.org", "ocw.mit.edu", "openstax.org"],
    },
    // Platform-specific: Wikipedia, Wikibooks, tutorialspoint, w3schools
    {
      q: `${topic} ${courseContext}`,
      limit: 6,
      includeDomains: ["en.wikipedia.org", "tutorialspoint.com", "w3schools.com", "en.wikibooks.org"],
    },
    // GitHub awesome lists / curated resources
    {
      q: `${topic} awesome list OR roadmap OR curated resources`,
      limit: 6,
      includeDomains: ["github.com"],
    },
    // India-specific: NPTEL, GeeksforGeeks
    {
      q: `${topic} ${courseContext}`,
      limit: 6,
      includeDomains: ["nptel.ac.in", "geeksforgeeks.org", "ncert.nic.in"],
    },
  ]);

  const youtube = pickBestYoutube(ytPool, topic, opts.preferredHosts);
  const docCandidates = pickRankedDocs(docPool, topic, { preferredHosts: opts.preferredHosts }, 8);
  const docs = (await pickFirstVerifiedDoc(docCandidates)) ?? wikipediaFallback(topic);
  return { youtube, docs };
}

export async function searchTextbookDocs(
  courseName: string,
  opts: { preferredHosts?: Set<string> } = {},
): Promise<{ docs: DocsResource | null }> {
  const textbookHosts = Array.from(FREE_TEXTBOOK_HOSTS);
  const pool = await multiSearch([
    // Official free textbook sources
    {
      q: `${courseName} free open textbook`,
      limit: 10,
      includeDomains: textbookHosts,
    },
    // Platform-specific textbook search
    {
      q: `${courseName} OpenStax OR Wikibooks OR LibreTexts OR "MIT OpenCourseWare" OR "NCERT"`,
      limit: 8,
      includeDomains: textbookHosts,
    },
    // India-specific: NCERT, NPTEL course materials
    {
      q: `${courseName} NCERT OR NPTEL`,
      limit: 6,
      includeDomains: ["ncert.nic.in", "nptel.ac.in"],
    },
    // General web search (recency-filtered for newer textbooks)
    {
      q: `${courseName} textbook free`,
      limit: 8,
      excludeDomains: DOC_EXCLUDES,
    },
  ]);
  const candidates = pickRankedDocs(pool, courseName, {
    textbookOnly: true,
    preferredHosts: opts.preferredHosts,
  }, 8);
  const picked = await pickFirstVerifiedDoc(candidates);
  return { docs: picked ?? openTextbookFallback(courseName) };
}

/** Fallback links when Firecrawl is unavailable / returns nothing.
 *  These are search-result URLs — always clickable, never empty. */
export function buildFallbackLinks(
  topic: string,
  courseContext?: string,
): {
  youtubeSearchUrl: string;
  googleSearchUrl: string;
} {
  const q = [topic, courseContext].filter(Boolean).join(" ").trim();
  const enc = encodeURIComponent(q);
  return {
    youtubeSearchUrl: `https://www.youtube.com/results?search_query=${enc}`,
    googleSearchUrl: `https://www.google.com/search?q=${enc}`,
  };
}
