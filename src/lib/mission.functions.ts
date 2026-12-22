import {getRequest} from "@tanstack/react-start/server"
import {localDays,shift} from "./local-days"
const userDay=()=>localDays(getRequest().headers.get("x-study-timezone"))
import {readiness} from "./study-audit";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizePlan } from "@/lib/normalize-plan";
import { dbError } from "@/lib/db-errors";

/**
 * Mission Control + Predicted Score.
 *
 * One server function returns everything the dashboard hero needs:
 *   - the "primary" exam target (the nearest upcoming one, or a fabricated
 *     one from the most recently updated roadmap so new users see something)
 *   - a per-phase mastery breakdown (radar chart data)
 *   - a predicted-score number in 0..100
 *   - the 3 weakest / most overdue topics with routing info
 *   - a light "on-track" status derived from time elapsed vs progress
 *
 * The scoring model is intentionally simple and honest — we blend
 * completion, recency of study, and consistency. It's not a black box;
 * anyone reading this file can explain the number.
 */

type ProgressMap = Record<string, boolean>;

type Topic = { title?: string; difficulty?: string };
type Day = { day?: number; label?: string; topics?: Topic[] };
type Phase = { name?: string; days?: Day[] };
type Plan = { title?: string; phases?: Phase[] };

function keyOf(pi: number, di: number, ti: number) {
  return `${pi}-${di}-${ti}`;
}

function walkTopics(plan: Plan): Array<{
  pi: number;
  di: number;
  ti: number;
  phaseName: string;
  day: number;
  title: string;
  difficulty: string;
}> {
  const out: ReturnType<typeof walkTopics> = [];
  plan.phases?.forEach((p, pi) => {
    p.days?.forEach((d, di) => {
      d.topics?.forEach((t, ti) => {
        out.push({
          pi,
          di,
          ti,
          phaseName: p.name || `Phase ${pi + 1}`,
          day: typeof d.day === "number" ? d.day : di + 1,
          title: t.title || "Untitled topic",
          difficulty: (t.difficulty || "medium").toLowerCase(),
        });
      });
    });
  });
  return out;
}

function daysUntil(iso: string): number {
  const d = new Date(iso);
  d.setHours(0, 0, 0, 0);
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}

function hoursUntil(iso: string): number {
  const d = new Date(iso).getTime();
  const now = Date.now();
  return Math.max(0, Math.floor((d - now) / 3_600_000));
}

