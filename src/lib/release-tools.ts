export const formats = {
  Standard: [60, 1, 0],
  "GATE · 1-mark MCQ": [110, 1, 1 / 3],
  "GATE · numeric": [110, 1, 0],
  "JEE · objective": [90, 4, 1],
  "NEET · objective": [60, 4, 1],
  "UPSC · general studies": [72, 2, 2 / 3],
} as const;
export function score(
  format: keyof typeof formats,
  correct: boolean,
  blank: boolean,
) {
  const [, points, penalty] = formats[format];
  return blank ? 0 : correct ? points : penalty ? -penalty : 0;
}
export function outline(row: {
  title: string;
  plan: unknown;
  progress: unknown;
}) {
  const p = row.plan as any,
    flags = row.progress as Record<string, boolean> | null;
  const topics: { title: string; done: boolean }[] = [];
  function add(title: unknown, key: string) {
    if (typeof title === "string" && title.trim())
      topics.push({ title, done: !!flags?.[key] });
  }
  p?.phases?.forEach((phase: any, i: number) =>
    phase.days?.forEach((day: any, j: number) =>
      day.topics?.forEach((t: any, k: number) =>
        add(t.title, [i, j, k].join("-")),
      ),
    ),
  );
  for (const [group, prefix] of [
    ["highPriorityTopics", "p"],
    ["theoryMustKnows", "t"],
    ["expectedQuestions", "q"],
  ]) {
    p?.[group]?.forEach((t: any, i: number) =>
      add(
        typeof t === "string" ? t : t.topic || t.title || t.question || t.name,
        prefix + "-" + i,
      ),
    );
  }
  return { title: row.title, topics };
}
