import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const LogInput = z.object({
  url: z.string().url().max(2000),
  host: z.string().min(1).max(255),
  kind: z.enum(["video", "doc", "textbook"]),
  tone: z.string().max(32).optional().nullable(),
  label: z.string().max(120).optional().nullable(),
  roadmapId: z.string().uuid().optional().nullable(),
  topicId: z.string().max(120).optional().nullable(),
  topicTitle: z.string().max(300).optional().nullable(),
});

/**
 * Log a resource-badge click. Fire-and-forget from the UI.
 * The insert respects RLS (user_id = auth.uid()).
 */
export const logResourceClick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => LogInput.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("resource_clicks").insert({
      user_id: context.userId,
      url: data.url,
      host: data.host.toLowerCase(),
      kind: data.kind,
      tone: data.tone ?? null,
      label: data.label ?? null,
      roadmap_id: data.roadmapId ?? null,
      topic_id: data.topicId ?? null,
      topic_title: data.topicTitle ?? null,
    });
    if (error) {
      // Don't throw to the client — clicks are best-effort telemetry.
      console.warn("[logResourceClick] insert failed:", error.message);
      return { ok: false };
    }
    return { ok: true };
  });
