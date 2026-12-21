import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertUrlAllowed, safeFetch, SsrfBlockedError } from "@/lib/ssrf-guard";

const Input = z.object({ url: z.string().url().max(2048) });

const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const FETCH_TIMEOUT_MS = 10_000;
const MAX_CONTENT_CHARS = 200_000;

type CacheRow = {
  url: string;
  title: string | null;
  content: string;
  fetch_source: string;
  fetched_at: string;
};

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return await Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

async function tryJina(url: string): Promise<{ title: string | null; content: string } | null> {
  try {
    const res = await withTimeout(
      fetch(`https://r.jina.ai/${url}`, {
        headers: { Accept: "text/plain" },
      }),
      FETCH_TIMEOUT_MS,
    );
    if (!res.ok) return null;
    const text = await res.text();
    if (!text || text.length < 40) return null;
    // Jina outputs "Title: X\nURL Source: ...\nMarkdown Content:\n..."
    const titleMatch = text.match(/^Title:\s*(.+)$/m);
    const contentMatch = text.match(/Markdown Content:\s*([\s\S]+)$/);
    const content = (contentMatch ? contentMatch[1] : text).trim().slice(0, MAX_CONTENT_CHARS);
    return { title: titleMatch ? titleMatch[1].trim() : null, content };
  } catch {
    return null;
  }
}

function stripHtml(html: string): { title: string | null; content: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : null;
  // Prefer <main> or <article>
  let body = html;
  const mainMatch = html.match(/<(article|main)[^>]*>([\s\S]*?)<\/\1>/i);
  if (mainMatch) body = mainMatch[2];
  const cleaned = body
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/(p|div|section|li|h[1-6]|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_CONTENT_CHARS);
  return { title, content: cleaned };
}

async function tryRawFetch(url: string): Promise<{ title: string | null; content: string } | null> {
  try {
    // safeFetch re-validates the URL and every redirect hop against the SSRF
    // guard before connecting.
    const { response: res } = await withTimeout(
      safeFetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; ResourceReader/1.0)",
          Accept: "text/html,application/xhtml+xml",
        },
      }),
      FETCH_TIMEOUT_MS,
    );
    if (!res.ok) return null;
    const html = await res.text();
    if (!html) return null;
    const extracted = stripHtml(html);
    if (extracted.content.length < 200) return null;
    return extracted;
  } catch {
    return null;
  }
}

export const fetchResourceContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const url = data.url;

    // Reject internal / disallowed targets before any fetch (covers both the
    // Jina reader path and the raw-fetch fallback).
    try {
      await assertUrlAllowed(url);
    } catch (err) {
      if (err instanceof SsrfBlockedError) {
        throw new Error("This URL can't be loaded.");
      }
      throw err;
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Step 1 — cache lookup
    const { data: existing } = await supabaseAdmin
      .from("resource_cache")
      .select("url,title,content,fetch_source,fetched_at")
      .eq("url", url)
      .maybeSingle<CacheRow>();

    const now = Date.now();
    const fresh = existing && now - new Date(existing.fetched_at).getTime() < MAX_AGE_MS;

    if (existing && fresh) {
      return {
        title: existing.title,
        content: existing.content,
        source: existing.fetch_source,
        cached: true,
        fetched_at: existing.fetched_at,
      };
    }

    // Step 2 — live fetch (Jina primary, raw HTML fallback)
    let result = await tryJina(url);
    let source: "jina" | "readability" = "jina";
    if (!result) {
      const raw = await tryRawFetch(url);
      if (raw) {
        result = raw;
        source = "readability";
      }
    }

    // Step 3 — persist on success
    if (result) {
      await supabaseAdmin.from("resource_cache").upsert(
        {
          url,
          title: result.title,
          content: result.content,
          fetch_source: source,
          fetched_at: new Date().toISOString(),
        },
        { onConflict: "url" },
      );
      return {
        title: result.title,
        content: result.content,
        source,
        cached: false,
        fetched_at: new Date().toISOString(),
      };
    }

    // Step 4 — both failed: serve stale if we have it, otherwise error
    if (existing) {
      return {
        title: existing.title,
        content: existing.content,
        source: existing.fetch_source,
        cached: true,
        stale: true,
        fetched_at: existing.fetched_at,
      };
    }

    throw new Error(
      "We couldn't load this article automatically. Please open it directly in a new tab.",
    );
  });
