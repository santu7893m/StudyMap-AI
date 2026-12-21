// Progress helper extracted from SurvivalGuide.tsx so that component file only
// exports components (keeps React Fast Refresh working).
import type { SurvivalPlan } from "./SurvivalGuide";

export function survivalProgressStats(plan: SurvivalPlan, progress: Record<string, boolean>) {
  const keys: string[] = [];
  plan.highPriorityTopics?.forEach((_, i) => keys.push(`p-${i}`));
  plan.theoryMustKnows?.forEach((_, i) => keys.push(`t-${i}`));
  plan.expectedQuestions?.forEach((_, i) => keys.push(`q-${i}`));
  const total = keys.length;
  const done = keys.filter((k) => progress[k]).length;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}
