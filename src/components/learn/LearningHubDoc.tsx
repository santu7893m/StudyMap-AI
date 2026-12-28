import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  ExternalLink,
  Maximize2,
  Minimize2,
  MessageCircle,
  Clock,
  BookOpen,
  Globe,
  Loader2,
} from "lucide-react";
import { fetchResourceContent } from "@/lib/resource-content.functions";

export type DocMetrics = {
  activeReadSeconds: number;
  scrollPct: number;
  estimatedSeconds: number;
};

const IDLE_TIMEOUT_MS = 90_000;
const DEFAULT_ESTIMATED = 300;

/**
 * Doc reader — supports two view modes:
 *   • "web": original page in a cross-origin iframe
 *   • "reader": extracted article text served from resource_cache (via Jina
 *     Reader on cache miss). One live fetch per unique URL, ever — cached
 *     across all students for 30 days.
 *
 * Accrues active reading seconds while the tab is visible+focused AND the
 * user has interacted within IDLE_TIMEOUT_MS.
 */
export function LearningHubDoc({
  url,
  title,
  onMetrics,
  canAccrue,
  estimatedSeconds = DEFAULT_ESTIMATED,
  onAskAtlas,
}: {
  url: string;
  title: string;
  onMetrics: (m: DocMetrics) => void;
  canAccrue: () => boolean;
  estimatedSeconds?: number;
  onAskAtlas?: () => void;
}) {
  const activeSinceRef = useRef<number | null>(null);
  const accumMsRef = useRef(0);
  const lastInteractionRef = useRef<number>(Date.now());
  const [_tick, setTick] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [mode, setMode] = useState<"reader" | "web">("reader");

  const fetchContent = useServerFn(fetchResourceContent);
  const contentQ = useQuery({
    queryKey: ["resource-content", url],
    queryFn: () => fetchContent({ data: { url } }),
    enabled: mode === "reader",
    staleTime: 1000 * 60 * 60, // 1h client-side
    retry: 1,
  });

  const shouldAccrue = () =>
    canAccrue() && Date.now() - lastInteractionRef.current < IDLE_TIMEOUT_MS;

  const stop = () => {
    if (activeSinceRef.current != null) {
      accumMsRef.current += Date.now() - activeSinceRef.current;
      activeSinceRef.current = null;
    }
  };
  const start = () => {
    if (activeSinceRef.current == null) activeSinceRef.current = Date.now();
  };
  const snapshot = () => {
    const live = activeSinceRef.current ? Date.now() - activeSinceRef.current : 0;
    return Math.floor((accumMsRef.current + live) / 1000);
  };

  useEffect(() => {
    const onInteract = () => {
      lastInteractionRef.current = Date.now();
    };
    const events: (keyof WindowEventMap)[] = [
      "mousemove",
      "keydown",
      "scroll",
      "click",
      "wheel",
      "touchstart",
    ];
    events.forEach((e) => window.addEventListener(e, onInteract, { passive: true }));

    if (shouldAccrue()) start();
    const tick = setInterval(() => {
      if (!shouldAccrue()) stop();
      else start();
      const secs = snapshot();
      const pct = Math.min(100, (secs / Math.max(1, estimatedSeconds)) * 100);
      onMetrics({ activeReadSeconds: secs, scrollPct: pct, estimatedSeconds });
      setTick((t) => t + 1);
    }, 1000);

    return () => {
      stop();
      clearInterval(tick);
      events.forEach((e) => window.removeEventListener(e, onInteract));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const secs = snapshot();
  const mm = Math.floor(secs / 60);
  const ss = secs % 60;
  const spentLabel =
    mm > 0
      ? `${mm} min ${ss.toString().padStart(2, "0")} sec spent reading`
      : `${ss} sec spent reading`;

  // Route the iframe through our same-origin proxy so target-site
  // X-Frame-Options / frame-ancestors headers don't block rendering. This
  // keeps Web mode functional AND preserves read-time tracking (the timer
  // in this component runs independently of what the iframe loads).
  const proxiedSrc = `/api/public/frame-proxy?url=${encodeURIComponent(url)}`;

  // Security: the proxy serves third-party HTML from OUR origin, so we must
  // NOT grant `allow-same-origin` here — that would let proxied scripts run in
  // our origin and read the Supabase session token from parent localStorage.
  // Omitting it forces the frame into an opaque origin, isolating its scripts.
  const iframe = (
    <iframe
      src={proxiedSrc}
      title={title}
      className="h-full w-full border-0"
      sandbox="allow-popups"
      referrerPolicy="no-referrer"
    />
  );

  const readerPane = (
    <div className="h-full w-full overflow-y-auto bg-white">
      {contentQ.isLoading ? (
        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading article…
        </div>
      ) : contentQ.isError ? (
        <div className="mx-auto max-w-2xl p-6 text-sm">
          <p className="mb-3 text-muted-foreground">We couldn't load this article automatically.</p>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open directly
          </a>
        </div>
      ) : contentQ.data ? (
        <article className="prose prose-slate mx-auto max-w-3xl px-6 py-8 text-[15px] leading-relaxed">
          {contentQ.data.title && (
            <h1 className="mb-4 text-2xl font-semibold">{contentQ.data.title}</h1>
          )}
          <pre className="whitespace-pre-wrap break-words font-sans text-[15px] leading-relaxed text-slate-900">
            {contentQ.data.content}
          </pre>
          {"stale" in contentQ.data && contentQ.data.stale && (
            <p className="mt-6 text-xs italic text-muted-foreground">
              Showing older cached version — the live page couldn't be re-fetched.
            </p>
          )}
        </article>
      ) : null}
    </div>
  );

  const askAtlasBtn = onAskAtlas ? (
    <button
      type="button"
      onClick={onAskAtlas}
      className="inline-flex items-center gap-1.5 rounded-full bg-gradient-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-glow hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      aria-label="Ask Atlas about this document"
    >
      <MessageCircle className="h-3.5 w-3.5" /> Ask Atlas
    </button>
  ) : null;

  const modeToggle = (
    <div className="inline-flex overflow-hidden rounded-md border border-border">
      <button
        type="button"
        onClick={() => setMode("reader")}
        className={`inline-flex items-center gap-1 px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-300 ${
          mode === "reader"
            ? "bg-primary text-primary-foreground"
            : "bg-surface/40 hover:bg-surface/70"
        }`}
        aria-pressed={mode === "reader"}
      >
        <BookOpen className="h-3 w-3" /> Reader
      </button>
      <button
        type="button"
        onClick={() => setMode("web")}
        className={`inline-flex items-center gap-1 px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-300 ${
          mode === "web"
            ? "bg-primary text-primary-foreground"
            : "bg-surface/40 hover:bg-surface/70"
        }`}
        aria-pressed={mode === "web"}
      >
        <Globe className="h-3 w-3" /> Web
      </button>
    </div>
  );

  return (
    <>
      <div className="flex h-full w-full flex-col bg-background">
        <div className="relative flex-1 min-h-0 bg-white">
          {mode === "reader" ? readerPane : iframe}
          {onAskAtlas && (
            <div className="pointer-events-none absolute bottom-3 right-3 hidden lg:block">
              <div className="pointer-events-auto">{askAtlasBtn}</div>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border bg-background/70 px-4 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-mono text-muted-foreground">
            <Clock className="h-3 w-3" /> {spentLabel}
          </span>
          <div className="flex items-center gap-2">
            {modeToggle}
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
            >
              <ExternalLink className="h-3 w-3" /> Open
            </a>
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface/40 px-2 py-1 hover:bg-surface/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              aria-label="Expand to fullscreen"
            >
              <Maximize2 className="h-3 w-3" /> Expand
            </button>
          </div>
        </div>
      </div>

      <Dialog open={fullscreen} onOpenChange={setFullscreen}>
        <DialogContent className="!fixed !inset-0 !h-dvh !w-screen !max-w-none !translate-x-0 !translate-y-0 !gap-0 flex flex-col overflow-hidden rounded-none border-0 bg-background p-0 [&>button]:hidden">
          <div className="flex items-center gap-3 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur">
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-sm font-semibold">{title}</DialogTitle>
            </div>
            {modeToggle}
            <DialogDescription className="sr-only">
              Full-screen reading view. Press Escape to return to the lesson.
            </DialogDescription>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface/40 px-2.5 py-1 font-mono text-xs">
              <Clock className="h-3 w-3" /> {spentLabel}
            </span>
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface/40 px-2.5 py-1 text-xs hover:bg-surface/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              aria-label="Exit fullscreen"
            >
              <Minimize2 className="h-3 w-3" /> Collapse
            </button>
          </div>
          <div className="relative flex-1 min-h-0 bg-white">
            {mode === "reader" ? readerPane : iframe}
            {onAskAtlas && <div className="absolute bottom-4 right-4">{askAtlasBtn}</div>}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
