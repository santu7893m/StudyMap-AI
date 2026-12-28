import assert from "node:assert/strict";
import {
  grade,
  prerequisite,
  evidence,
  rankEntries,
  markdown,
} from "../src/lib/studio.ts";
assert.ok(grade("2.0", "2"));
assert.ok(grade(" New   York ", "new york"));
assert.ok(!grade("0", ""));
const rows = [
  {
    id: "a",
    topic: "Camera framing",
    payload: { body: "Angles" },
    kind: "note",
  },
  {
    id: "b",
    topic: "story",
    payload: { depends: "a", body: "script" },
    kind: "card",
  },
];
assert.deepEqual(rankEntries(rows, "filmmaking"), [rows[0]]);
assert.equal(prerequisite(rows, "a", "b"), false);
assert.equal(prerequisite(rows, "c", "b"), true);
assert.match(markdown(rows), /Angles/);
const exams = [true, false, true].map((correct) => ({
  topic: "a",
  kind: "exam",
  payload: { correct },
  roadmap_id: "1",
}));
assert.equal(evidence(exams.slice(0, 2))[0].estimate, null);
assert.equal(evidence(exams)[0].estimate, 67);
assert.equal(evidence([...exams, { ...exams[0], roadmap_id: "2" }]).length, 2);
console.log(
  "Library, practice grading, prerequisites, evidence and export passed",
);

const corpus = [
  "Aerodynamics lift",
  "Wing lift principles",
  "French literature",
].map((topic) => ({ ...rows[0], topic }));
assert.equal(rankEntries(corpus, "aerodynamics").length, 2);
