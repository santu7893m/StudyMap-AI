import { useState } from "react";
import { Link, useRouteContext } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { dayKey, schedule, type Rating } from "@/lib/review";

type Topic = { roadmap_id: string; topic_id: string; topic_title: string };
const dateLabel = (date: string) =>
  new Date(date + "T12:00:00").toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
function useUserId() {
  return useRouteContext({ from: "/_authenticated" }).user.id;
}
export function useReviews() {
  const id = useUserId();
  return useQuery({
    queryKey: ["reviews", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("review_items")
        .select("*")
        .eq("user_id", id)
        .order("due_date")
        .order("lapses", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}
export function useSaveReview() {
  const user_id = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ topic, rating }: { topic: Topic; rating: Rating }) => {
      const { data: old, error } = await supabase
        .from("review_items")
        .select("*")
        .eq("user_id", user_id)
        .eq("roadmap_id", topic.roadmap_id)
        .eq("topic_id", topic.topic_id)
        .maybeSingle();
      if (error) throw error;
      if (old && rating === "add") return old;
      const { data, error: err } = await supabase
        .from("review_items")
        .upsert(
          { ...topic, user_id, ...schedule(old ?? undefined, rating) },
          { onConflict: "user_id,roadmap_id,topic_id" },
        )
        .select()
        .single();
      if (err) throw err;
      return data;
    },
    onSuccess: (item) => {
      void qc.invalidateQueries({ queryKey: ["reviews", user_id] });
      toast.success(
        item.interval_days === 0
          ? "Needs practice · Review today on your dashboard"
          : "Next review · " + dateLabel(item.due_date),
      );
    },
    onError: () => toast.error("Review was not saved. Please try again."),
  });
}
export function AddReview({
  roadmapId,
  title,
  topicId,
}: {
  roadmapId: string;
  title: string;
  topicId: string;
}) {
  const { data } = useReviews();
  const save = useSaveReview();
  const row = data?.find(
    (r) => r.roadmap_id === roadmapId && r.topic_id === topicId,
  );
  return row ? (
    <span className="text-sm text-teal-300">
      {row.due_date <= dayKey()
        ? "Review due"
        : "Review " + dateLabel(row.due_date)}
    </span>
  ) : (
    <button
      className="rounded-md border px-2 py-1 text-sm text-teal-200"
      disabled={save.isPending}
      onClick={() =>
        save.mutate({
          topic: {
            roadmap_id: roadmapId,
            topic_id: topicId,
            topic_title: title,
          },
          rating: "add",
        })
      }
    >
      Add to review
    </button>
  );
}
export function Reviews({ plans }: { plans: { id: string; title: string }[] }) {
  const { data = [], isLoading, isError, refetch } = useReviews();
  const save = useSaveReview();
  const [active, setActive] = useState("");
  const today = dayKey();
  const due = data.filter((i) => i.due_date <= today);
  const weak = data.filter((i) => i.lapses > 0 && i.interval_days <= 1);
  const card = due.find((i) => i.id === active);
  return (
    <section className="mt-5 rounded-2xl border border-teal-300/20 bg-[#0e1c2a] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Spaced review</h2>
        {!isLoading && !isError && (
          <span className="text-sm text-teal-200" aria-live="polite">
            {due.length} due · {weak.length} need practice
          </span>
        )}
      </div>
      {isError ? (
        <button className="mt-3 underline" onClick={() => refetch()}>
          Retry loading reviews
        </button>
      ) : isLoading ? (
        <p>Loading reviews…</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-slate-300">
            Atlas quiz scores below 70% and missed recalls flag a topic for
            practice. Add other topics from your roadmap.
          </p>
          {!due.length && data.length > 0 && (
            <p className="mt-3 font-semibold">
              All caught up. Next review on {dateLabel(data[0].due_date)}.
            </p>
          )}
          {!card && due.length > 0 && (
            <button
              className="mt-4 rounded-xl bg-teal-300 px-4 py-3 font-semibold text-slate-950"
              onClick={() => setActive(due[0].id)}
            >
              Start review
            </button>
          )}
          {card && card.roadmap_id && (
            <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950/60 p-4">
              <p className="text-sm text-teal-300">
                {plans.find((p) => p.id === card.roadmap_id)?.title} ·{" "}
                {card.topic_id.startsWith("quiz:")
                  ? "Atlas quiz"
                  : "Roadmap topic"}
              </p>
              <h3 className="my-2 break-words text-xl font-bold">
                {card.topic_title}
              </h3>
              <p>
                Explain it from memory and give one example. How much could you
                recall?
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {(["again", "hard", "good", "easy"] as const).map(
                  (rating, i) => (
                    <button
                      key={rating}
                      disabled={save.isPending}
                      className="rounded-lg border border-slate-600 px-3 py-3 text-sm hover:border-teal-300"
                      onClick={() =>
                        save.mutate(
                          {
                            topic: {
                              roadmap_id: card.roadmap_id!,
                              topic_id: card.topic_id,
                              topic_title: card.topic_title,
                            },
                            rating,
                          },
                          {
                            onSuccess: () =>
                              setActive(
                                due.find((r) => r.id !== card.id)?.id ?? "",
                              ),
                          },
                        )
                      }
                    >
                      {["Forgot", "Hard", "Good", "Easy"][i]} ·{" "}
                      {schedule(card, rating).interval_days}d
                    </button>
                  ),
                )}
              </div>
              <Link
                className="mt-4 inline-block text-sm text-teal-200 underline"
                to="/roadmap/$id"
                params={{ id: card.roadmap_id }}
                hash={
                  card.topic_id.startsWith("quiz:")
                    ? "atlas"
                    : "topic-" + card.topic_id
                }
              >
                {card.topic_id.startsWith("quiz:")
                  ? "Open Atlas"
                  : "Read topic"}
              </Link>
            </div>
          )}
          {data.length > 0 && (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold">
                Topics and review dates ({data.length})
              </summary>
              <ul className="mt-3 max-h-72 overflow-y-auto">
                {data.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700 py-3 text-sm"
                  >
                    <div className="min-w-0 break-words">
                      {r.topic_title}
                      <p className="text-slate-400">
                        {plans.find((p) => p.id === r.roadmap_id)?.title}{" "}
                        {weak.includes(r) && (
                          <span className="text-amber-300">
                            {" "}
                            · Needs practice · {r.lapses} missed
                          </span>
                        )}
                      </p>
                    </div>
                    {r.due_date <= today ? (
                      <button
                        disabled={save.isPending}
                        className="p-2 text-teal-200 underline"
                        onClick={() => setActive(r.id)}
                      >
                        Review now
                      </button>
                    ) : (
                      dateLabel(r.due_date)
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
