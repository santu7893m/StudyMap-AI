import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, Flame, CheckCircle2 } from "lucide-react";

/**
 * The Reactor — live XP + level hero for the dashboard.
 *
 * Reads `xp_total` / `level` from the dashboard overview (already refetched
 * every 60s by the learning-hub heartbeat's queryClient invalidation). To
 * make the meter visibly move in real time — even in a second tab — the
 * Learning Hub writes an "active session" descriptor to
 * `localStorage["studymap:active-session"]` on every heartbeat and clears
 * it on close. We listen for that key and display the live delta pill.
 *
 * XP is still authoritative on the server: `logLearningEvent` awards 1 XP
 * per newly-elapsed minute, capped by `award_xp` at 500 per call.
 */

const ACTIVE_KEY = "studymap:active-session";

type ActiveSession = {
  id: string;
  startedAt: number;
  resource_kind: "video" | "doc";
  resource_title: string;
  elapsedSeconds: number;
};

function readActive(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    const j = JSON.parse(raw) as ActiveSession;
    // Stale sessions (no heartbeat for 3 minutes) are treated as gone.
    if (Date.now() - j.startedAt > 8 * 60 * 60_000) return null;
    return j;
  } catch {
    return null;
  }
}

export function Reactor({
  xp,
  level,
  streak,
  todayDone,
  todayTotal,
  recentXp,
}: {
  xp: number;
  level: number;
  streak: number;
  todayDone: number;
  todayTotal: number;
  /** last 14 sessions' XP deltas for the spark bar */
  recentXp?: number[];
}) {
  const xpForLevel = level * level * 50;
  const xpPrev = (level - 1) * (level - 1) * 50;
  const pct =
    xpForLevel > xpPrev
      ? Math.max(0, Math.min(100, Math.round(((xp - xpPrev) / (xpForLevel - xpPrev)) * 100)))
      : 0;

  const [active, setActive] = useState<ActiveSession | null>(null);
  const [tick, setTick] = useState(0);
  const [summary, setSummary] = useState<{ addedXp: number; minutes: number } | null>(null);
  const [lastXp, setLastXp] = useState(xp);

  // Poll the active-session key. `storage` events don't fire in the same tab
  // that wrote them, so we combine both.
  useEffect(() => {
    const sync = () => setActive(readActive());
    sync();
    const iv = setInterval(sync, 2000);
    const onStorage = (e: StorageEvent) => {
      if (e.key === ACTIVE_KEY) sync();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      clearInterval(iv);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Live 1s tick so the "+X XP · mm:ss" pill counts up smoothly.
  useEffect(() => {
    if (!active) return;
    const iv = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(iv);
  }, [active]);

  // When XP jumps up and no active session is present → session just ended.
  useEffect(() => {
    if (xp === lastXp) return;
    const delta = xp - lastXp;
    setLastXp(xp);
    if (delta > 0 && !active) {
      setSummary({ addedXp: delta, minutes: Math.max(1, delta) });
      const t = setTimeout(() => setSummary(null), 20_000);
      return () => clearTimeout(t);
    }
  }, [xp, lastXp, active]);

  const liveSeconds = active ? active.elapsedSeconds + tick : 0;
  const liveMinutes = Math.floor(liveSeconds / 60);
  const liveXp = Math.max(0, Math.min(500, liveMinutes));

  const sparks = useMemo(() => {
    const arr = (recentXp ?? []).slice(-14);
    while (arr.length < 14) arr.unshift(0);
    const max = Math.max(1, ...arr);
    return arr.map((v) => Math.max(4, Math.round((v / max) * 100)));
  }, [recentXp]);

  return (
    <div
      className="relative overflow-hidden rounded-3xl border p-6 md:p-7"
      style={{
        borderColor: "rgba(198,255,61,0.18)",
        background:
          "radial-gradient(600px circle at 100% 0%, rgba(198,255,61,0.10), transparent 55%), radial-gradient(500px circle at 0% 100%, rgba(0,224,255,0.08), transparent 60%), #0B0F1C",
      }}
    >
      <div className="grid gap-6 md:grid-cols-[1fr_auto_auto]">
        {/* Level + XP */}
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <Zap className="h-3 w-3" style={{ color: "#C6FF3D" }} />
            The Reactor
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <div
              className="font-mono text-5xl md:text-6xl font-black leading-none tracking-tight"
              style={{ color: "#F5F7FA" }}
            >
              L{String(level).padStart(2, "0")}
            </div>
            <div className="font-mono text-xs text-muted-foreground">
              <span style={{ color: "#C6FF3D" }}>{xp.toLocaleString()}</span>
              <span className="mx-1">/</span>
              <span>{xpForLevel.toLocaleString()} XP</span>
            </div>
          </div>

          {/* Progress rail */}
          <div
            className="relative mt-4 h-4 w-full rounded-full overflow-hidden"
            style={{ background: "rgba(255,255,255,0.05)" }}
          >
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full"
              initial={{ width: "0%" }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              style={{
                background: "linear-gradient(90deg, #C6FF3D 0%, #A6E600 100%)",
                boxShadow: "0 0 20px rgba(198,255,61,0.35)",
              }}
            />
            {active && (
              <motion.div
                className="absolute inset-y-0"
                style={{
                  left: `${pct}%`,
                  width: 3,
                  background: "#FFFFFF",
                  boxShadow: "0 0 12px #C6FF3D",
                }}
                animate={{ opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 1.2, repeat: Infinity }}
              />
            )}
          </div>

          <div className="mt-2 flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
            <span>{pct}%</span>
            <span>·</span>
            <span>{Math.max(0, xpForLevel - xp)} XP to L{level + 1}</span>
          </div>

          {/* Live delta pill */}
          <AnimatePresence>
            {active && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold"
                style={{
                  borderColor: "rgba(198,255,61,0.35)",
                  background: "rgba(198,255,61,0.08)",
                  color: "#C6FF3D",
                }}
              >
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full animate-pulse"
                  style={{ background: "#C6FF3D" }}
                />
                <span className="font-mono">
                  +{liveXp} XP · {String(Math.floor(liveSeconds / 60)).padStart(2, "0")}:
                  {String(liveSeconds % 60).padStart(2, "0")}
                </span>
                <span className="text-muted-foreground font-normal truncate max-w-[180px]">
                  {active.resource_title}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Session summary chip */}
          <AnimatePresence>
            {summary && !active && (
              <motion.button
                type="button"
                onClick={() => setSummary(null)}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold"
                style={{
                  borderColor: "rgba(0,224,255,0.35)",
                  background: "rgba(0,224,255,0.08)",
                  color: "#00E0FF",
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="font-mono">Session complete · +{summary.addedXp} XP</span>
                <span className="text-muted-foreground font-normal">tap to dismiss</span>
              </motion.button>
            )}
          </AnimatePresence>

          {/* Spark bar */}
          <div className="mt-5 flex items-end gap-1 h-8" aria-label="Recent XP">
            {sparks.map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-sm"
                style={{
                  height: `${h}%`,
                  background:
                    i === sparks.length - 1 ? "#C6FF3D" : "rgba(198,255,61,0.35)",
                }}
              />
            ))}
          </div>
        </div>

        {/* Streak tile */}
        <ReactorStat
          icon={<Flame className="h-4 w-4" style={{ color: "#FF7A45" }} />}
          label="Streak"
          value={`${streak}d`}
          tint="#FF7A45"
        />

        {/* Today tile */}
        <ReactorStat
          label="Today"
          value={`${todayDone}/${todayTotal || 0}`}
          tint="#00E0FF"
          sub={todayTotal ? `${Math.round((todayDone / todayTotal) * 100)}% done` : "no tasks"}
        />
      </div>
    </div>
  );
}

function ReactorStat({
  icon,
  label,
  value,
  tint,
  sub,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  tint: string;
  sub?: string;
}) {
  return (
    <div
      className="min-w-[128px] rounded-2xl border px-4 py-3"
      style={{
        borderColor: "rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.02)",
      }}
    >
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        {icon} {label}
      </div>
      <div className="mt-1 font-mono text-2xl font-black" style={{ color: tint }}>
        {value}
      </div>
      {sub && <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
