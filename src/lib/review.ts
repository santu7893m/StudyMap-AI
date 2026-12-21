export type Rating = "add" | "miss" | "hard" | "good" | "easy" | "again";
export function dayKey(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function quizRating(correct: number, total: number): Rating {
  const score = correct / total;
  return score < 0.7 ? "miss" : score < 0.9 ? "hard" : "good";
}
export function schedule(
  previous:
    | {
        interval_days: number;
        lapses: number;
        last_reviewed_at: string | null;
        due_date: string;
      }
    | undefined,
  rating: Rating,
  now = new Date(),
) {
  const failed = rating === "miss" || rating === "again";
  const before = previous?.interval_days ?? 0;
  let days =
    rating === "miss"
      ? 0
      : rating === "add" || rating === "hard" || rating === "again"
        ? 1
        : rating === "easy"
          ? Math.max(5, before * 3)
          : Math.max(3, before * 2);
  if (previous && previous.due_date > dayKey(now) && !failed && days >= before)
    return { due_date:previous.due_date, interval_days:before, lapses:previous.lapses, last_reviewed_at: now.toISOString() };
  const due = new Date(now);
  days = Math.min(90, days);
  due.setDate(due.getDate() + days);
  return {
    interval_days: days,
    due_date: dayKey(due),
    lapses: (previous?.lapses ?? 0) + Number(failed),
    last_reviewed_at: rating === "add" ? null : now.toISOString(),
  };
}
