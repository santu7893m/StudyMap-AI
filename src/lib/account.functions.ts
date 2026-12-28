import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dbError } from "@/lib/db-errors";

// Permanently deletes the authenticated user's account and all associated data.
// Requires an authenticated session; the caller can only ever delete their own row.
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Best-effort cleanup of user-owned rows. Most tables have RLS with
    // user_id = auth.uid() and/or ON DELETE CASCADE from auth.users, but we
    // wipe explicitly so nothing lingers even if a table lacks a cascade.
    const tables = [
      "atlas_memories",
      "chat_messages",
      "daily_tasks",
      "exam_targets",
      "generation_jobs",
      "learning_events",
      "quiz_attempts",
      "roadmap_documents",
      "roadmap_resources",
      "resource_clicks",
      "review_items",
      "study_sessions",
      "xp_events",
      "user_stats",
      "roadmaps",
      "profiles",
    ] as const;

    try {
      const bucket = supabaseAdmin.storage.from("roadmap-pdfs");
      const { data: roadmapFolders, error: listError } = await bucket.list(userId, {
        limit: 1000,
      });
      if (listError) {
        console.warn("[deleteMyAccount] PDF folder listing failed:", listError.message);
      } else {
        const paths: string[] = [];
        for (const folder of roadmapFolders ?? []) {
          if (!folder.name) continue;
          const prefix = `${userId}/${folder.name}`;
          const { data: files, error: filesError } = await bucket.list(prefix, {
            limit: 1000,
          });
          if (filesError) {
            console.warn(`[deleteMyAccount] PDF listing failed for ${folder.name}:`, filesError.message);
            continue;
          }
          for (const file of files ?? []) {
            if (file.name) paths.push(`${prefix}/${file.name}`);
          }
        }
        if (paths.length) {
          const { error: removeError } = await bucket.remove(paths);
          if (removeError) {
            console.warn("[deleteMyAccount] PDF cleanup failed:", removeError.message);
          }
        }
      }
    } catch (error) {
      console.warn("[deleteMyAccount] PDF cleanup failed:", error);
    }

    for (const table of tables) {
      const column = table === "profiles" ? "id" : "user_id";
      const { error } = await (supabaseAdmin.from(table) as any)
        .delete()
        .eq(column, userId);
      if (error) {
        // Log and continue — we still want to remove the auth user.
        console.warn(`[deleteMyAccount] cleanup failed for ${table}:`, error.message);
      }
    }

    const { error: authErr } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (authErr) throw dbError(authErr, "deleteMyAccount:auth");

    return { ok: true };
  });
