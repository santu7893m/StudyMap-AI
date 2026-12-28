import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("src/lib/atlas-plan-proposal-storage.ts", "utf8")
  .replace(/^export type AtlasPlanProposal = \{[\s\S]*?\};\r?\n/m, "")
  .replace(/^export function /gm, "function ");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText.replace(/^export \{\};?$/gm, "");
const { readAtlasPlanProposal, writeAtlasPlanProposal } = new Function(
  `${compiled}\nreturn { readAtlasPlanProposal, writeAtlasPlanProposal }`,
)();

function createStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

const storage = createStorage();
const proposal = {
  roadmapId: "roadmap-1",
  basePlan: { title: "Before", phases: [] },
  proposedPlan: { title: "After", phases: [{ name: "New phase", days: [] }] },
};
writeAtlasPlanProposal(storage, "atlas-proposal:roadmap-1", proposal);
assert.deepEqual(
  readAtlasPlanProposal(storage, "atlas-proposal:roadmap-1", "roadmap-1"),
  proposal,
);

storage.setItem("atlas-proposal:roadmap-1", "{invalid json");
assert.throws(
  () => readAtlasPlanProposal(storage, "atlas-proposal:roadmap-1", "roadmap-1"),
  /invalid and has been removed/,
);
assert.equal(storage.getItem("atlas-proposal:roadmap-1"), null);

writeAtlasPlanProposal(storage, "atlas-proposal:roadmap-1", proposal);
assert.throws(
  () => readAtlasPlanProposal(storage, "atlas-proposal:roadmap-1", "roadmap-2"),
  /invalid and has been removed/,
);
assert.equal(storage.getItem("atlas-proposal:roadmap-1"), null);

writeAtlasPlanProposal(storage, "atlas-proposal:roadmap-1", null);
assert.equal(storage.getItem("atlas-proposal:roadmap-1"), null);
console.log("Atlas proposal persistence, validation, and cleanup passed");
