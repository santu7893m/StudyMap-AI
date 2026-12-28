import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { dbError } from "@/lib/db-errors";

export async function applyAtlasPlanProposalToRoadmap(args: {
  supabase: SupabaseClient<Database>;
  userId: string;
  roadmapId: string;
  basePlan: Record<string, unknown>;
  proposedPlan: Json;
}): Promise<{ ok: true }> {
  const { data, error } = await args.supabase
    .from("roadmaps")
    .update({ plan: args.proposedPlan })
    .eq("id", args.roadmapId)
    .eq("user_id", args.userId)
    .filter("plan", "eq", JSON.stringify(args.basePlan))
    .select("id")
    .maybeSingle();

  if (error) throw dbError(error, "applyAtlasPlanProposal");
  if (!data) {
    throw new Error("This roadmap changed after Atlas prepared the proposal. Ask Atlas for a fresh proposal.");
  }

  return { ok: true };
}
