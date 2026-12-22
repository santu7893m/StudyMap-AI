import { createFileRoute } from "@tanstack/react-router";
import { safeFetch, SsrfBlockedError } from "@/lib/ssrf-guard";

/**
 * Same-origin HTML proxy so pages with X-Frame-Options / frame-ancestors
 * restrictions can still render inside our reader iframe. The browser sees
 * the response coming from our own origin, so target-site framing headers
 * no longer apply.
 *
 * Public endpoint (no auth) — it only fetches publicly reachable HTML the
 * user could open in a normal tab. All security checks live here.
 */

const isolation={
 "content-security-policy":"sandbox allow-popups; default-src 'none'; style-src 'unsafe-inline' https:; img-src https: data:; font-src https: data:; frame-ancestors 'self'; form-action 'none'",
 "x-content-type-options":"nosniff",
 "cache-control":"private, no-store",
 "x-robots-tag":"noindex, nofollow"
}
const FETCH_TIMEOUT_MS = 12_000;
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function errorPage(message: string, targetUrl?: string): Response {
  const safeMsg = message.replace(/</g, "&lt;");
  const openHref = targetUrl
    ? `<p style="margin-top:1rem"><a href="${targetUrl.replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer" style="color:#0369a1">Open in a new tab →</a></p>`
    : "";
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Cannot load page</title>
<style>body{font:15px/1.5 system-ui,sans-serif;color:#334155;background:#f8fafc;display:grid;place-items:center;min-height:100vh;margin:0;padding:2rem;text-align:center}.card{max-width:32rem}h1{font-size:1.1rem;color:#0f172a;margin:0 0 .5rem}p{margin:0}</style>
</head><body><div class="card"><h1>This page couldn't be loaded inside the reader</h1><p>${safeMsg}</p>${openHref}</div></body></html>`;
  return new Response(html, {
    status: 200, // 200 so the iframe renders our message instead of the browser's error UI
    headers: { ...isolation,"content-type": "text/html; charset=utf-8" },
  });
}

function rewriteHtml(html: string, baseUrl: URL): string {
  const baseTag = `<base href="${baseUrl.origin}${baseUrl.pathname.replace(/[^/]*$/, "")}">`;
  const stripped=html;
  if (/<head[^>]*>/i.test(stripped)) {
    return stripped.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
  }
  if (/<html[^>]*>/i.test(stripped)) {
    return stripped.replace(/<html([^>]*)>/i, `<html$1><head>${baseTag}</head>`);
  }
  return `<!doctype html><html><head>${baseTag}</head><body>${stripped}</body></html>`;
}

export const Route = createFileRoute("/api/public/frame-proxy")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const target = url.searchParams.get("url");
        if (!target) return errorPage("Missing url parameter.");
        if (target.length > 2048) return errorPage("URL is too long.");

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
        try {
          // safeFetch validates the URL + every redirect hop against the SSRF
          // guard (private ranges, ports, credentials, DNS) before connecting.
          const { response: upstream, finalUrl } = await safeFetch(target, {
            method: "GET",
            signal: controller.signal,
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
              Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
              "Accept-Language": "en-US,en;q=0.9",
            },
          });
          const parsed = new URL(finalUrl);

          const contentType = upstream.headers.get("content-type") ?? "";
          if (!contentType.toLowerCase().includes("text/html")) {
            return errorPage(
              "This resource isn't an HTML page — open it in a new tab to view it.",
              parsed.toString(),
            );
          }

          if (!upstream.ok) {
            return errorPage(
              `The source site responded with status ${upstream.status}.`,
              parsed.toString(),
            );
          }

          // Bounded read
          const reader = upstream.body?.getReader();
          if (!reader) return errorPage("Empty response from source.", parsed.toString());
          const chunks: Uint8Array[] = [];
          let total = 0;
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) {
              total += value.byteLength;
              if (total > MAX_BYTES) {
                await reader.cancel();
                return errorPage("This page is too large to preview inline.", parsed.toString());
              }
              chunks.push(value);
            }
          }
          const buf = new Uint8Array(total);
          let offset = 0;
          for (const c of chunks) {
            buf.set(c, offset);
            offset += c.byteLength;
          }
          const html = new TextDecoder("utf-8").decode(buf);
          const rewritten = rewriteHtml(html, parsed);

          return new Response(rewritten, {
            status: 200,
            headers: {
              "content-type": "text/html; charset=utf-8",
              ...isolation,
              // Only StudyMap may embed this isolated reader.
              "x-frame-options": "SAMEORIGIN",
              "referrer-policy": "no-referrer",
            },
          });
        } catch (err) {
          if (err instanceof SsrfBlockedError) {
            return errorPage(err.message);
          }
          const msg =
            err instanceof Error && err.name === "AbortError"
              ? "The source site took too long to respond."
              : "We couldn't reach the source site.";
          return errorPage(msg, target);
        } finally {
          clearTimeout(timeout);
        }
      },
    },
  },
});
