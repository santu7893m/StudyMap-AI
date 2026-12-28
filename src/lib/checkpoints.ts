import { items, owner } from "./studio-store";
type Draft = {
  input: Record<string, unknown>;
  result: Record<string, any>;
  trackDate?: string;
};
export async function checkpoint(id: string, payload: Draft) {
  const user_id = await owner();
  const { error } = await items().upsert({
    id,
    user_id,
    kind: "draft",
    topic: String(payload.result.title || "Draft").slice(0, 300),
    payload,
  });
  if (error) throw Error("Could not save the generation checkpoint.");
}
export async function clearCheckpoint(id: string) {
  const { error } = await items()
    .delete()
    .eq("kind", "draft")
    .eq("id", id)
    .eq("user_id", await owner());
  if (error) throw Error("Draft cleanup failed.");
}
export async function listCheckpoints(user: string) {
  const { data, error } = await items()
    .select("id,topic,updated_at,payload")
    .eq("user_id", user)
    .eq("kind", "draft")
    .order("updated_at", { ascending: false });
  if (error) throw Error("Saved drafts are unavailable.");
  return data as {
    id: string;
    topic: string;
    updated_at: string;
    payload: Draft;
  }[];
}
