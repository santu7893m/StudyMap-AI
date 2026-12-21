import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "framer-motion";
import {
  Rocket,
  Flame,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Calendar,
  Target,
  Clock,
  RefreshCw,
} from "lucide-react";
import { toggleTask } from "@/lib/study.functions";
import { invalidateStudyData } from "@/lib/study-queries";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

type MissionData = {
  primaryExam: {
    id: string;
    name: string;
    exam_date: string;
    days_left: number;
    hours_left: number;
    roadmap_id: string | null;
  } | null;
  primaryRoadmap: {
    id: string;
    title: string;
    mode: string;
    completionPct: number;
    done: number;
    total: number;
  } | null;
  onTrack: {
    status: "ahead" | "on_track" | "behind" | "rescue" | "unknown";
    delta: number;
    elapsedPct: number;
  };
  todayTasks: Array<{
    id: string;
    title: string;
    status: string;
    estimated_minutes: number;
    roadmap_id: string | null;
  }>;
};

const STATUS_META: Record<
  MissionData["onTrack"]["status"],
  {
    label: string;
    tint: string;
    icon: React.ComponentType<{ className?: string }>;
    blurb: (d: number) => string;
  }
> = {
  ahead: {
    label: "AHEAD OF PLAN",
    tint: "#00C9A7",
    icon: TrendingUp,
    blurb: (d) => `You're ${d}% ahead of schedule. Keep the pressure on.`,
  },
  on_track: {
    label: "ON TRACK",
    tint: "#60A5FA",
    icon: CheckCircle2,
    blurb: () => `You're pacing perfectly. One good day at a time.`,
  },
  behind: {
    label: "SLIGHTLY BEHIND",
    tint: "#FFD93D",
    icon: TrendingDown,
    blurb: (d) => `You're ${Math.abs(d)}% behind. A focused week fixes this.`,
  },
  rescue: {
    label: "RESCUE MODE",
    tint: "#FF6B6B",
    icon: AlertTriangle,
    blurb: (d) => `You're ${Math.abs(d)}% behind. Time to triage — lean on Atlas.`,
  },
  unknown: {
    label: "SET AN EXAM DATE",
    tint: "#A78BFA",
    icon: Target,
    blurb: () => `Link an exam to your roadmap to unlock pace tracking.`,
  },
};

function formatCountdown(daysLeft: number, hoursLeft: number) {
  if (daysLeft < 0) return { big: "—", small: "exam passed" };
  if (daysLeft === 0) {
    const h = hoursLeft % 24;
    return { big: `${h}`, small: h === 1 ? "hour left today" : "hours left today" };
  }
  if (daysLeft <= 2) {
    const totalH = hoursLeft;
    return { big: `${totalH}`, small: totalH === 1 ? "hour to go" : "hours to go" };
  }
  return { big: `${daysLeft}`, small: daysLeft === 1 ? "day to go" : "days to go" };
}

