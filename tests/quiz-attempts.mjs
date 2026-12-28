import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("src/lib/quiz-attempt.ts", "utf8").replace(
  "export function scoreQuizAttempt",
  "function scoreQuizAttempt",
);
const compiled = ts
  .transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  })
  .outputText.replace(/^export \{\};?$/gm, "");
const scoreQuizAttempt = new Function(`${compiled}\nreturn scoreQuizAttempt`)();

const questions = [
  { choices: ["A", "B", "C"], answer: 1 },
  { choices: ["A", "B"], answer: 0 },
  { choices: ["A", "B", "C", "D"], answer: 3 },
];
assert.deepEqual(scoreQuizAttempt(questions, [1, 0, 2]), {
  questionCount: 3,
  correctCount: 2,
  scorePercent: 67,
});
assert.deepEqual(scoreQuizAttempt(questions, [1, 0, 3]), {
  questionCount: 3,
  correctCount: 3,
  scorePercent: 100,
});
assert.throws(() => scoreQuizAttempt(questions, [1]), /matching lengths/);
assert.throws(() => scoreQuizAttempt(questions, [1, 4, 3]), /valid choice/);

const migration = readFileSync(
  "supabase/migrations/20261226192000_quiz_attempts.sql",
  "utf8",
);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
assert.match(migration, /Owners read quiz attempts/);
assert.match(migration, /Owners add quiz attempts/);
assert.match(migration, /FOREIGN KEY \(roadmap_id, user_id\)/);
assert.match(
  migration,
  /score_percent = round\(100\.0 \* correct_count \/ question_count\)/,
);

const server = readFileSync("src/lib/quiz-attempt.functions.ts", "utf8");
assert.match(server, /\.eq\("user_id", context\.userId\)/);
assert.match(
  server,
  /\.upsert\(row, \{ onConflict: "id", ignoreDuplicates: true \}\)/,
);
assert.match(server, /scoreQuizAttempt\(data\.questions, data\.answers\)/);

const reviews = readFileSync(
  "src/components/app/Reviews.tsx",
  "utf8",
);
assert.match(reviews, /questions, answers/);
assert.match(reviews, /Review questions and saved answers/);
assert.match(reviews, /Your answer:/);
assert.match(reviews, /Correct answer:/);

assert.match(
  readFileSync("src/components/app/QuizCard.tsx", "utf8"),
  /type\?: "mcq" \| "true-false"/,
);
assert.match(
  readFileSync("src/lib/quiz-attempt.functions.ts", "utf8"),
  /z\.enum\(\["mcq", "true-false"\]\)/,
);

console.log(
  "Quiz scoring, idempotent persistence, and owner-scoped history passed",
);
