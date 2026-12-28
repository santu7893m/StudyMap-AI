import {StudyMath} from "./StudyMath"
import { useSaveReview } from "./Reviews";
import { quizRating } from "@/lib/review";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { saveQuizAttempt } from "@/lib/quiz-attempt.functions";
import { toast } from "sonner";
import { Check, X, RotateCcw, GraduationCap } from "lucide-react";

export type QuizPayload = {
  title?: string;
  questions: Array<{
    type?: "mcq" | "true-false";
    q: string;
    choices: string[];
    answer: number;
    explanation?: string;
  }>;
};

type QuizAttemptSubmission = {
  attemptId: string;
  roadmapId: string;
  title: string;
  questions: QuizPayload["questions"];
  answers: number[];
};

export function QuizCard({
  data,
  roadmapId,
}: {
  data: QuizPayload;
  roadmapId: string;
}) {
  const save = useSaveReview();
  const saveAttempt = useServerFn(saveQuizAttempt);
  const queryClient = useQueryClient();
  const attempt = useMutation({
    mutationFn: (payload: QuizAttemptSubmission) => saveAttempt({ data: payload }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["quiz-attempts"] });
      toast.success("Quiz result saved to your history.");
    },
    onError: () => toast.error("Quiz result wasn't saved. Retry without retaking it."),
  });
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const total = data.questions.length;
  const correct = data.questions.reduce(
    (acc, q, i) => acc + (picks[i] === q.answer ? 1 : 0),
    0,
  );

  const reset = () => {
    setPicks({});
    setSubmitted(false);
    attempt.reset();
  };

  return (
    <div className="my-2 w-full rounded-xl border border-primary/30 bg-surface/50 p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <GraduationCap className="h-4 w-4 text-primary" />
        <h4 className="text-sm font-semibold">{data.title || "Quiz"}</h4>
        <span className="ml-auto text-xs text-muted-foreground">
          {total} questions
        </span>
      </div>

      <ol className="space-y-4">
        {data.questions.map((q, i) => {
          const pick = picks[i];
          return (
            <li key={i} className="space-y-2">
              <p className="text-sm font-medium">
                {i + 1}. <StudyMath text={q.q}/>
              </p>
              <div className="grid gap-1.5">
                {q.choices.map((c, ci) => {
                  const isPicked = pick === ci;
                  const isAnswer = ci === q.answer;
                  const showState = submitted && (isPicked || isAnswer);
                  const cls = showState
                    ? isAnswer
                      ? "border-success/60 bg-success/10 text-success"
                      : isPicked
                        ? "border-destructive/60 bg-destructive/10 text-destructive"
                        : "border-border bg-surface/40"
                    : isPicked
                      ? "border-primary/60 bg-primary/10"
                      : "border-border bg-surface/40 hover:border-primary/40";
                  return (
                    <button
                      key={ci}
                      disabled={submitted}
                      onClick={() => setPicks((p) => ({ ...p, [i]: ci }))}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition ${cls}`}
                    >
                      <span className="grid h-5 w-5 place-items-center rounded-full border border-current text-[10px] font-bold">
                        {String.fromCharCode(65 + ci)}
                      </span>
                      <span className="flex-1"><StudyMath text={c}/></span>
                      {showState && isAnswer && <Check className="h-4 w-4" />}
                      {showState && isPicked && !isAnswer && (
                        <X className="h-4 w-4" />
                      )}
                    </button>
                  );
                })}
              </div>
              {submitted && q.explanation && (
                <p className="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Why: </span>
                  <StudyMath text={q.explanation}/>
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex items-center gap-2">
        {!submitted ? (
          <button
            onClick={() => {
              setSubmitted(true);
              const title = data.title?.trim() || data.questions[0].q;
              attempt.mutate({
                attemptId: crypto.randomUUID(),
                roadmapId,
                title: title.slice(0, 300),
                questions: data.questions,
                answers: data.questions.map((_, index) => picks[index]),
              });
              save.mutate({
                topic: {
                  roadmap_id: roadmapId,
                  topic_id:
                    "quiz:" +
                    title.toLowerCase().replace(/\s+/g, " ").slice(0, 150),
                  topic_title: title,
                },
                rating: quizRating(correct, total),
              });
            }}
            disabled={
              !total ||
              save.isPending ||
              attempt.isPending ||
              Object.keys(picks).length !== total
            }
            className="rounded-lg bg-gradient-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-40"
          >
            Submit
          </button>
        ) : (
          <>
            <span className="text-sm font-semibold">
              Score: {correct} / {total} · {Math.round((100 * correct) / total)}
              % {correct / total < 0.7 ? "· Needs practice" : ""}
            </span>
            {attempt.isSuccess && (
              <span role="status" className="text-xs text-success">Saved to quiz history</span>
            )}
            {attempt.isError && attempt.variables && (
              <button
                type="button"
                disabled={attempt.isPending}
                onClick={() => attempt.mutate(attempt.variables)}
                className="rounded-lg border border-destructive/40 px-2 py-1 text-xs text-destructive disabled:opacity-50"
              >
                Retry saving result
              </button>
            )}
            <button
              onClick={reset}
              disabled={attempt.isPending || save.isPending}
              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-surface"
            >
              <RotateCcw className="h-3 w-3" /> Retry
            </button>
          </>
        )}
      </div>
    </div>
  );
}
