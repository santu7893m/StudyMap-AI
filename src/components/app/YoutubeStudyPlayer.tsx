import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { logResourceTime } from "@/lib/study.functions";
import { invalidateStudyData } from "@/lib/study-queries";
import { ExternalLink, Clock } from "lucide-react";
import { toast } from "sonner";

/**
 * Accurate YouTube time tracker.
 *
 * Uses the official YouTube IFrame Player API. We only count time when:
 *   - the player state === PLAYING (1)
 *   - the tab is visible (document.visibilityState === "visible")
 *   - the window has focus
 *
 * Every 60s we flush accumulated whole-seconds to the server; on close we
 * flush whatever's left. Segments < 5s are discarded (scrubbing noise).
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const YT_API_SRC = "https://www.youtube.com/iframe_api";
const FLUSH_MIN_SECONDS = 5;
const HEARTBEAT_MS = 60_000;

function extractVideoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") return u.pathname.slice(1) || null;
    if (u.hostname.endsWith("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return v;
      const m = u.pathname.match(/\/(embed|shorts|v)\/([^/?#]+)/);
      if (m) return m[2];
    }
  } catch {
    /* ignore */
  }
  return null;
}

function loadYouTubeApi(): Promise<typeof window.YT> {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    if (!document.querySelector(`script[src="${YT_API_SRC}"]`)) {
      const s = document.createElement("script");
      s.src = YT_API_SRC;
      s.async = true;
      document.head.appendChild(s);
    }
  });
}

export function YoutubeStudyPlayer({
  open,
  onOpenChange,
  url,
  title,
  roadmapId,
  topicId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  url: string;
  title: string;
  roadmapId?: string | null;
  topicId?: string | null;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const playingSinceRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef(0);
  const pendingFlushRef = useRef(0); // whole seconds already sent, avoids double-counting
  const flushLock = useRef(false);
  const [elapsedS, setElapsedS] = useState(0);

  const logFn = useServerFn(logResourceTime);
  const qc = useQueryClient();
  const videoId = extractVideoId(url);

  const stopAccrual = () => {
    if (playingSinceRef.current != null) {
      accumulatedMsRef.current += Date.now() - playingSinceRef.current;
      playingSinceRef.current = null;
    }
  };
  const startAccrual = () => {
    if (playingSinceRef.current == null) playingSinceRef.current = Date.now();
  };
  const currentSeconds = () => {
    const live = playingSinceRef.current ? Date.now() - playingSinceRef.current : 0;
    return Math.floor((accumulatedMsRef.current + live) / 1000);
  };

  const flush = async (final = false) => {
    if (flushLock.current) return;
    const total = currentSeconds();
    const delta = total - pendingFlushRef.current;
    if (delta < FLUSH_MIN_SECONDS) {
      if (final) pendingFlushRef.current = total;
      return;
    }
    flushLock.current = true;
    try {
      await logFn({
        data: {
          duration_seconds: delta,
          resource_kind: "video",
          resource_url: url,
          resource_title: title,
          roadmap_id: roadmapId ?? null,
          topic_id: topicId ?? null,
        },
      });
      pendingFlushRef.current = total;
      // Immediately refresh weekly/range graphs, mission stats and roadmap cards.
      invalidateStudyData(qc, roadmapId);
    } catch (e) {
      // Best-effort — surface once but keep counter so next flush retries.
      if (final) toast.error("Couldn't save watch time: " + (e as Error).message);
    } finally {
      flushLock.current = false;
    }
  };

  // Set up / tear down player when the dialog opens.
  useEffect(() => {
    if (!open || !videoId) return;
    let cancelled = false;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    let tick: ReturnType<typeof setInterval> | null = null;

    accumulatedMsRef.current = 0;
    pendingFlushRef.current = 0;
    playingSinceRef.current = null;
    setElapsedS(0);

    const shouldAccrue = () => document.visibilityState === "visible" && document.hasFocus();

    const onVis = () => {
      if (!shouldAccrue()) stopAccrual();
      else if (playerRef.current?.getPlayerState?.() === 1) startAccrual();
    };

    loadYouTubeApi().then((YT) => {
      if (cancelled || !containerRef.current) return;
      playerRef.current = new YT.Player(containerRef.current, {
        videoId,
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onStateChange: (e: { data: number }) => {
            // 1=PLAYING, others=stop accrual
            if (e.data === 1 && shouldAccrue()) startAccrual();
            else stopAccrual();
          },
        },
      });
    });

    tick = setInterval(() => setElapsedS(currentSeconds()), 1000);
    heartbeat = setInterval(() => {
      void flush(false);
    }, HEARTBEAT_MS);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onVis);
    window.addEventListener("focus", onVis);

    return () => {
      cancelled = true;
      stopAccrual();
      if (heartbeat) clearInterval(heartbeat);
      if (tick) clearInterval(tick);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onVis);
      window.removeEventListener("focus", onVis);
      // Final flush (fire-and-forget).
      void flush(true);
      try {
        playerRef.current?.destroy?.();
      } catch {
        /* ignore */
      }
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, videoId, url]);

  if (!videoId) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Can't embed this video</DialogTitle>
          <p className="text-sm text-muted-foreground">
            This link isn't a supported YouTube URL. Open it on YouTube instead.
          </p>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open on YouTube
          </a>
        </DialogContent>
      </Dialog>
    );
  }

  const mm = String(Math.floor(elapsedS / 60)).padStart(2, "0");
  const ss = String(elapsedS % 60).padStart(2, "0");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
          <DialogTitle className="text-sm font-semibold truncate">{title}</DialogTitle>
          <div className="flex items-center gap-3 shrink-0 text-xs">
            <span className="inline-flex items-center gap-1 font-mono text-muted-foreground">
              <Clock className="h-3.5 w-3.5" /> {mm}:{ss}
            </span>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <ExternalLink className="h-3 w-3" /> YouTube
            </a>
          </div>
        </div>
        <div className="aspect-video bg-black">
          <div ref={containerRef} className="h-full w-full" />
        </div>
        <p className="px-4 py-2 text-[11px] text-muted-foreground border-t border-border">
          Time only counts while the video is playing and this tab is focused.
        </p>
      </DialogContent>
    </Dialog>
  );
}
