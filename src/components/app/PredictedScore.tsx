import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { Zap, ArrowRight, Target, TrendingUp, AlertTriangle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { scheduleWeakTopics } from "@/lib/mission.functions";
import { invalidateStudyData } from "@/lib/study-queries";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

type Weak = {
  roadmap_id: string;
  roadmap_title: string;
  key: string;
  title: string;
  phase: string;
  day: number;
  difficulty: string;
};
type RadarPoint = { phase: string; mastery: number; done: number; total: number };

export function PredictedScore({
  predictedScore,
  globalCompletionPct,
  totalTopics,
  totalDone,
  week7Minutes,
  radar,
  weakest3,
}: {
  predictedScore: number;
  globalCompletionPct: number;
  totalTopics: number;
  totalDone: number;
  week7Minutes: number;
  radar: RadarPoint[];
  weakest3: Weak[];
}) {
  const qc = useQueryClient();
  const scheduleFn = useServerFn(scheduleWeakTopics);
  const scheduleMut = useMutation({
    mutationFn: () =>
      scheduleFn({
        data: {
          topics: weakest3.map((w) => ({
            roadmap_id: w.roadmap_id,
            title: w.title,
            phase: w.phase,
            day: w.day,
          })),
        },
      }),
    onSuccess: () => {
      invalidateStudyData(qc);
      toast.success(`Scheduled ${weakest3.length} focused sessions this week`);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const grade = gradeFor(predictedScore);

  // Empty state — no topics yet
  if (totalTopics === 0) {
    return (
      <div
        className="rounded-3xl border p-6"
        style={{
          borderColor: "rgba(139,92,246,0.18)",
          background: "linear-gradient(180deg, rgba(139,92,246,0.05), transparent), #0B0F1C",
        }}
      >
        <div
          className="text-[10px] font-bold uppercase tracking-[0.22em]"
          style={{ color: "#A78BFA" }}
        >
          Estimated readiness
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Once you have a roadmap, we'll predict your exam-day score and highlight unfinished topics.
        </p>
      </div>
    );
  }

  // Pad radar so a single-phase roadmap still forms a triangle.
  const radarData = padRadar(radar);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative overflow-hidden rounded-3xl border p-6 md:p-7"
      style={{
        borderColor: "rgba(139,92,246,0.2)",
        background: "linear-gradient(160deg, rgba(0,153,255,0.06), rgba(139,92,246,0.06)), #0B0F1C",
      }}
    >
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full blur-3xl opacity-30"
        style={{ background: "radial-gradient(circle,#00C9A7,transparent 70%)" }}
      />

      <div className="relative grid gap-6 md:grid-cols-2">
        {/* LEFT — Big predicted score */}
        <div>
          <div
            className="text-[10px] font-bold uppercase tracking-[0.22em]"
            style={{ color: "#A78BFA" }}
          >
            <TrendingUp className="inline h-3 w-3 mr-1" /> Estimated readiness
          </div>
          <p className="mt-1 text-xs text-muted-foreground">If the exam were tomorrow</p>

          <div className="mt-3 flex items-baseline gap-3">
            <div
              className="font-display text-[96px] font-black leading-none tabular-nums"
              style={{
                background: grade.gradient,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              {predictedScore}
            </div>
            <div className="pb-4">
              <div className="text-sm text-muted-foreground">out of 100</div>
              <div
                className="mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                style={{ background: `${grade.color}22`, color: grade.color }}
              >
                {grade.label}
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <MetricPill value={`${globalCompletionPct}%`} label="Syllabus done" />
            <MetricPill value={`${Math.round(week7Minutes / 60)}h`} label="This week" />
            <MetricPill value={`${totalDone}/${totalTopics}`} label="Topics" />
          </div>

          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            Estimate based on exam topic completion and recent study time and activity across plans. This is not an exam mark.
          </p>
        </div>

        {/* RIGHT — Radar */}
        <div className="min-w-0">
          <div
            className="text-[10px] font-bold uppercase tracking-[0.22em] mb-2"
            style={{ color: "#5EEAD4" }}
          >
            <Target className="inline h-3 w-3 mr-1" /> Mastery radar
          </div>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="80%">
                <defs>
                  <linearGradient id="radar-fill" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#00C9A7" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0.6} />
                  </linearGradient>
                </defs>
                <PolarGrid stroke="rgba(255,255,255,0.09)" />
                <PolarAngleAxis dataKey="phase" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 100]}
                  tick={false}
                  axisLine={false}
                  stroke="rgba(255,255,255,0.08)"
                />
                <Radar
                  name="Mastery"
                  dataKey="mastery"
                  stroke="#5EEAD4"
                  fill="url(#radar-fill)"
                  strokeWidth={2}
                />
                <Tooltip
                  contentStyle={{
                    background: "#0B0F1C",
                    border: "1px solid rgba(139,92,246,0.3)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [`${v}% mastery`, ""]}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Weakest 3 */}
      {weakest3.length > 0 && (
        <div
          className="relative mt-6 rounded-2xl border p-4"
          style={{ borderColor: "rgba(255,107,107,0.25)", background: "rgba(255,107,107,0.04)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div
                className="text-[10px] font-bold uppercase tracking-[0.22em]"
                style={{ color: "#FF6B6B" }}
              >
                <Zap className="inline h-3 w-3 mr-1" /> Unfinished exam topics
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Listed in study order.
              </p>
            </div>
            <button
              onClick={() => scheduleMut.mutate()}
              disabled={scheduleMut.isPending}
              aria-label="Schedule the unfinished topics as focused sessions this week"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-[#06121A] transition hover:opacity-90 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD93D]"
              style={{ background: "linear-gradient(135deg,#FFD93D,#FF6B6B)" }}
            >
              {scheduleMut.isPending ? "Scheduling…" : "Schedule this week"}{" "}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <ul className="mt-3 space-y-1.5">
            {weakest3.map((w) => (
              <li key={w.key}>
                <Link
                  to="/roadmap/$id"
                  params={{ id: w.roadmap_id }}
                  className="group flex items-center gap-3 rounded-xl border px-3 py-2 transition hover:bg-white/[0.03]"
                  style={{ borderColor: "rgba(255,107,107,0.18)" }}
                >
                  <span
                    className="grid h-8 w-8 place-items-center rounded-lg text-[11px] font-bold"
                    style={{ background: "rgba(255,107,107,0.15)", color: "#FF6B6B" }}
                  >
                    D{w.day}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{w.title}</div>
                    <div className="text-[10px] text-muted-foreground truncate">
                      {w.phase} · {w.roadmap_title}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </motion.div>
  );
}

function MetricPill({ value, label }: { value: string; label: string }) {
  return (
    <div
      className="rounded-lg border px-2 py-1.5"
      style={{ borderColor: "rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.02)" }}
    >
      <div className="text-sm font-bold tabular-nums">{value}</div>
      <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}

function gradeFor(score: number): { label: string; color: string; gradient: string } {
  if (score >= 85)
    return {
      label: "On fire",
      color: "#00C9A7",
      gradient: "linear-gradient(135deg,#00C9A7,#5EEAD4)",
    };
  if (score >= 70)
    return {
      label: "Strong",
      color: "#60A5FA",
      gradient: "linear-gradient(135deg,#60A5FA,#A78BFA)",
    };
  if (score >= 55)
    return {
      label: "Solid",
      color: "#A78BFA",
      gradient: "linear-gradient(135deg,#A78BFA,#60A5FA)",
    };
  if (score >= 40)
    return {
      label: "Building",
      color: "#FFD93D",
      gradient: "linear-gradient(135deg,#FFD93D,#FF6B6B)",
    };
  return {
    label: "Warm up",
    color: "#FF6B6B",
    gradient: "linear-gradient(135deg,#FF6B6B,#FFD93D)",
  };
}

function padRadar(points: RadarPoint[]): RadarPoint[] {
  // Recharts needs ≥3 points to make a shape.
  if (points.length >= 3) return points;
  if (points.length === 0)
    return [
      { phase: "Fundamentals", mastery: 0, done: 0, total: 0 },
      { phase: "Practice", mastery: 0, done: 0, total: 0 },
      { phase: "Revision", mastery: 0, done: 0, total: 0 },
    ];
  if (points.length === 1)
    return [
      points[0],
      { phase: "—", mastery: 0, done: 0, total: 0 },
      { phase: "—", mastery: 0, done: 0, total: 0 },
    ];
  return [points[0], points[1], { phase: "—", mastery: 0, done: 0, total: 0 }];
}

export function PredictedScoreSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading predicted score"
      className="relative overflow-hidden rounded-3xl border p-6 md:p-7"
      style={{ borderColor: "rgba(139,92,246,0.18)", background: "#0B0F1C" }}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-20 w-40" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-12 rounded-lg" />
            <Skeleton className="h-12 rounded-lg" />
            <Skeleton className="h-12 rounded-lg" />
          </div>
          <Skeleton className="h-12 w-full" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-[220px] w-full rounded-xl" />
        </div>
      </div>
      <span className="sr-only">Loading predicted score…</span>
    </div>
  );
}

export function PredictedScoreError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="relative overflow-hidden rounded-3xl border p-6"
      style={{
        borderColor: "rgba(255,107,107,0.3)",
        background: "linear-gradient(135deg,rgba(255,107,107,0.06),transparent), #0B0F1C",
      }}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="h-5 w-5 shrink-0 mt-0.5"
          style={{ color: "#FF6B6B" }}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Couldn't compute your predicted score</div>
          <p className="mt-1 text-sm text-muted-foreground">
            Your progress is safe — this is a display issue. Retry to reload.
          </p>
          <Button onClick={onRetry} variant="outline" size="sm" className="mt-4 min-h-11">
            <RefreshCw className="h-4 w-4 mr-2" aria-hidden="true" /> Retry
          </Button>
        </div>
      </div>
    </div>
  );
}
