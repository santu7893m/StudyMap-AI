import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { dbError } from "@/lib/db-errors";
import { scoreQuizAttempt } from "@/lib/quiz-attempt";
import { z } from "zod";

const QuizQuestionInput = z
  .object({
    type: z.enum(["mcq", "true-false"]).optional(),
    q: z.string().trim().min(1).max(3000),
    choices: z.array(z.string().min(1).max(1000)).min(2).max(8),
    answer: z.number().int().min(0).max(7),
    explanation: z.string().max(4000).optional(),
  })
  .superRefine((question, context) => {
    if (question.answer >= question.choices.length) {
      context.addIssue({
        code: "custom",
        path: ["answer"],
        message: "Answer must refer to one of the available choices.",
      });
    }
  });

const SaveQuizAttemptInput = z
  .object({
    attemptId: z.string().uuid(),
    roadmapId: z.string().uuid(),
    title: z.string().trim().min(1).max(300),
    questions: z.array(QuizQuestionInput).min(1).max(50),
    answers: z.array(z.number().int().min(0).max(7)).min(1).max(50),
  })
  .superRefine((attempt, context) => {
    if (attempt.answers.length !== attempt.questions.length) {
      context.addIssue({
        code: "custom",
        path: ["answers"],
        message: "Provide one answer for each quiz question.",
      });
      return;
    }
    attempt.answers.forEach((answer, index) => {
      if (answer >= attempt.questions[index].choices.length) {
        context.addIssue({
          code: "custom",
          path: ["answers", index],
          message: "Answer must refer to one of the available choices.",
        });
      }
    });
  });

const AttemptSelect =
  "id, roadmap_id, quiz_title, question_count, correct_count, score_percent, attempted_at";

export const saveQuizAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => SaveQuizAttemptInput.parse(data))
  .handler(async ({ data, context }) => {
    const { data: roadmap, error: roadmapError } = await context.supabase
      .from("roadmaps")
      .select("id, user_id")
      .eq("id", data.roadmapId)
      .maybeSingle();
    if (roadmapError) throw dbError(roadmapError, "saveQuizAttempt.roadmap");
    if (!roadmap || roadmap.user_id !== context.userId) {
      throw new Error("Roadmap not found");
    }

    const result = scoreQuizAttempt(data.questions, data.answers);
    const questions = JSON.parse(JSON.stringify(data.questions)) as Json;
    const answers = data.answers as Json;
    const row = {
      id: data.attemptId,
      user_id: context.userId,
      roadmap_id: data.roadmapId,
      quiz_title: data.title,
      questions,
      answers,
      question_count: result.questionCount,
      correct_count: result.correctCount,
      score_percent: result.scorePercent,
    };
    const { data: attempt, error } = await context.supabase
      .from("quiz_attempts")
      .upsert(row, { onConflict: "id", ignoreDuplicates: true })
      .select(AttemptSelect)
      .maybeSingle();
    if (error) throw dbError(error, "saveQuizAttempt.insert");
    if (attempt) return { attempt };

    const { data: existing, error: existingError } = await context.supabase
      .from("quiz_attempts")
      .select(AttemptSelect)
      .eq("id", data.attemptId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (existingError) throw dbError(existingError, "saveQuizAttempt.retry");
    if (!existing)
      throw new Error("Quiz result could not be saved. Please try again.");
    return { attempt: existing };
  });
