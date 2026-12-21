import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Play, Pause, RotateCcw, Coffee, Brain } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { logStudySession } from "@/lib/study.functions";
import { invalidateStudyData } from "@/lib/study-queries";
import { toast } from "sonner";

type Mode = "focus" | "break";
const FOCUS_SEC = 25 * 60;
const BREAK_SEC = 5 * 60;

type Persisted = {
  mode: Mode;
  remaining: number;
  running: boolean;
  // epoch ms when the current running interval started (for drift-free counting)
  startedAt: number | null;
  startedFrom: number; // remaining at startedAt
  sessionsToday: number;
  sessionDate: string; // YYYY-MM-DD
};

const KEY = "studymap.pomodoro.v1";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function load(): Persisted {
  if (typeof window === "undefined") {
    return {
      mode: "focus",
      remaining: FOCUS_SEC,
      running: false,
      startedAt: null,
      startedFrom: FOCUS_SEC,
      sessionsToday: 0,
      sessionDate: todayStr(),
    };
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) throw new Error("none");
    const p = JSON.parse(raw) as Persisted;
    // Reset daily counter if a new day
    if (p.sessionDate !== todayStr()) {
      p.sessionsToday = 0;
      p.sessionDate = todayStr();
    }
    // If running, recompute remaining from wall clock
    if (p.running && p.startedAt) {
      const elapsed = Math.floor((Date.now() - p.startedAt) / 1000);
      p.remaining = Math.max(0, p.startedFrom - elapsed);
      if (p.remaining === 0) {
        // Finished while away — flip mode
        const wasFocus = p.mode === "focus";
        if (wasFocus) p.sessionsToday += 1;
        p.mode = wasFocus ? "break" : "focus";
        p.remaining = wasFocus ? BREAK_SEC : FOCUS_SEC;
        p.running = false;
        p.startedAt = null;
        p.startedFrom = p.remaining;
      }
    }
    return p;
  } catch {
    return {
      mode: "focus",
      remaining: FOCUS_SEC,
      running: false,
      startedAt: null,
      startedFrom: FOCUS_SEC,
      sessionsToday: 0,
      sessionDate: todayStr(),
    };
  }
}

function save(p: Persisted) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

