import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { logResourceTime } from "@/lib/study.functions";
import { invalidateStudyData } from "@/lib/study-queries";
import { ExternalLink, Clock } from "lucide-react";
import { toast } from "sonner";

/**
 * Accurate document time tracker.
 *
 * The doc opens in an in-app iframe. We only count time when:
 *   - the reader is open
 *   - the tab is visible AND focused
 *   - the user has interacted (scroll/click/keypress) within the last 90s
 *
 * No interaction → auto-pause (prevents idle inflation).
 * 60s heartbeat + final flush on close.
 */

const FLUSH_MIN_SECONDS = 5;
const HEARTBEAT_MS = 60_000;
const IDLE_TIMEOUT_MS = 90_000;

export function DocReader({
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
  const activeSinceRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef(0);
  const pendingFlushRef = useRef(0);
  const lastInteractionRef = useRef<number>(Date.now());
  const flushLock = useRef(false);
  const [elapsedS, setElapsedS] = useState(0);

  const logFn = useServerFn(logResourceTime);
  const qc = useQueryClient();

  const stopAccrual = () => {
    if (activeSinceRef.current != null) {
      accumulatedMsRef.current += Date.now() - activeSinceRef.current;
      activeSinceRef.current = null;
    }
  };
  const startAccrual = () => {
    if (activeSinceRef.current == null) activeSinceRef.current = Date.now();
  };
  const currentSeconds = () => {
    const live = activeSinceRef.current ? Date.now() - activeSinceRef.current : 0;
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
          resource_kind: "doc",
          resource_url: url,
          resource_title: title,
          roadmap_id: roadmapId ?? null,
          topic_id: topicId ?? null,
        },
      });
      pendingFlushRef.current = total;
      invalidateStudyData(qc, roadmapId);
    } catch (e) {
      if (final) toast.error("Couldn't save read time: " + (e as Error).message);
    } finally {
      flushLock.current = false;
    }
  };

  useEffect(() => {
    if (!open) return;
    accumulatedMsRef.current = 0;
    pendingFlushRef.current = 0;
    activeSinceRef.current = null;
    lastInteractionRef.current = Date.now();
    setElapsedS(0);

    const shouldAccrue = () =>
      document.visibilityState === "visible" &&
      document.hasFocus() &&
      Date.now() - lastInteractionRef.current < IDLE_TIMEOUT_MS;

    const reeval = () => {
      if (shouldAccrue()) startAccrual();
      else stopAccrual();
    };

    // Any user activity counts as interaction (in host page — we can't hear
    // events inside a cross-origin iframe, but scroll/click on the modal
    // container still fires here).
    const onInteract = () => {
      lastInteractionRef.current = Date.now();
      reeval();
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
    document.addEventListener("visibilitychange", reeval);
    window.addEventListener("blur", reeval);
    window.addEventListener("focus", reeval);

    // Only start accruing if the tab is actually visible+focused right now.
    if (shouldAccrue()) startAccrual();
    const tick = setInterval(() => {
      // Auto-pause if idle timeout elapsed.
      if (!shouldAccrue()) stopAccrual();
      setElapsedS(currentSeconds());
    }, 1000);
    const heartbeat = setInterval(() => {
      void flush(false);
    }, HEARTBEAT_MS);

    return () => {
      stopAccrual();
      clearInterval(tick);
      clearInterval(heartbeat);
      events.forEach((e) => window.removeEventListener(e, onInteract));
      document.removeEventListener("visibilitychange", reeval);
      window.removeEventListener("blur", reeval);
      window.removeEventListener("focus", reeval);
      void flush(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, url]);

  const mm = String(Math.floor(elapsedS / 60)).padStart(2, "0");
  const ss = String(elapsedS % 60).padStart(2, "0");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[85vh] p-0 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border shrink-0">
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
              <ExternalLink className="h-3 w-3" /> Open in tab
            </a>
          </div>
        </div>
        <div className="flex-1 min-h-0 bg-white">
          {/* Security: never combine `allow-same-origin` with `allow-scripts`
              for untrusted third-party pages — together they let framed scripts
              escape the sandbox. Omitting it isolates the frame in an opaque
              origin so it cannot reach the parent app or its storage. */}
          <iframe
            src={url}
            title={title}
            className="h-full w-full border-0"
            sandbox="allow-scripts allow-popups allow-forms"
            referrerPolicy="no-referrer"
          />
        </div>
        <p className="px-4 py-2 text-[11px] text-muted-foreground border-t border-border shrink-0">
          Time counts while this tab is focused. If you don't scroll or interact for 90s, the timer
          pauses.
        </p>
      </DialogContent>
    </Dialog>
  );
}
