import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dbError } from "@/lib/db-errors";

/**
 * Learning Hub — persist per-session engagement + a paired study_sessions
 * row so all existing dashboard graphs (weekly, 30-day, consistency)
 * update automatically.
 *
 * Delta pattern: each heartbeat and the final flush send the full running
 * total for the session (video_unique_seconds, duration_seconds, pauses…).
 * Server upserts by session id and computes the delta against the previous
 * row before writing a study_sessions row for the newly-elapsed seconds.
 *
 * The client owns `session_id` (a UUID minted on Hub mount) so a page
 * refresh that reopens the same session doesn't create a duplicate row.
 */

const SeekEvent = z.object({
  from: z.number(),
  to: z.number(),
  at: z.number(),
});
const AwayEvent = z.object({
  leftAt: z.number(),
  returnedAt: z.number().nullable().optional(),
  ms: z.number().int().min(0),
});

export const logLearningEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (d: {
      session_id: string;
      resource_kind: "video" | "doc";
      resource_url: string;
      resource_title?: string;
      roadmap_id?: string | null;
      topic_id?: string | null;
      duration_seconds: number;
      video_unique_seconds?: number | null;
      video_total_seconds?: number | null;
      video_pct?: number | null;
      pause_count?: number;
      rewind_count?: number;
      seek_events?: Array<{ from: number; to: number; at: number }>;
      away_events?: Array<{ leftAt: number; returnedAt?: number | null; ms: number }>;
      doc_scroll_pct?: number | null;
      doc_estimated_seconds?: number | null;
      atlas_questions?: number;
      completed?: boolean;
      final?: boolean;
    }) =>
      z
        .object({
          session_id: z.string().uuid(),
          resource_kind: z.enum(["video", "doc"]),
          resource_url: z.string().url().max(2048),
          resource_title: z.string().max(300).optional(),
          roadmap_id: z.string().uuid().nullable().optional(),
          topic_id: z.string().max(80).nullable().optional(),
          duration_seconds: z
            .number()
            .int()
            .min(0)
            .max(60 * 60 * 8),
          video_unique_seconds: z.number().int().min(0).nullable().optional(),
          video_total_seconds: z.number().int().min(0).nullable().optional(),
          video_pct: z.number().min(0).max(100).nullable().optional(),
          pause_count: z.number().int().min(0).max(10_000).optional(),
          rewind_count: z.number().int().min(0).max(10_000).optional(),
          seek_events: z.array(SeekEvent).max(500).optional(),
          away_events: z.array(AwayEvent).max(500).optional(),
          doc_scroll_pct: z.number().min(0).max(100).nullable().optional(),
          doc_estimated_seconds: z.number().int().min(0).nullable().optional(),
          atlas_questions: z.number().int().min(0).max(1000).optional(),
          completed: z.boolean().optional(),
          final: z.boolean().optional(),
        })
        .parse(d),
  )
  .handler(async ({ data, context }) => {
    const sb = context.supabase;

    // Look up existing row to compute the delta for study_sessions.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: existing } = await (sb as any)
      .from("learning_events")
      .select("id,duration_seconds")
      .eq("id", data.session_id)
      .maybeSingle();

    const prevSeconds: number = existing?.duration_seconds ?? 0;
    const delta = Math.max(0, data.duration_seconds - prevSeconds);

    const row = {
      id: data.session_id,
      user_id: context.userId,
      roadmap_id: data.roadmap_id ?? null,
      topic_id: data.topic_id ?? null,
      resource_kind: data.resource_kind,
      resource_url: data.resource_url,
      resource_title: data.resource_title ?? null,
      duration_seconds: data.duration_seconds,
      video_unique_seconds: data.video_unique_seconds ?? null,
      video_total_seconds: data.video_total_seconds ?? null,
      video_pct: data.video_pct ?? null,
      pause_count: data.pause_count ?? 0,
      rewind_count: data.rewind_count ?? 0,
      seek_events: (data.seek_events ?? []) as unknown,
      away_events: (data.away_events ?? []) as unknown,
      doc_scroll_pct: data.doc_scroll_pct ?? null,
      doc_estimated_seconds: data.doc_estimated_seconds ?? null,
      atlas_questions: data.atlas_questions ?? 0,
      completed: !!data.completed,
      ended_at: data.final ? new Date().toISOString() : null,
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: upErr } = await (sb as any)
      .from("learning_events")
      .upsert(row, { onConflict: "id" });
    if (upErr) throw dbError(upErr, "logLearningEvent:upsert");

    // Only insert an aggregated study_sessions row for newly elapsed time.
    if (delta >= 5) {
      const { error: sErr } = await sb.from("study_sessions").insert({
        user_id: context.userId,
        duration_seconds: delta,
        kind: "focus",
        source: "auto",
        roadmap_id: data.roadmap_id ?? null,
        topic_id: data.topic_id ?? null,
      });
      if (sErr) throw dbError(sErr, "logLearningEvent:studySession");
      const xp = Math.max(1, Math.round(delta / 60));
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.rpc("award_xp", {
        _user_id: context.userId,
        _kind: "session",
        _amount: xp,
        _meta: {
          source: "learning_hub",
          resource_kind: data.resource_kind,
          resource_title: data.resource_title ?? "",
        } as never,
      });
    }

    return { ok: true, delta };
  });

/**
 * Per-topic engagement summary for the roadmap timeline row.
 * Reads the aggregated learning_events + study_sessions for a roadmap.
 */
export const getTopicEngagement = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((d: { roadmap_id: string }) =>
    z.object({ roadmap_id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: rows, error } = await (context.supabase as any)
      .from("learning_events")
      .select("topic_id,resource_kind,duration_seconds,video_pct,doc_scroll_pct,completed")
      .eq("roadmap_id", data.roadmap_id);
    if (error) throw dbError(error, "getTopicEngagement");

    const byTopic = new Map<
      string,
      {
        seconds: number;
        video_pct: number;
        doc_pct: number;
        video_done: boolean;
        doc_done: boolean;
      }
    >();
    for (const r of (rows ?? []) as Array<{
      topic_id: string | null;
      resource_kind: "video" | "doc";
      duration_seconds: number;
      video_pct: number | null;
      doc_scroll_pct: number | null;
      completed: boolean | null;
    }>) {
      if (!r.topic_id) continue;
      const acc = byTopic.get(r.topic_id) ?? {
        seconds: 0,
        video_pct: 0,
        doc_pct: 0,
        video_done: false,
        doc_done: false,
      };
      acc.seconds += r.duration_seconds ?? 0;
      if (r.resource_kind === "video") {
        acc.video_pct = Math.max(acc.video_pct, Number(r.video_pct ?? 0));
        if ((r.video_pct ?? 0) >= 80 || r.completed) acc.video_done = true;
      } else {
        acc.doc_pct = Math.max(acc.doc_pct, Number(r.doc_scroll_pct ?? 0));
        if ((r.doc_scroll_pct ?? 0) >= 80 || r.completed) acc.doc_done = true;
      }
      byTopic.set(r.topic_id, acc);
    }

    return Object.fromEntries(byTopic);
  });
