export type QuizQuestionForScoring = {
  choices: readonly string[];
  answer: number;
};

export function scoreQuizAttempt(
  questions: readonly QuizQuestionForScoring[],
  answers: readonly number[],
): { questionCount: number; correctCount: number; scorePercent: number } {
  if (questions.length === 0 || questions.length !== answers.length) {
    throw new Error(
      "Quiz questions and answers must be non-empty and have matching lengths.",
    );
  }

  let correctCount = 0;
  questions.forEach((question, index) => {
    const selected = answers[index];
    if (
      !Number.isInteger(question.answer) ||
      question.answer < 0 ||
      question.answer >= question.choices.length ||
      !Number.isInteger(selected) ||
      selected < 0 ||
      selected >= question.choices.length
    ) {
      throw new Error(
        "Quiz answers must identify a valid choice for every question.",
      );
    }
    if (selected === question.answer) correctCount += 1;
  });

  return {
    questionCount: questions.length,
    correctCount,
    scorePercent: Math.round((correctCount / questions.length) * 100),
  };
}
