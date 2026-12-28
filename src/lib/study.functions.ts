import {getRequest} from "@tanstack/react-start/server"
import {localDays} from "./local-days"
const userDay=()=>localDays(getRequest().headers.get("x-study-timezone"))
import {retention} from "./month-two";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dbError } from "@/lib/db-errors";
import { summarizeStudySessions } from "@/lib/study-analytics";

/* ------------ TASKS ------------ */

export const listTodayTasks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const today = userDay()(new Date());
    const { data, error } = await context.supabase
      .from("daily_tasks")
      .select("*")
      .lte("due_date", today)
      .order("status", { ascending: true })
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw dbError(error, "listTodayTasks");
    return data ?? [];
  });

export const addTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (d: {
      title: string;
      estimated_minutes?: number;
      due_date?: string;
      roadmap_id?: string | null;
    }) =>
      z
        .object({
          title: z.string().min(1).max(200),
          estimated_minutes: z.number().int().min(0).max(600).optional(),
          due_date: z.string().optional(),
          roadmap_id: z.string().uuid().nullable().optional(),
        })
        .parse(d),
  )
  .handler(async ({ data, context }) => {
    const today = userDay()(new Date());
    const { data: row, error } = await context.supabase
      .from("daily_tasks")
      .insert({
        user_id: context.userId,
        title: data.title,
        estimated_minutes: data.estimated_minutes ?? 30,
        due_date: data.due_date ?? today,
        roadmap_id: data.roadmap_id ?? null,
      })
      .select("*")
      .single();
    if (error) throw dbError(error, "addTask");
    return row;
  });

export const toggleTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: { id: string; done: boolean }) =>
    z.object({ id: z.string().uuid(), done: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("daily_tasks")
      .update({
        status: data.done ? "done" : "pending",
        completed_at: data.done ? new Date().toISOString() : null,
      })
      .eq("id", data.id);
    if (error) throw dbError(error, "toggleTask");

    if (data.done) {
      const {error:creditError}=await (context.supabase as any).rpc("claim_study_credit",{record_id:data.id,is_task:true}); if(creditError)console.warn("Task saved but XP unavailable");
    }
    return { ok: true };
  });

export const deleteTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("daily_tasks").delete().eq("id", data.id);
    if (error) throw dbError(error, "deleteTask");
    return { ok: true };
  });

/* ------------ STUDY SESSIONS ------------ */

export const logStudySession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (d: {
      duration_seconds: number;
      kind?: "focus" | "review" | "quiz";
      source?: "pomodoro" | "manual" | "auto";
      roadmap_id?: string | null;
      topic_id?: string | null;
    }) =>
      z
        .object({
          duration_seconds: z
            .number()
            .int()
            .min(1)
            .max(60 * 60 * 8),
          kind: z.enum(["focus", "review", "quiz"]).optional(),
          source: z.enum(["pomodoro", "manual", "auto"]).optional(),
          roadmap_id: z.string().uuid().nullable().optional(),
          topic_id: z.string().nullable().optional(),
        })
        .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data:session,error } = await context.supabase.from("study_sessions").insert({
      user_id: context.userId,
      duration_seconds: data.duration_seconds,
      kind: data.kind ?? "focus",
      source: data.source ?? "manual",
      roadmap_id: data.roadmap_id ?? null,
      topic_id: data.topic_id ?? null,
    }).select("id").single();
    if (error) throw dbError(error, "logStudySession");
    // 1 XP per minute studied
    const {data:xp,error:xpError}=await (context.supabase as any).rpc("claim_study_credit",{record_id:session.id,is_task:false})
    if(xpError)console.warn("Study time saved but XP could not be confirmed")
    return {ok:true,xp:xp??0};
  });

/**
 * Accurate resource-time logging. Called by the in-app YouTube player and
 * document reader — every heartbeat / on-close flush lands here. Rows go into
 * study_sessions with source="auto" so the existing dashboard graphs
 * ("This week", "Last 30 days", consistency, week7Minutes) update on their
 * own without an extra table.
 */
export const logResourceTime = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (d: {
      duration_seconds: number;
      resource_kind: "video" | "doc";
      resource_url: string;
      resource_title?: string;
      roadmap_id?: string | null;
      topic_id?: string | null;
    }) =>
      z
        .object({
          duration_seconds: z
            .number()
            .int()
            .min(5)
            .max(60 * 90),
          resource_kind: z.enum(["video", "doc"]),
          resource_url: z.string().url().max(2048),
          resource_title: z.string().max(300).optional(),
          roadmap_id: z.string().uuid().nullable().optional(),
          topic_id: z.string().nullable().optional(),
        })
        .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data:session,error } = await context.supabase.from("study_sessions").insert({
      user_id: context.userId,
      duration_seconds: data.duration_seconds,
      kind: "focus",
      source: "auto",
      roadmap_id: data.roadmap_id ?? null,
      topic_id: data.topic_id ?? null,
    }).select("id").single();
    if (error) throw dbError(error, "logResourceTime");
    const {data:xp,error:xpError}=await (context.supabase as any).rpc("claim_study_credit",{record_id:session.id,is_task:false})
    if(xpError)console.warn("Study time saved but XP could not be confirmed")
    return {ok:true,xp:xp??0};
  });

