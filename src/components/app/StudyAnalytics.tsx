import { useMemo } from "react";
import { motion } from "framer-motion";
import { BarChart3, TrendingUp, Activity, Trophy, CalendarDays, Flame } from "lucide-react";

type Day = { date: string; minutes: number };

/**
 * Focus Lab palette:
 *   XP / weekly bars → lime  #C6FF3D
 *   30-day heatmap  → cyan  #00E0FF
 *   90-day heatmap  → violet #A78BFA
 * All numerals rendered in JetBrains Mono (font-mono).
 */

export function StudyAnalytics({
  week,
  days30,
  days90,
  weekTotal,
  monthTotal,
  consistency,
  bestDay,
  avgPerActiveDay,
  activeDays90,
}: {
  week: Day[];
  days30: Day[];
  days90?: Day[];
  weekTotal: number;
  monthTotal: number;
  consistency: number;
  bestDay?: { date: string; minutes: number };
  avgPerActiveDay?: number;
  activeDays90?: number;
}) {
  const maxWeek = Math.max(1, ...week.map((d) => d.minutes));
  const maxMonth = Math.max(1, ...days30.map((d) => d.minutes));
  const weekLabels = useMemo(
    () => week.map((d) => new Date(d.date).toLocaleDateString(undefined, { weekday: "short" })),
    [week],
  );

  // 90-day contribution grid — bucket into weeks (columns) × 7 days (rows).
  // First column starts on the Sunday preceding the earliest day so rows
  // line up cleanly to weekday.
  const heatmap = useMemo(() => {
    if (!days90 || days90.length === 0) return { weeks: [] as (Day | null)[][], max: 1 };
    const first = new Date(days90[0].date + "T00:00:00");
    const leadingBlanks = first.getDay(); // 0..6 (Sun..Sat)
    const cells: (Day | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push(null);
    cells.push(...days90);
    // pad to complete weeks
    while (cells.length % 7 !== 0) cells.push(null);
    const weeks: (Day | null)[][] = [];
    for (let c = 0; c < cells.length; c += 7) weeks.push(cells.slice(c, c + 7));
    const max = Math.max(1, ...days90.map((d) => d.minutes));
    return { weeks, max };
  }, [days90]);


  const bestDayLabel = bestDay && bestDay.minutes > 0
    ? new Date(bestDay.date + "T00:00:00").toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : "—";

  return (
    <div className="space-y-5">
    <div className="grid gap-5 md:grid-cols-2">

      {/* Weekly bars — lime */}
      <div
        className="rounded-2xl border p-5"
        style={{
          borderColor: "rgba(198,255,61,0.16)",
          background: "linear-gradient(180deg, rgba(255,255,255,0.02), transparent), #0B0F1C",
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="grid h-9 w-9 place-items-center rounded-xl"
              style={{ background: "rgba(198,255,61,0.12)" }}
            >
              <BarChart3 className="h-4 w-4" style={{ color: "#C6FF3D" }} />
            </div>
            <div>
              <h3 className="font-display text-base font-bold">This week</h3>
              <p className="text-[11px] text-muted-foreground font-mono">
                {Math.round((weekTotal / 60) * 10) / 10}h studied
              </p>
            </div>
          </div>
          <span
            className="text-[10px] font-semibold uppercase tracking-[0.16em] font-mono"
            style={{ color: "#C6FF3D" }}
          >
            7 days
          </span>
        </div>

        <div className="mt-5 flex h-32 items-end gap-2">
          {week.map((d, i) => {
            const h = (d.minutes / maxWeek) * 100;
            const isToday = i === week.length - 1;
            return (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(h, 3)}%` }}
                  transition={{ delay: i * 0.05, duration: 0.5 }}
                  className="w-full rounded-t-md"
                  style={{
                    background: d.minutes > 0 ? "#C6FF3D" : "rgba(255,255,255,0.05)",
                    boxShadow: isToday ? "0 0 12px rgba(198,255,61,0.55)" : undefined,
                  }}
                />
                <div className="text-[9px] font-semibold text-muted-foreground font-mono">
                  {weekLabels[i]?.[0]}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Monthly heatmap — cyan */}
      <div
        className="rounded-2xl border p-5"
        style={{
          borderColor: "rgba(0,224,255,0.16)",
          background: "linear-gradient(180deg, rgba(255,255,255,0.02), transparent), #0B0F1C",
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="grid h-9 w-9 place-items-center rounded-xl"
              style={{ background: "rgba(0,224,255,0.10)" }}
            >
              <Activity className="h-4 w-4" style={{ color: "#00E0FF" }} />
            </div>
            <div>
              <h3 className="font-display text-base font-bold">Last 30 days</h3>
              <p className="text-[11px] text-muted-foreground font-mono">
                {Math.round((monthTotal / 60) * 10) / 10}h total
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Consistency
            </div>
            <div className="font-mono text-lg font-black" style={{ color: "#00E0FF" }}>
              {consistency}%
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-10 gap-1">
          {days30.map((d, i) => {
            const intensity = d.minutes === 0 ? 0 : Math.min(1, d.minutes / maxMonth);
            return (
              <motion.div
                key={d.date}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: i * 0.01 }}
                className="aspect-square rounded-sm"
                title={`${d.date}: ${d.minutes}m`}
                style={{
                  background:
                    intensity === 0
                      ? "rgba(255,255,255,0.04)"
                      : `rgba(0,224,255,${0.2 + intensity * 0.7})`,
                  boxShadow: intensity > 0.7 ? "0 0 4px rgba(0,224,255,0.55)" : undefined,
                }}
              />
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between text-[10px] text-muted-foreground font-mono">
          <span>30d ago</span>
          <div className="flex items-center gap-1">
            <span>Less</span>
            {[0.2, 0.4, 0.65, 0.95].map((a) => (
              <div
                key={a}
                className="h-2.5 w-2.5 rounded-sm"
                style={{ background: `rgba(0,224,255,${a})` }}
              />
            ))}
            <span>More</span>
          </div>
          <span>Today</span>
        </div>
      </div>
    </div>

    {/* 90-day contribution heatmap — violet */}
    {days90 && days90.length > 0 && (
      <div
        className="rounded-2xl border p-5"
        style={{
          borderColor: "rgba(167,139,250,0.18)",
          background: "linear-gradient(180deg, rgba(255,255,255,0.02), transparent), #0B0F1C",
        }}
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <div
              className="grid h-9 w-9 place-items-center rounded-xl"
              style={{ background: "rgba(167,139,250,0.12)" }}
            >
              <CalendarDays className="h-4 w-4" style={{ color: "#A78BFA" }} />
            </div>
            <div>
              <h3 className="font-display text-base font-bold">Last 90 days</h3>
              <p className="text-[11px] text-muted-foreground font-mono">
                {activeDays90 ?? 0} active days · avg {avgPerActiveDay ?? 0}m / active day
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5"
            style={{ borderColor: "rgba(255,122,69,0.25)", background: "rgba(255,122,69,0.06)" }}>
            <Flame className="h-3.5 w-3.5" style={{ color: "#FF7A45" }} />
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Best day</div>
            <div className="font-mono text-xs font-bold" style={{ color: "#FF7A45" }}>
              {bestDayLabel} · {bestDay?.minutes ?? 0}m
            </div>
          </div>
        </div>

        <div className="mt-5 flex gap-3 overflow-x-auto">
          <div className="flex flex-col justify-between py-0.5 text-[9px] text-muted-foreground font-mono select-none">
            <span>Mon</span>
            <span>Wed</span>
            <span>Fri</span>
          </div>
          <div className="flex gap-[3px]">
            {heatmap.weeks.map((wk, ci) => (
              <div key={ci} className="flex flex-col gap-[3px]">
                {wk.map((cell, ri) => {
                  if (!cell) return <div key={ri} className="h-3 w-3" />;
                  const intensity = cell.minutes === 0 ? 0 : Math.min(1, cell.minutes / heatmap.max);
                  return (
                    <motion.div
                      key={cell.date}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: ci * 0.01 }}
                      className="h-3 w-3 rounded-[3px]"
                      title={`${cell.date}: ${cell.minutes}m`}
                      style={{
                        background:
                          intensity === 0
                            ? "rgba(255,255,255,0.04)"
                            : `rgba(167,139,250,${0.2 + intensity * 0.75})`,
                        boxShadow: intensity > 0.75 ? "0 0 4px rgba(167,139,250,0.6)" : undefined,
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-1 text-[10px] text-muted-foreground font-mono">
          <span>Less</span>
          {[0.2, 0.4, 0.65, 0.95].map((a) => (
            <div
              key={a}
              className="h-2.5 w-2.5 rounded-sm"
              style={{ background: `rgba(167,139,250,${a})` }}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    )}
    </div>
  );
}


export function StreakXPRow({
  streak,
  longest,
  xp,
  level,
}: {
  streak: number;
  longest: number;
  xp: number;
  level: number;
}) {
  const xpForLevel = level * level * 50;
  const xpPrev = (level - 1) * (level - 1) * 50;
  const pct = xpForLevel > xpPrev ? Math.round(((xp - xpPrev) / (xpForLevel - xpPrev)) * 100) : 0;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Tile
        icon={<TrendingUp className="h-4 w-4" />}
        label="Current streak"
        value={`${streak}d`}
        tint="#FF7A45"
      />
      <Tile
        icon={<Trophy className="h-4 w-4" />}
        label="Longest streak"
        value={`${longest}d`}
        tint="#FFD93D"
      />
      <Tile
        icon={<BarChart3 className="h-4 w-4" />}
        label="Total XP"
        value={xp.toLocaleString()}
        tint="#C6FF3D"
      />
      <div
        className="rounded-2xl border p-3 md:p-4"
        style={{ borderColor: "rgba(0,224,255,0.18)", background: "rgba(0,224,255,0.05)" }}
      >
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          <Activity className="h-3.5 w-3.5" style={{ color: "#00E0FF" }} /> Level
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <div className="font-mono text-xl font-black" style={{ color: "#00E0FF" }}>
            L{String(level).padStart(2, "0")}
          </div>
          <div className="text-[10px] text-muted-foreground font-mono">
            {Math.max(0, xpForLevel - xp)} XP to L{level + 1}
          </div>
        </div>
        <div
          className="mt-2 h-1.5 rounded-full overflow-hidden"
          style={{ background: "rgba(255,255,255,0.06)" }}
        >
          <div
            className="h-full transition-all"
            style={{
              width: `${Math.min(100, Math.max(0, pct))}%`,
              background: "#00E0FF",
            }}
          />
        </div>
      </div>
    </div>
  );
}

function Tile({
  icon,
  label,
  value,
  tint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tint: string;
}) {
  return (
    <div
      className="rounded-2xl border p-3 md:p-4"
      style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.025)" }}
    >
      <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        <span style={{ color: tint }}>{icon}</span> {label}
      </div>
      <div className="mt-1 font-mono text-xl font-black" style={{ color: tint }}>
        {value}
      </div>
    </div>
  );
}
