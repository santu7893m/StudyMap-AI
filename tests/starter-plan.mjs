import assert from "node:assert/strict";
import { starterPlan } from "../src/lib/starter-plan.ts";
import { normalizePlan } from "../src/lib/normalize-plan.ts";
for (const daysLeft of [1, 2, 3, 4, 14, 365]) {
  const plan = normalizePlan(
    starterPlan({
      mode: "exam",
      daysLeft,
      hoursPerDay: 1,
      subject: "Physics",
      syllabus:
        "--- STUDENT CONTEXT ---\nTARGET SCORE: 85\n--- SYLLABUS ---\nMotion, Forces, Energy; Momentum",
    }),
  );
  const days = plan.phases.flatMap((p) => p.days);
  assert.equal(days.length, daysLeft);
  assert(
    days.every(
      (d, i) => d.day === i + 1 && d.topics.length && d.estimatedHours === 1,
    ),
  );
  assert(!JSON.stringify(plan).includes("TARGET SCORE"));
  assert(JSON.stringify(plan).includes("Momentum"));
  assert.equal(plan.generation, "rules");
}
for (const weeks of [1, 4, 104]) {
  const plan = normalizePlan(
    starterPlan({
      mode: "skill",
      skill: "Python",
      level: "beginner",
      goal: "Build a calculator",
      weeks,
      hoursPerDay: 0.5,
    }),
  );
  assert.equal(plan.phases.flatMap((p) => p.days).length, weeks * 7);
  assert(plan.phases[0].name.includes("Variables"));
  assert(plan.summary.includes("calculator"));
}
console.log("Exam, urgent revision and skill plans passed");
