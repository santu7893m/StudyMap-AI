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
      "chat_messages",
      "daily_tasks",
      "exam_targets",
      "learning_events",
      "resource_clicks",
      "review_items",
      "study_sessions",
      "xp_events",
      "user_stats",
      "roadmaps",
      "profiles",
    ] as const;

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