function fmt(sec: number) {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, "0");
  const s = (sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function PomodoroTimer() {
  const [state, setState] = useState<Persisted>(() => load());
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const logFn = useServerFn(logStudySession);
  const qc = useQueryClient();

  // Persist on every change
  useEffect(() => {
    save(state);
  }, [state]);

  // Drive the ticking
  useEffect(() => {
    if (!state.running) {
      if (tickRef.current) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
      return;
    }
    tickRef.current = setInterval(() => {
      setState((prev) => {
        if (!prev.running || !prev.startedAt) return prev;
        const elapsed = Math.floor((Date.now() - prev.startedAt) / 1000);
        const remaining = Math.max(0, prev.startedFrom - elapsed);
        if (remaining > 0) return { ...prev, remaining };
        // Finished
        const wasFocus = prev.mode === "focus";
        const nextMode: Mode = wasFocus ? "break" : "focus";
        const nextRemaining = wasFocus ? BREAK_SEC : FOCUS_SEC;
        // Best-effort notification (no permission prompt)
        try {
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification(wasFocus ? "Focus session done!" : "Break over — back to it!");
          }
        } catch {
          /* ignore */
        }
        // Log focus session to backend + award XP
        if (wasFocus) {
          logFn({ data: { duration_seconds: FOCUS_SEC, kind: "focus", source: "pomodoro" } })
            .then(() => {
              invalidateStudyData(qc);
              toast.success(`+${Math.round(FOCUS_SEC / 60)} XP · focus session logged 🔥`, {
                duration: 2500,
              });
            })
            .catch(() => {
              /* silent — user may be offline */
            });
        }
        return {
          ...prev,
          mode: nextMode,
          remaining: nextRemaining,
          running: false,
          startedAt: null,
          startedFrom: nextRemaining,
          sessionsToday: prev.sessionsToday + (wasFocus ? 1 : 0),
        };
      });
    }, 250);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [state.running, logFn, qc]);

  const start = () => {
    // Request notif permission first time we start (silent if denied)
    try {
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "default"
      ) {
        Notification.requestPermission().catch(() => {});
      }
    } catch {
      /* ignore */
    }
    setState((prev) => ({
      ...prev,
      running: true,
      startedAt: Date.now(),
      startedFrom: prev.remaining,
    }));
  };

  const pause = () => {
    setState((prev) => ({ ...prev, running: false, startedAt: null, startedFrom: prev.remaining }));
  };

  const reset = () => {
    const full = state.mode === "focus" ? FOCUS_SEC : BREAK_SEC;
    setState((prev) => ({
      ...prev,
      running: false,
      startedAt: null,
      startedFrom: full,
      remaining: full,
    }));
  };

  const switchMode = (m: Mode) => {
    const full = m === "focus" ? FOCUS_SEC : BREAK_SEC;
    setState((prev) => ({
      ...prev,
      mode: m,
      remaining: full,
      running: false,
      startedAt: null,
      startedFrom: full,
    }));
  };

  const total = state.mode === "focus" ? FOCUS_SEC : BREAK_SEC;
  const pct = ((total - state.remaining) / total) * 100;
  const isFocus = state.mode === "focus";
  const ringColor = isFocus ? "#0099FF" : "#00C9A7";
  const ringColor2 = isFocus ? "#8B5CF6" : "#5EEAD4";

  // SVG ring
  const SIZE = 132;
  const STROKE = 8;
  const R = (SIZE - STROKE) / 2;
  const C = 2 * Math.PI * R;
  const offset = C - (pct / 100) * C;

  return (
    <div
      className="relative overflow-hidden rounded-2xl border p-5"
      style={{
        borderColor: "rgba(139,92,246,0.18)",
        background: "linear-gradient(180deg, rgba(255,255,255,0.02), transparent), #0B0F1C",
      }}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full blur-3xl opacity-40"
        style={{ background: ringColor }}
      />

      <div className="relative flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Focus timer
          </div>
          <h3 className="mt-1 font-display text-lg font-bold">
            {isFocus ? "Deep work" : "Quick break"}
          </h3>
        </div>
        <div
          className="inline-flex rounded-lg border p-0.5"
          style={{ borderColor: "rgba(139,92,246,0.2)" }}
        >
          <button
            onClick={() => switchMode("focus")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              isFocus ? "text-white" : "text-muted-foreground hover:text-foreground"
            }`}
            style={
              isFocus ? { background: "linear-gradient(135deg, #0099FF, #8B5CF6)" } : undefined
            }
          >
            <Brain className="h-3 w-3" /> 25m
          </button>
          <button
            onClick={() => switchMode("break")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              !isFocus ? "text-white" : "text-muted-foreground hover:text-foreground"
            }`}
            style={
              !isFocus ? { background: "linear-gradient(135deg, #00C9A7, #5EEAD4)" } : undefined
            }
          >
            <Coffee className="h-3 w-3" /> 5m
          </button>
        </div>
      </div>

      <div className="relative mt-4 flex items-center gap-5">
        <div className="relative" style={{ width: SIZE, height: SIZE }}>
          <svg width={SIZE} height={SIZE} className="-rotate-90">
            <defs>
              <linearGradient id="pomo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={ringColor} />
                <stop offset="100%" stopColor={ringColor2} />
              </linearGradient>
            </defs>
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth={STROKE}
              fill="none"
            />
            <motion.circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              stroke="url(#pomo-grad)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={C}
              animate={{ strokeDashoffset: offset }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div className="text-center">
              <div
                className="font-mono text-2xl font-bold tabular-nums"
                style={{ color: ringColor2 }}
              >
                {fmt(state.remaining)}
              </div>
              <div className="mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                {isFocus ? "Focus" : "Break"}
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-2">
            {state.running ? (
              <button
                onClick={pause}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
                style={{ background: "linear-gradient(135deg, #FF6B6B, #FFD93D)" }}
              >
                <Pause className="h-4 w-4" /> Pause
              </button>
            ) : (
              <button
                onClick={start}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
                style={{ background: `linear-gradient(135deg, ${ringColor}, ${ringColor2})` }}
              >
                <Play className="h-4 w-4" /> {state.remaining < total ? "Resume" : "Start"}
              </button>
            )}
            <button
              onClick={reset}
              className="grid h-10 w-10 place-items-center rounded-xl border text-muted-foreground transition hover:text-foreground hover:bg-white/[0.04]"
              style={{ borderColor: "rgba(139,92,246,0.18)" }}
              aria-label="Reset"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
          <div
            className="rounded-lg border px-3 py-2"
            style={{ borderColor: "rgba(139,92,246,0.14)", background: "rgba(255,255,255,0.02)" }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Sessions today</span>
              <span className="font-bold" style={{ color: "#FFD93D" }}>
                {state.sessionsToday}
              </span>
            </div>
            <div className="mt-1.5 flex gap-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-1.5 flex-1 rounded-full"
                  style={{
                    background:
                      i < state.sessionsToday
                        ? "linear-gradient(90deg, #00C9A7, #5EEAD4)"
                        : "rgba(255,255,255,0.06)",
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