/* ------------ EXAM TARGETS ------------ */

export const listExamTargets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("exam_targets")
      .select("*")
      .gte("exam_date", userDay()(new Date()))
      .order("exam_date", { ascending: true });
    if (error) throw dbError(error, "listExamTargets");
    return data ?? [];
  });

export const upsertExamTarget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (d: {
      id?: string;
      name: string;
      exam_date: string;
      roadmap_id?: string | null;
      target_score?: number | null;
      notes?: string | null;
    }) =>
      z
        .object({
          id: z.string().uuid().optional(),
          name: z.string().min(1).max(120),
          exam_date: z.string(),
          roadmap_id: z.string().uuid().nullable().optional(),
          target_score: z.number().int().min(0).max(1000).nullable().optional(),
          notes: z.string().max(500).nullable().optional(),
        })
        .parse(d),
  )
  .handler(async ({ data, context }) => {
    if (data.id) {
      const { error } = await context.supabase
        .from("exam_targets")
        .update({
          name: data.name,
          exam_date: data.exam_date,
          roadmap_id: data.roadmap_id ?? null,
          target_score: data.target_score ?? null,
          notes: data.notes ?? null,
        })
        .eq("id", data.id);
      if (error) throw dbError(error, "upsertExamTarget:update");
    } else {
      const { error } = await context.supabase.from("exam_targets").insert({
        user_id: context.userId,
        name: data.name,
        exam_date: data.exam_date,
        roadmap_id: data.roadmap_id ?? null,
        target_score: data.target_score ?? null,
        notes: data.notes ?? null,
      });
      if (error) throw dbError(error, "upsertExamTarget:insert");
    }
    return { ok: true };
  });

export const deleteExamTarget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("exam_targets").delete().eq("id", data.id);
    if (error) throw dbError(error, "deleteExamTarget");
    return { ok: true };
  });

/* ------------ DASHBOARD OVERVIEW ------------ */

export const getDashboardOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const now = new Date();
    const day=userDay(),today=day(now)
    const start90 = new Date(now);
    start90.setDate(start90.getDate() - 91);
    start90.setUTCHours(0,0,0,0);
    const start90Iso = start90.toISOString();

    const [statsRes, sessionsRes, tasksRes, examsRes, plansRes] = await Promise.all([
      context.supabase.from("user_stats").select("*").maybeSingle(),
      context.supabase
        .from("study_sessions")
        .select("started_at,duration_seconds,roadmap_id").eq("user_id",context.userId)
        .gte("started_at", start90Iso),
      context.supabase
        .from("daily_tasks")
        .select("*")
        .lte("due_date", today)
        .order("status", { ascending: true })
        .order("position", { ascending: true }),
      context.supabase
        .from("exam_targets")
        .select("*")
        .gte("exam_date", today)
        .order("exam_date", { ascending: true })
        .limit(6),
      context.supabase.from("roadmaps").select("id,created_at").eq("user_id",context.userId).gte("created_at",start90Iso),
    ]);

    const sessions = sessionsRes.data ?? [];
    const analytics = summarizeStudySessions(
      sessions.map((session) => ({
        startedAt: session.started_at,
        durationSeconds: session.duration_seconds,
      })),
      now,
      day,
    );
    const {
      days90,
      days30,
      week,
      weekTotal,
      monthTotal,
      quarterTotal,
      activeDays30,
      activeDays90,
      consistency,
      bestDay,
      avgPerActiveDay,
    } = analytics;

    return {
      analyticsAvailable: !sessionsRes.error,
      activityAvailable: !sessionsRes.error && !plansRes.error,
      activity:sessionsRes.error||plansRes.error?null:retention(plansRes.data??[],sessions,now,day),
      stats: statsRes.data ?? {
        xp_total: 0,
        level: 1,
        current_streak: 0,
        longest_streak: 0,
        last_active_date: null,
      },
      tasks: tasksRes.data ?? [],
      exams: examsRes.data ?? [],
      week,
      days30,
      days90,
      weekTotal,
      monthTotal,
      quarterTotal,
      consistency,
      activeDays30,
      activeDays90,
      bestDay,
      avgPerActiveDay,
    };
  });


/* ------------ PUBLIC LANDING STATS (no auth) ------------ */

export const getLandingStats = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("landing_stats");
    if (error || !data) return { plans_generated: 0, students_helped: 0, hours_saved: 0 };
    return data as { plans_generated: number; students_helped: number; hours_saved: number };
  } catch {
    return { plans_generated: 0, students_helped: 0, hours_saved: 0 };
  }
});