export function MissionControl({
  data,
  streak,
  xp,
  level,
}: {
  data: MissionData;
  streak: number;
  xp: number;
  level: number;
}) {
  const qc = useQueryClient();
  const toggleFn = useServerFn(toggleTask);
  const toggleMut = useMutation({
    mutationFn: (v: { id: string; done: boolean }) => toggleFn({ data: v }),
    onSuccess: () => {
      invalidateStudyData(qc);
      toast.success("Nice — one closer to the exam");
    },
  });

  const exam = data.primaryExam;
  const roadmap = data.primaryRoadmap;
  const status = data.onTrack.status;
  const meta = STATUS_META[status];
  const StatusIcon = meta.icon;

  // No exam AND no roadmap → onboarding CTA
  if (!exam && !roadmap) {
    return (
      <div
        className="relative overflow-hidden rounded-3xl border p-8 md:p-10"
        style={{
          borderColor: "rgba(139,92,246,0.22)",
          background:
            "linear-gradient(135deg, rgba(0,153,255,0.12), rgba(139,92,246,0.12), rgba(0,201,167,0.08)), #0B0F1C",
        }}
      >
        <div className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: "#A78BFA" }}>
          Mission Control
        </div>
        <h2 className="mt-2 font-display text-3xl md:text-4xl font-extrabold">
          Point yourself at an exam. We handle the rest.
        </h2>
        <p className="mt-2 text-sm md:text-base text-muted-foreground max-w-xl">
          Create your first plan and we start tracking every hour, every topic, every day until exam
          day.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/exam"
            className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white"
            style={{
              background: "linear-gradient(135deg,#0099FF,#8B5CF6)",
              boxShadow: "0 10px 30px -10px rgba(0,153,255,0.55)",
            }}
          >
            <Rocket className="h-4 w-4" /> Start exam plan
          </Link>
          <Link
            to="/skill"
            className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold"
            style={{ borderColor: "rgba(0,201,167,0.35)", color: "#5EEAD4" }}
          >
            Learn a skill <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  const countdown = exam ? formatCountdown(exam.days_left, exam.hours_left) : null;
  const urgent = exam && exam.days_left <= 3;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="relative overflow-hidden rounded-3xl border p-6 md:p-8"
      style={{
        borderColor: urgent ? "rgba(255,107,107,0.35)" : "rgba(139,92,246,0.22)",
        background: urgent
          ? "linear-gradient(135deg, rgba(255,107,107,0.14), rgba(255,217,61,0.08)), #0B0F1C"
          : "linear-gradient(135deg, rgba(0,153,255,0.12), rgba(139,92,246,0.12), rgba(0,201,167,0.08)), #0B0F1C",
      }}
    >
      <div
        className="pointer-events-none absolute -top-32 -right-24 h-80 w-80 rounded-full blur-3xl opacity-40"
        style={{
          background: urgent
            ? "radial-gradient(circle,#FF6B6B,transparent 70%)"
            : "radial-gradient(circle,#8B5CF6,transparent 70%)",
        }}
      />

      <div className="relative grid gap-6 md:gap-8 lg:grid-cols-12">
        {/* LEFT — Countdown + status */}
        <div className="order-1 lg:col-span-7">
          <div
            className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.28em]"
            style={{ color: meta.tint }}
          >
            <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {meta.label}
          </div>

          {exam ? (
            <>
              <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <div
                  className="font-display text-[56px] sm:text-[80px] md:text-[110px] font-black leading-none tabular-nums"
                  style={{
                    background: urgent
                      ? "linear-gradient(135deg,#FF6B6B,#FFD93D)"
                      : "linear-gradient(135deg,#60A5FA,#A78BFA 50%,#00C9A7)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                  }}
                >
                  {countdown!.big}
                </div>
                <div className="min-w-0 pb-1 md:pb-5">
                  <div className="text-base md:text-xl font-bold text-muted-foreground">
                    {countdown!.small}
                  </div>
                  <div className="text-xs text-muted-foreground/70 mt-0.5 truncate">
                    until {exam.name}
                  </div>
                </div>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" />
                {new Date(exam.exam_date).toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </div>
            </>
          ) : (
            <>
              <div className="mt-3 font-display text-4xl md:text-5xl font-extrabold">
                {roadmap!.title}
              </div>
              <div className="mt-2 text-sm text-muted-foreground">
                No exam date yet. Add one from "Upcoming exams" to unlock the countdown.
              </div>
            </>
          )}

          <p className="mt-4 text-sm md:text-base" style={{ color: meta.tint }}>
            {meta.blurb(data.onTrack.delta)}
          </p>

          {/* Pace bar */}
          {exam && roadmap && (
            <div
              className="mt-4 rounded-2xl border p-4"
              style={{
                borderColor: "rgba(255,255,255,0.06)",
                background: "rgba(255,255,255,0.02)",
              }}
            >
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  Progress:{" "}
                  <span className="font-bold text-foreground">{roadmap.completionPct}%</span>
                </span>
                <span>
                  Time elapsed:{" "}
                  <span className="font-bold text-foreground">{data.onTrack.elapsedPct}%</span>
                </span>
              </div>
              <div
                className="relative mt-2 h-2.5 rounded-full overflow-hidden"
                style={{ background: "rgba(255,255,255,0.06)" }}
              >
                {/* time elapsed marker */}
                <div
                  className="absolute inset-y-0 left-0 opacity-25"
                  style={{ width: `${data.onTrack.elapsedPct}%`, background: "#FFFFFF" }}
                />
                {/* progress fill */}
                <div
                  className="absolute inset-y-0 left-0 transition-all"
                  style={{
                    width: `${roadmap.completionPct}%`,
                    background: `linear-gradient(90deg, ${meta.tint}, #A78BFA)`,
                  }}
                />
              </div>
              <div className="mt-2 text-[11px] text-muted-foreground">
                {roadmap.done}/{roadmap.total} topics ·{" "}
                <Link
                  to="/roadmap/$id"
                  params={{ id: roadmap.id }}
                  className="underline hover:text-foreground"
                >
                  open roadmap
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT — Today + streak/xp. On mobile: tasks come first (above stats). */}
        <div className="order-2 lg:col-span-5 flex flex-col gap-4">
          <div className="order-2 lg:order-1 grid grid-cols-3 gap-2">
            <StatChip
              icon={<Flame className="h-3.5 w-3.5" aria-hidden="true" />}
              tint="#FFD93D"
              value={streak}
              label="day streak"
            />
            <StatChip
              icon={<Rocket className="h-3.5 w-3.5" aria-hidden="true" />}
              tint="#A78BFA"
              value={xp}
              label={`Level ${level}`}
            />
            <StatChip
              icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}
              tint="#5EEAD4"
              value={roadmap?.completionPct ?? 0}
              label="% complete"
              suffix="%"
            />
          </div>

          <div
            className="order-1 lg:order-2 rounded-2xl border p-4"
            style={{ borderColor: "rgba(139,92,246,0.18)", background: "rgba(139,92,246,0.04)" }}
          >
            <div className="flex items-center justify-between">
              <div
                className="text-[11px] font-bold uppercase tracking-[0.22em]"
                style={{ color: "#A78BFA" }}
              >
                Today's mission
              </div>
              <div className="text-[11px] text-muted-foreground">
                {data.todayTasks.length} focused
              </div>
            </div>

            {data.todayTasks.length === 0 ? (
              <div
                className="mt-3 rounded-xl border border-dashed p-4 text-center"
                style={{ borderColor: "rgba(139,92,246,0.2)" }}
              >
                <p className="text-xs text-muted-foreground">
                  No tasks yet — add today's targets from your roadmap.
                </p>
              </div>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {data.todayTasks.map((t) => {
                  const done = t.status === "done";
                  const labelId = `task-${t.id}-label`;
                  return (
                    <li key={t.id}>
                      <label
                        htmlFor={`task-${t.id}`}
                        className="group flex w-full min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition hover:bg-white/[0.03] focus-within:ring-2 focus-within:ring-[#A78BFA]/60 focus-within:ring-offset-0"
                        style={{
                          borderColor: done ? "rgba(0,201,167,0.3)" : "rgba(255,255,255,0.08)",
                        }}
                      >
                        <Checkbox
                          id={`task-${t.id}`}
                          checked={done}
                          onCheckedChange={(v) => toggleMut.mutate({ id: t.id, done: !!v })}
                          aria-labelledby={labelId}
                          className="shrink-0 h-5 w-5"
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            id={labelId}
                            className={`truncate text-sm ${done ? "text-muted-foreground line-through" : "text-foreground"}`}
                          >
                            {t.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            ~{t.estimated_minutes || 30} min
                          </div>
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </motion.section>
  );
}

function StatChip({
  icon,
  tint,
  value,
  label,
  suffix,
}: {
  icon: React.ReactNode;
  tint: string;
  value: number;
  label: string;
  suffix?: string;
}) {
  return (
    <div
      className="rounded-xl border p-2.5"
      style={{ borderColor: "rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.02)" }}
    >
      <div className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-muted-foreground">
        <span style={{ color: tint }}>{icon}</span> {label}
      </div>
      <div
        className="mt-0.5 font-display text-2xl font-extrabold tabular-nums"
        style={{ color: tint }}
      >
        {value}
        {suffix ?? ""}
      </div>
    </div>
  );
}

export function MissionControlSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading mission control"
      className="relative overflow-hidden rounded-3xl border p-6 md:p-8"
      style={{ borderColor: "rgba(139,92,246,0.18)", background: "#0B0F1C" }}
    >
      <div className="grid gap-6 md:gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-20 md:h-28 w-3/4" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
        <div className="lg:col-span-5 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      </div>
      <span className="sr-only">Loading mission control…</span>
    </div>
  );
}

export function MissionControlError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="relative overflow-hidden rounded-3xl border p-6 md:p-8"
      style={{
        borderColor: "rgba(255,107,107,0.35)",
        background: "linear-gradient(135deg,rgba(255,107,107,0.08),transparent), #0B0F1C",
      }}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="h-5 w-5 shrink-0 mt-0.5"
          style={{ color: "#FF6B6B" }}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">We couldn't load Mission Control</div>
          <p className="mt-1 text-sm text-muted-foreground">
            Something went wrong pulling your countdown and today's tasks. Give it another try.
          </p>
          <Button onClick={onRetry} variant="outline" size="sm" className="mt-4 min-h-11">
            <RefreshCw className="h-4 w-4 mr-2" aria-hidden="true" /> Retry
          </Button>
        </div>
      </div>
    </div>
  );
}
