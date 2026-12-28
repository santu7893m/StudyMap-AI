export type Entry = {
  id: string;
  kind: string;
  topic: string;
  roadmap_id: string | null;
  payload: {
    body: string;
    answer?: string;
    tag?: string;
    source?: string;
    due?: number;
    interval?: number;
    correct?: boolean;
    points?: number;
    criteria?: string[];
    depends?: string;
  };
  updated_at: string;
};
const clusters = [
  "programming coding software development",
  "derivative differentiation calculus",
  "cinematography filmmaking camera framing",
  "narrative screenplay storytelling script",
  "statistics probability regression",
  "neural networks deep learning",
  "photosynthesis plant biology",
  "quiz assessment exam examination",
  "algebra equations polynomial",
  "retrieval recall flashcards memory",
];
function terms(s: string) {
  return [...new Set(s.toLowerCase().match(/[\p{L}\p{N}+#]+/gu) ?? [])].filter(
    (w) => !["a", "the", "of", "and", "an", "to"].includes(w),
  );
}
export function rankEntries(rows: Entry[], query: string) {
  const q = terms(query);
  if (!q.length) return rows;
  const related = new Set(
    clusters.filter((c) => q.some((w) => terms(c).includes(w))).flatMap(terms),
  );
  // Expand the query using co-occurring topic and tag terms in this user's library.
  // Avoid expanding from full document bodies, where unrelated words are common.
  const co = new Map<string, number>();
  const labels = rows.map((r) => terms([r.topic, r.payload.tag].join(" ")));
  const frequency = new Map<string, number>();
  for (const words of labels) {
    const shared = words.some((w) => q.includes(w));
    for (const w of words) {
      frequency.set(w, (frequency.get(w) ?? 0) + 1);
      if (shared && w.length > 3 && !q.includes(w))
        co.set(w, (co.get(w) ?? 0) + 1);
    }
  }
  for (const [term, count] of co)
    if (count / (frequency.get(term) ?? 1) >= 0.25) related.add(term);
  return rows
    .map((row) => {
      const p = row.payload;
      const text = [row.topic, p.tag, p.body, p.answer, p.source]
        .join(" ")
        .toLowerCase();
      const tokens = terms(text);
      const score =
        q.reduce((a, w) => a + (text.includes(w) ? 5 : 0), 0) +
        Math.min(3, tokens.filter((w) => related.has(w)).length);
      return { row, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.row);
}
export function grade(expected: string, given: string) {
  const clean = (s: string) =>
    s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  if (!clean(given)) return false;
  const number = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
  return number.test(expected.trim()) &&
    number.test(given.trim()) &&
    Number.isFinite(+expected)
    ? +expected === +given
    : clean(expected) === clean(given);
}
export function evidence(rows: Entry[]) {
  const scores = new Map<string, { correct: number; total: number }>();
  for (const r of rows)
    if (r.kind === "exam" && typeof r.payload.correct === "boolean") {
      const key = JSON.stringify([r.roadmap_id, r.topic]);
      const stat = scores.get(key) ?? { correct: 0, total: 0 };
      stat.total++;
      stat.correct += Number(r.payload.correct);
      scores.set(key, stat);
    }
  return [...scores].map(([key, s]) => ({
    key,
    topic: JSON.parse(key)[1],
    ...s,
    estimate: s.total < 3 ? null : Math.round((100 * s.correct) / s.total),
  }));
}
export function prerequisite(rows: Entry[], id: string, parent: string) {
  const seen = new Set([id]);
  while (parent) {
    if (seen.has(parent)) return false;
    seen.add(parent);
    const node = rows.find((r) => r.id === parent);
    if (!node) return false;
    parent = node.payload.depends ?? "";
  }
  return true;
}
export function markdown(rows: Entry[]) {
  return rows
    .map((r) =>
      [
        "## " + r.topic + " · " + r.kind,
        r.payload.tag,
        r.payload.source,
        r.payload.body,
        r.payload.answer,
        r.payload.criteria?.join(", "),
      ]
        .filter(Boolean)
        .join("\n\n"),
    )
    .join("\n\n---\n\n");
}
