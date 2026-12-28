import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const previewSource = readFileSync("src/lib/atlas-plan-preview.ts", "utf8")
  .replace("export function summarizeAtlasPlan", "function summarizeAtlasPlan");
const compiledPreview = ts.transpileModule(previewSource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText.replace(/^export \{\};?$/gm, "");
const summarizeAtlasPlan = new Function(`${compiledPreview}\nreturn summarizeAtlasPlan`)();

const before = summarizeAtlasPlan({
  title: "Biology",
  phases: [{ name: "Cell biology", days: [{ label: "Day 1", topics: ["Cell membrane"] }] }],
});
assert.equal(before.dayCount, 1);
assert.equal(before.topicCount, 1);
assert.equal(before.phases[0].days[0].topics[0], "Cell membrane");

const survival = summarizeAtlasPlan({
  kind: "survival",
  subject: "Physics",
  highPriorityTopics: [{ title: "Kinematics" }, "Laws of motion"],
});
assert.equal(survival.title, "Physics");
assert.equal(survival.topicCount, 2);
assert.deepEqual(survival.highPriorityTopics, ["Kinematics", "Laws of motion"]);

const rawApplySource = readFileSync("src/lib/atlas-plan-proposal.server.ts", "utf8");
const applyStart = rawApplySource.indexOf("export async function applyAtlasPlanProposalToRoadmap");
assert.notEqual(applyStart, -1);
const applySource = rawApplySource
  .slice(applyStart)
  .replace("export async function applyAtlasPlanProposalToRoadmap", "async function applyAtlasPlanProposalToRoadmap")
  .replace(/^import type .*$/gm, "")
  .replace(/^import \{ dbError \} from ["'][^"']+["'];$/gm, "");
const compiledApply = ts.transpileModule(applySource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText.replace(/^export \{\};?$/gm, "");
const dbErrorSource = readFileSync("src/lib/db-errors.ts", "utf8")
  .replace("export function dbError", "function dbError");
const compiledDbError = ts.transpileModule(dbErrorSource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const dbError = new Function(`${compiledDbError}\nreturn dbError`)();
const applyAtlasPlanProposalToRoadmap = new Function(
  "dbError",
  `${compiledApply}\nreturn applyAtlasPlanProposalToRoadmap`,
)(dbError);

function fakeSupabase(result) {
  const calls = [];
  const query = {
    update(value) {
      calls.push(["update", value]);
      return this;
    },
    eq(column, value) {
      calls.push(["eq", column, value]);
      return this;
    },
    filter(column, operator, value) {
      calls.push(["filter", column, operator, value]);
      return this;
    },
    select(columns) {
      calls.push(["select", columns]);
      return this;
    },
    maybeSingle() {
      return Promise.resolve(result);
    },
  };
  return {
    calls,
    supabase: {
      from(table) {
        calls.push(["from", table]);
        return query;
      },
    },
  };
}

const basePlan = { title: "Biology", phases: [] };
const proposedPlan = { title: "Biology", phases: [{ name: "Cells", days: [] }] };
const successStore = fakeSupabase({ data: { id: "roadmap-1" }, error: null });
assert.deepEqual(
  await applyAtlasPlanProposalToRoadmap({
    supabase: successStore.supabase,
    userId: "user-1",
    roadmapId: "roadmap-1",
    basePlan,
    proposedPlan,
  }),
  { ok: true },
);
assert.ok(successStore.calls.some((call) => call[0] === "eq" && call[1] === "user_id" && call[2] === "user-1"));
assert.ok(successStore.calls.some((call) =>
  call[0] === "filter" && call[1] === "plan" && call[2] === "eq" && call[3] === JSON.stringify(basePlan),
));

const staleStore = fakeSupabase({ data: null, error: null });
await assert.rejects(
  applyAtlasPlanProposalToRoadmap({
    supabase: staleStore.supabase,
    userId: "user-1",
    roadmapId: "roadmap-1",
    basePlan,
    proposedPlan,
  }),
  /roadmap changed after Atlas prepared the proposal/i,
);

const failedStore = fakeSupabase({ data: null, error: { message: "private database details" } });
const loggedErrors = [];
const originalConsoleError = console.error;
console.error = (...args) => loggedErrors.push(args);
try {
  await assert.rejects(
    applyAtlasPlanProposalToRoadmap({
      supabase: failedStore.supabase,
      userId: "user-1",
      roadmapId: "roadmap-1",
      basePlan,
      proposedPlan,
    }),
    (error) => {
      assert.equal(error.message, "Something went wrong. Please try again.");
      assert.doesNotMatch(error.message, /private database details/);
      return true;
    },
  );
} finally {
  console.error = originalConsoleError;
}
assert.equal(loggedErrors[0][0], "[db:applyAtlasPlanProposal]");

const roadmapFunctions = readFileSync("src/lib/roadmaps.functions.ts", "utf8");
const replyStart = roadmapFunctions.indexOf("async function runAtlasReply");
const replyEnd = roadmapFunctions.indexOf("\nexport const sendChatMessage", replyStart);
assert.notEqual(replyStart, -1);
assert.notEqual(replyEnd, -1);
const replySource = roadmapFunctions.slice(replyStart, replyEnd);
assert.doesNotMatch(replySource, /\.from\("roadmaps"\)\s*\.update/);
assert.match(replySource, /your roadmap has not been changed/i);

console.log("Atlas plan summaries, owner-scoped application, and stale proposal checks passed");