export const getMissionControl = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = context.supabase;
    const todayIso = userDay()(new Date());
    const cutoff30 = new Date();
    cutoff30.setDate(cutoff30.getDate() - 29);

    // Pull everything in parallel — this endpoint is called on every dashboard load.
    const [roadmapsRes, examsRes, sessionsRes] = await Promise.all([
      supabase
        .from("roadmaps")
        .select("id,title,mode,plan,progress,created_at,updated_at")
        .order("updated_at", { ascending: false }),
      supabase
        .from("exam_targets")
        .select("*")
        .gte("exam_date", todayIso)
        .order("exam_date", { ascending: true }),
      supabase
        .from("study_sessions")
        .select("started_at,duration_seconds,roadmap_id")
        .gte("started_at", cutoff30.toISOString()),
    ]);

    const roadmaps = roadmapsRes.data ?? [];
    const exams = examsRes.data ?? [];
    const sessions = sessionsRes.data ?? [];


    // Pick the "primary" exam. Priority:
    //   1. Nearest upcoming exam_target that is linked to a roadmap.
    //   2. Nearest upcoming exam_target even without a roadmap.
    //   3. A synthetic mission built from the most recently updated roadmap
    //      (no exam date — just show plan progress).
    const primaryExam = exams.find((e) => e.roadmap_id) ?? exams[0] ?? null;
    const primaryRoadmap = primaryExam?.roadmap_id
      ? (roadmaps.find((r) => r.id === primaryExam.roadmap_id) ??
        roadmaps[0] ??
        null)
      : (roadmaps[0] ?? null);

    // Aggregate: predicted score across ALL roadmaps, weighted by size.
    // Also build per-roadmap breakdowns so the UI can show the primary one.
    type RoadmapBreakdown = {
      id: string;
      title: string;
      mode: string;
      total: number;
      done: number;
      completionPct: number;
      phaseMastery: Array<{
        phase: string;
        mastery: number;
        done: number;
        total: number;
      }>;
      weakest: Array<{
        roadmap_id: string;
        roadmap_title: string;
        key: string;
        title: string;
        phase: string;
        day: number;
        difficulty: string;
      }>;
    };
    const breakdowns: RoadmapBreakdown[] = [];

    for (const r of roadmaps) {
      const plan = normalizePlan(r.plan) as Plan;
      const progress = (r.progress ?? {}) as ProgressMap;
      const topics = walkTopics(plan);
      if (topics.length === 0) continue;

      const phaseAgg = new Map<string, { total: number; done: number }>();
      let done = 0;
      const undone: RoadmapBreakdown["weakest"] = [];

      for (const t of topics) {
        const isDone = !!progress[keyOf(t.pi, t.di, t.ti)];
        const acc = phaseAgg.get(t.phaseName) ?? { total: 0, done: 0 };
        acc.total++;
        if (isDone) {
          acc.done++;
          done++;
        }
        phaseAgg.set(t.phaseName, acc);
        if (!isDone) {
          undone.push({
            roadmap_id: r.id,
            roadmap_title: r.title,
            key: keyOf(t.pi, t.di, t.ti),
            title: t.title,
            phase: t.phaseName,
            day: t.day,
            difficulty: t.difficulty,
          });
        }
      }

      breakdowns.push({
        id: r.id,
        title: r.title,
        mode: r.mode,
        total: topics.length,
        done,
        completionPct: Math.round((done / topics.length) * 100),
        phaseMastery: Array.from(phaseAgg, ([phase, v]) => ({
          phase,
          mastery: v.total ? Math.round((v.done / v.total) * 100) : 0,
          done: v.done,
          total: v.total,
        })),
        weakest: undone,
      });
    }

    // Predicted Score is EXAM-ONLY. Pick the primary exam roadmap:
    // prefer the one linked to the nearest exam target, else newest exam roadmap.
    const examRoadmaps = roadmaps.filter((r) => r.mode === "exam");
    const primaryExamRoadmap =
      (primaryExam?.roadmap_id
        ? examRoadmaps.find((r) => r.id === primaryExam.roadmap_id)
        : null) ??
      examRoadmaps[0] ??
      null;
    const primaryExamBd = primaryExamRoadmap
      ? (breakdowns.find((b) => b.id === primaryExamRoadmap.id) ?? null)
      : null;

    // Recency: minutes studied in last 7 days.
    const oneWeekAgo = Date.now() - 7 * 86_400_000;
    const week7Minutes = sessions
      .filter((s) => new Date(s.started_at).getTime() >= oneWeekAgo)
      .reduce((a, s) => a + Math.round((s.duration_seconds ?? 0) / 60), 0);

    // Consistency: active days in last 14
    const days14Active = new Set(
      sessions
        .filter(
          (s) =>
            new Date(s.started_at).getTime() >= Date.now() - 14 * 86_400_000,
        )
        .map((s) => (s.started_at as string).slice(0, 10)),
    ).size;

    const predictedScore=primaryExamBd?readiness(primaryExamBd.done,primaryExamBd.total,week7Minutes,days14Active):null
    // Exam-scoped stats used by the Predicted Score card.
    const totalTopics = primaryExamBd?.total ?? 0;
    const totalDone = primaryExamBd?.done ?? 0;
    const globalCompletionPct = primaryExamBd?.completionPct ?? 0;

    // On-track calculation for the primary roadmap.
    // Compare elapsed% of the exam window vs completion% of the plan.
    let onTrack: {
      status: "ahead" | "on_track" | "behind" | "rescue" | "unknown";
      delta: number;
      elapsedPct: number;
    } = { status: "unknown", delta: 0, elapsedPct: 0 };
    const primaryBd = primaryRoadmap
      ? breakdowns.find((b) => b.id === primaryRoadmap.id)
      : null;
    if (primaryExam && primaryRoadmap && primaryBd) {
      const created = new Date(primaryRoadmap.created_at).getTime();
      const target = new Date(primaryExam.exam_date).getTime();
      const now = Date.now();
      const window = Math.max(1, target - created);
      const elapsed = Math.max(0, Math.min(window, now - created));
      const elapsedPct = Math.round((elapsed / window) * 100);
      const delta = primaryBd.completionPct - elapsedPct;
      const status: typeof onTrack.status =
        delta >= 10
          ? "ahead"
          : delta >= -5
            ? "on_track"
            : delta >= -20
              ? "behind"
              : "rescue";
      onTrack = { status, delta, elapsedPct };
    }

    // Weakest 3 + radar — EXAM ROADMAP ONLY (the Predicted Score card is exam-scoped).
    const active = primaryBd?.weakest.length
      ? primaryBd
      : breakdowns.find((b) => b.weakest.length);
    const nextTopic = active?.weakest[0] ?? null;
    const weakest3 = [...(primaryExamBd?.weakest ?? [])]
      .sort((a, b) => a.day - b.day)
      .slice(0, 3);
    const radar = primaryExamBd?.phaseMastery ?? [];

    return {
      nextTopic,
      activeProgress: active
        ? { total: active.total, completionPct: active.completionPct }
        : null,
      // Primary mission
      primaryExam: primaryExam
        ? {
            id: primaryExam.id,
            name: primaryExam.name,
            exam_date: primaryExam.exam_date,
            days_left: Math.round((Date.parse(primaryExam.exam_date)-Date.parse(todayIso))/86400000),
            hours_left: hoursUntil(primaryExam.exam_date),
            roadmap_id: primaryExam.roadmap_id,
          }
        : null,
      primaryRoadmap: primaryRoadmap
        ? {
            id: primaryRoadmap.id,
            title: primaryRoadmap.title,
            mode: primaryRoadmap.mode,
            completionPct: primaryBd?.completionPct ?? 0,
            done: primaryBd?.done ?? 0,
            total: primaryBd?.total ?? 0,
          }
        : null,
      onTrack,

      // Prediction
      predictedScore,
      globalCompletionPct,
      totalTopics,
      totalDone,
      week7Minutes,
      days14Active,
      radar, // Array<{ phase, mastery, done, total }>
      weakest3, // Array<{ roadmap_id, roadmap_title, key, title, phase, day, difficulty }>
    };
  });

