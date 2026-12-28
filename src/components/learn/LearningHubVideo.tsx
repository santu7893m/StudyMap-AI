import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw } from "lucide-react";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const YT_API_SRC = "https://www.youtube.com/iframe_api";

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

function fmt(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

export type VideoMetrics = {
  uniqueSeconds: number;
  totalSeconds: number;
  percent: number;
  pauseCount: number;
  rewindCount: number;
  seekEvents: Array<{ from: number; to: number; at: number }>;
};

/**
 * YouTube tracker with per-second uniqueness.
 *
 * We sample player.getCurrentTime() every 250ms while state === PLAYING
 * AND the tab is visible+focused. Each integer second the player crosses
 * gets added to a Set — rewatching doesn't inflate the count.
 *
 * onMetrics fires on every meaningful change so the parent can flush.
 */
export function LearningHubVideo({
  url,
  title,
  onMetrics,
  canAccrue,
}: {
  url: string;
  title: string;
  onMetrics: (m: VideoMetrics) => void;
  canAccrue: () => boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const titleRef = useRef(title);
  titleRef.current = title;
  const uniqueRef = useRef<Set<number>>(new Set());
  const lastTimeRef = useRef<number>(0);
  const durationRef = useRef<number>(0);
  const pauseCountRef = useRef(0);
  const rewindCountRef = useRef(0);
  const seekEventsRef = useRef<VideoMetrics["seekEvents"]>([]);
  const stateRef = useRef<number>(-1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);

  const videoId = extractVideoId(url);

  const emit = () => {
    const total = durationRef.current || 0;
    const unique = uniqueRef.current.size;
    onMetrics({
      uniqueSeconds: unique,
      totalSeconds: Math.max(0, Math.round(total)),
      percent: total ? Math.min(100, (unique / total) * 100) : 0,
      pauseCount: pauseCountRef.current,
      rewindCount: rewindCountRef.current,
      seekEvents: seekEventsRef.current.slice(),
    });
  };

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;

    const load = () =>
      new Promise<void>((resolve) => {
        if (window.YT?.Player) return resolve();
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          prev?.();
          resolve();
        };
        if (!document.querySelector(`script[src="${YT_API_SRC}"]`)) {
          const s = document.createElement("script");
          s.src = YT_API_SRC;
          s.async = true;
          document.head.appendChild(s);
        }
      });

    load().then(() => {
      if (cancelled || !containerRef.current) return;
      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId,
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onReady: () => {
            try {
              const iframe = playerRef.current?.getIframe?.();
              if (iframe) iframe.title = titleRef.current;
              const d = playerRef.current?.getDuration?.() ?? 0;
              durationRef.current = d;
              setDuration(d);
              emit();
            } catch {
              /* ignore */
            }
          },
          onStateChange: (e: { data: number }) => {
            const prev = stateRef.current;
            stateRef.current = e.data;
            setPlaying(e.data === 1);
            // 2 = PAUSED
            if (e.data === 2 && prev === 1) {
              pauseCountRef.current++;
              emit();
            }
          },
        },
      });
    });

    // Sample every 250ms while playing + focused
    const tick = setInterval(() => {
      const p = playerRef.current;
      if (!p?.getCurrentTime) return;
      let t = 0;
      try {
        t = p.getCurrentTime() ?? 0;
      } catch {
        return;
      }
      setCurrentTime(t);
      const d = durationRef.current || (p.getDuration?.() ?? 0);
      if (d && d !== durationRef.current) {
        durationRef.current = d;
        setDuration(d);
      }

      const state = stateRef.current;
      // Seek detection: any state, jump > 2s away from last sample
      const prev = lastTimeRef.current;
      const jumped = Math.abs(t - prev) > 2;
      if (jumped) {
        seekEventsRef.current.push({ from: prev, to: t, at: Date.now() });
        if (t < prev - 2) rewindCountRef.current++;
      }
      lastTimeRef.current = t;

      // Only credit unique-seconds while actively playing + visible + focused
      if (state === 1 && canAccrue()) {
        // Add every integer second between prev and t (skip on seek jump)
        if (!jumped) {
          const from = Math.floor(prev);
          const to = Math.floor(t);
          if (to >= from) {
            for (let s = from; s <= to; s++) uniqueRef.current.add(s);
          }
        } else {
          uniqueRef.current.add(Math.floor(t));
        }
      }
      emit();
    }, 250);

    return () => {
      cancelled = true;
      clearInterval(tick);
      try {
        playerRef.current?.destroy?.();
      } catch {
        /* ignore */
      }
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  if (!videoId) {
    return (
      <div className="flex h-full items-center justify-center bg-surface/30 text-sm text-muted-foreground p-6 text-center">
        This YouTube URL isn't recognized. Please open it directly:
        <br />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline break-all"
        >
          {url}
        </a>
      </div>
    );
  }

  const percent = duration ? (uniqueRef.current.size / duration) * 100 : 0;

  return (
    <div className="flex h-full w-full flex-col bg-black">
      <div className="aspect-video w-full">
        <div ref={containerRef} className="h-full w-full" />
      </div>
      <div className="border-t border-border bg-background/70 px-4 py-2.5">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-mono text-muted-foreground">
            {playing ? <Play className="h-3 w-3 text-success" /> : <Pause className="h-3 w-3" />}
            {fmt(currentTime)} / {fmt(duration)}
          </span>
          <span className="font-mono text-muted-foreground">
            {Math.round(percent)}% watched · Paused {pauseCountRef.current}× ·{" "}
            <RotateCcw className="inline h-3 w-3 -mt-0.5" /> {rewindCountRef.current}×
          </span>
        </div>
        <div
          className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface/60"
          role="progressbar"
          aria-label="Video watched"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(100, Math.round(percent))}
          aria-valuetext={`${Math.min(100, Math.round(percent))}% watched`}
        >
          <div
            className="h-full bg-gradient-to-r from-primary via-violet to-success transition-all"
            style={{ width: `${Math.min(100, percent)}%` }}
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
}
