import { supabase } from "@/integrations/supabase/client";
import type { Entry } from "./studio";
export const items = () => (supabase as any).from("study_items");
export async function owner() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw Error("Sign in to save your work.");
  return data.session.user.id;
}
export async function saveItems(rows: Entry[]) {
  const user_id = await owner();
  const { error } = await items().upsert(rows.map((r) => ({ ...r, user_id })));
  if (error)
    throw Error(
      "Unable to save. Check your connection and study library setup.",
    );
}
export async function fetchItems(user: string) {
  const { data, error } = await items()
    .select("*")
    .eq("user_id", user)
    .in("kind", ["note", "annotation", "card", "exam", "project"])
    .order("updated_at", { ascending: false });
  if (error)
    throw Error(
      "Library unavailable. Check your connection or database setup.",
    );
  return data as Entry[];
}
export async function proposal(id: string, value?: unknown) {
  const user = await owner();
  const filter = (q: any) =>
    q.eq("user_id", user).eq("kind", "proposal").eq("roadmap_id", id);
  const result =
    value === undefined
      ? await filter(items().select("payload")).maybeSingle()
      : value === null
        ? await filter(items().delete())
        : await items().upsert({
            id,
            user_id: user,
            kind: "proposal",
            roadmap_id: id,
            topic: "Atlas",
            payload: value,
          });
  if (result.error) throw Error("Proposal sync unavailable.");
  return result.data?.payload ?? null;
}
