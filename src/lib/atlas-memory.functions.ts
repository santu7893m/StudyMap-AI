import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dbError } from "@/lib/db-errors";
import { z } from "zod";

export const listAtlasMemories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("atlas_memories")
      .select("id, kind, content, importance, roadmap_id, created_at")
      .eq("user_id", context.userId)
      .order("importance", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw dbError(error, "listAtlasMemories");
    return { memories: data ?? [] };
  });

export const deleteAtlasMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) =>
    z.object({ id: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("atlas_memories")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw dbError(error, "deleteAtlasMemory");
    return { ok: true };
  });

export const clearAllAtlasMemories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("atlas_memories")
      .delete()
      .eq("user_id", context.userId);
    if (error) throw dbError(error, "clearAllAtlasMemories");
    return { ok: true };
  });

export const addAtlasMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) =>
    z
      .object({
        kind: z.enum(["preference", "goal", "struggle", "strength", "fact", "schedule", "style"]),
        content: z.string().min(1).max(500),
        importance: z.number().int().min(1).max(5).optional().default(3),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("atlas_memories")
      .insert({
        user_id: context.userId,
        kind: data.kind,
        content: data.content.trim(),
        importance: data.importance,
        source: "user",
      })
      .select("id, kind, content, importance, created_at")
      .single();
    if (error) throw dbError(error, "addAtlasMemory");
    return { memory: row };
  });
