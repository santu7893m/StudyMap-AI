import { useEffect, useRef, useState } from "react";

export type AwayEvent = { leftAt: number; returnedAt: number | null; ms: number };

/**
 * Wall-clock timer that accrues ONLY while:
 *   - document.visibilityState === "visible"
 *   - document.hasFocus()
 *
 * When the user leaves the tab or focus is lost we record an AwayEvent
 * and pause accrual. Uses Date.now() deltas so background-tab throttling
 * can't inflate the count. Exposes elapsedSeconds (live via 1s tick) and
 * a getSeconds() snapshot for flush time.
 */
export function useSessionTimer(active: boolean, onReturn?: (awayMs: number) => void) {
  const startRef = useRef<number | null>(null);
  const accumMsRef = useRef(0);
  const leftAtRef = useRef<number | null>(null);
  const awayEventsRef = useRef<AwayEvent[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const canAccrue = () =>
    typeof document !== "undefined" &&
    document.visibilityState === "visible" &&
    document.hasFocus();

  const stop = () => {
    if (startRef.current != null) {
      accumMsRef.current += Date.now() - startRef.current;
      startRef.current = null;
    }
  };
  const start = () => {
    if (startRef.current == null) startRef.current = Date.now();
  };
  const snapshot = () => {
    const live = startRef.current ? Date.now() - startRef.current : 0;
    return Math.floor((accumMsRef.current + live) / 1000);
  };

  useEffect(() => {
    if (!active) {
      stop();
      return;
    }

    const onVis = () => {
      const now = Date.now();
      if (!canAccrue()) {
        if (leftAtRef.current == null && startRef.current != null) {
          leftAtRef.current = now;
        }
        stop();
      } else {
        if (leftAtRef.current != null) {
          const ms = now - leftAtRef.current;
          awayEventsRef.current.push({ leftAt: leftAtRef.current, returnedAt: now, ms });
          if (ms > 3000 && onReturn) onReturn(ms);
          leftAtRef.current = null;
        }
        start();
      }
    };

    if (canAccrue()) start();
    const tick = setInterval(() => setElapsedSeconds(snapshot()), 1000);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onVis);
    window.addEventListener("focus", onVis);

    return () => {
      stop();
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onVis);
      window.removeEventListener("focus", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return {
    elapsedSeconds,
    getSeconds: snapshot,
    getAwayEvents: () => awayEventsRef.current.slice(),
    reset: () => {
      accumMsRef.current = 0;
      startRef.current = null;
      leftAtRef.current = null;
      awayEventsRef.current = [];
      setElapsedSeconds(0);
    },
  };
}