/**
 * Turn the weakest topics into concrete daily tasks spread across
 * the next N days (default 3). This is what powers the
 * "Fix my weakest 3 topics this week" button.
 */
export const scheduleWeakTopics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (d: {
      topics: Array<{
        roadmap_id: string;
        title: string;
        phase: string;
        day: number;
      }>;
      spread_days?: number;
    }) =>
      z
        .object({
          topics: z
            .array(
              z.object({
                roadmap_id: z.string().uuid(),
                title: z.string().min(1).max(300),
                phase: z.string().max(200).optional().default(""),
                day: z.number().int().optional().default(1),
              }),
            )
            .min(1)
            .max(10),
          spread_days: z.number().int().min(1).max(14).optional(),
        })
        .parse(d),
  )
  .handler(async ({ data, context }) => {
    const spread = data.spread_days ?? Math.min(3, data.topics.length);
    const rows = data.topics.map((t, i) => {
      const offset = i % spread;
      const due = new Date();
      due.setDate(due.getDate() + offset);
      return {
        user_id: context.userId,
        title: `Fix weak topic: ${t.title}`,
        estimated_minutes: 45,
        due_date: userDay()(due),
        roadmap_id: t.roadmap_id,
        priority: 2,
      };
    });
    const { error } = await context.supabase.from("daily_tasks").insert(rows);
    if (error) throw dbError(error, "scheduleWeakTopics");
    return { ok: true, scheduled: rows.length };
  });
