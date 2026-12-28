import {StudyMath} from "./StudyMath"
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
function useQuizAttempts() {
  const id = useUserId();
  return useQuery({
    queryKey: ["quiz-attempts", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select("id, roadmap_id, quiz_title, question_count, correct_count, score_percent, attempted_at, questions, answers")
        .eq("user_id", id)
        .order("attempted_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
    retry: false,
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
      const values={...topic,user_id,...schedule(old??undefined,rating)}
      const table=supabase.from("review_items")
      const write=old?table.update(values).eq("user_id",user_id).eq("id",old.id):table.insert(values)
      const {data,error:err}=await write.select().single()
      if(err?.code==="23505"&&rating==="add"){
        const existing=await supabase.from("review_items").select("*").eq("user_id",user_id).eq("roadmap_id",topic.roadmap_id).eq("topic_id",topic.topic_id).single()
        if(existing.data)return existing.data
      }
      if (err) throw err;
      return data;
    },
    onSuccess: (item) => {
      qc.setQueryData<typeof item[]>(["reviews",user_id],rows=>[...(rows??[]).filter(r=>r.id!==item.id),item].sort((a,b)=>a.due_date.localeCompare(b.due_date)))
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
    <span role="status" className="text-sm text-teal-300">✓ Saved · {row.due_date <= dayKey()
        ? "Review due"
        : "Review " + dateLabel(row.due_date)}
    </span>
  ) : (
    <button
      className="rounded-md border px-2 py-1 text-sm text-teal-200"
      type="button" disabled={save.isPending}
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
      {save.isPending?"Saving…":save.isError?"Save failed · Retry":"Add to review"}
    </button>
  );
}
export function Reviews({ plans }: { plans: { id: string; title: string }[] }) {
  const { data = [], isLoading, isError, refetch } = useReviews();
  const attempts = useQuizAttempts();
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
          {data.some(r=>r.due_date>today)&&<details className="mt-3 text-sm"><summary className="cursor-pointer text-teal-200">Scheduled reviews ({data.length-due.length})</summary>{data.filter(r=>r.due_date>today).map(r=><div key={r.id} className="flex justify-between gap-3 border-b border-white/10 py-2"><span>{r.topic_title}</span><time className="shrink-0">{dateLabel(r.due_date)}</time></div>)}</details>}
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
          <details className="mt-4 border-t border-slate-700 pt-3">
            <summary className="cursor-pointer text-sm font-semibold">
              Recent quiz attempts ({attempts.data?.length ?? 0})
            </summary>
            {attempts.isError ? (
              <div role="alert" className="mt-3 text-sm text-amber-200">
                <p>Quiz history is unavailable.</p>
                <button className="mt-2 underline" disabled={attempts.isFetching} onClick={() => void attempts.refetch()}>
                  {attempts.isFetching ? "Retrying…" : "Retry loading quiz history"}
                </button>
              </div>
            ) : attempts.isLoading ? (
              <p role="status" className="mt-3 text-sm text-slate-300">Loading quiz history…</p>
            ) : attempts.data?.length ? (
              <ol className="mt-3 max-h-72 overflow-y-auto">
                {attempts.data.map((attempt) => (
                  <li key={attempt.id} className="border-t border-slate-700 py-3 text-sm">
                    <p className="font-medium">{attempt.quiz_title}</p>
                    <p className="text-slate-300">
                      {plans.find((plan) => plan.id === attempt.roadmap_id)?.title ?? "Roadmap"} ·{" "}
                      {attempt.correct_count}/{attempt.question_count} correct · {attempt.score_percent}%
                    </p>
                    <time className="text-xs text-slate-400" dateTime={attempt.attempted_at}>
                      {new Date(attempt.attempted_at).toLocaleString()}
                    </time>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs text-teal-200">
                        Review questions and saved answers
                      </summary>
                      <ol className="mt-2 space-y-2">
                        {Array.isArray(attempt.questions) &&
                          attempt.questions.map((question, index) => {
                            if (!question || typeof question !== "object") return null;
                            const q = question as {
                              q?: string;
                              choices?: string[];
                              answer?: number;
                              explanation?: string;
                            };
                            const savedAnswers = Array.isArray(attempt.answers)
                              ? attempt.answers
                              : [];
                            const selected = savedAnswers[index];
                            const choices = Array.isArray(q.choices) ? q.choices : [];
                            const selectedIndex =
                              typeof selected === "number" ? selected : -1;
                            const correct =
                              typeof q.answer === "number" &&
                              selectedIndex === q.answer;
                            return (
                              <li key={index} className="rounded-lg border border-slate-700 p-3">
                                <p className="font-medium">{index + 1}. <StudyMath text={q.q ?? "Question"}/></p>
                                <p className={correct ? "text-teal-200" : "text-amber-200"}>
                                  Your answer: <StudyMath text={selectedIndex >= 0 ? choices[selectedIndex] ?? "Unavailable" : "Unavailable"}/> · {correct ? "Correct" : "Incorrect"}
                                </p>
                                {!correct && typeof q.answer === "number" && (
                                  <p className="text-slate-300">Correct answer: <StudyMath text={choices[q.answer] ?? "Unavailable"}/></p>
                                )}
                                {q.explanation && (
                                  <p className="mt-1 text-xs text-slate-400"><StudyMath text={q.explanation}/></p>
                                )}
                              </li>
                            );
                          })}
                      </ol>
                    </details>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-slate-300">Completed quiz results will appear here.</p>
            )}
          </details>
        </>
      )}
    </section>
  );
}
