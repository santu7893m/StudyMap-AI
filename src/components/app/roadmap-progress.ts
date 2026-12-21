// Progress helpers extracted from RoadmapTimeline.tsx so that component file
// only exports components (keeps React Fast Refresh working).
import type { Plan } from "./RoadmapTimeline";

export function topicKey(phaseIdx: number, dayIdx: number, topicIdx: number) {
  return `${phaseIdx}-${dayIdx}-${topicIdx}`;
}

export function progressStats(plan: Plan, progress: Record<string, boolean>) {
  let total = 0,
    done = 0;
  plan.phases?.forEach((p, pi) =>
    p.days?.forEach((d, di) =>
      d.topics?.forEach((_, ti) => {
        total++;
        if (progress[topicKey(pi, di, ti)]) done++;
      }),
    ),
  );
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}
