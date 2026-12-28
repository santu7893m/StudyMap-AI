import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const memorySource = readFileSync("src/lib/atlas-memory.server.ts", "utf8");
const functionStart = memorySource.indexOf("/** Fetch the top memories");
const functionEnd = memorySource.indexOf("/** Fetch aggregate study context", functionStart);
assert.notEqual(functionStart, -1);
assert.notEqual(functionEnd, -1);
const functionSource = memorySource
  .slice(functionStart, functionEnd)
  .replace("export async function loadRelevantMemories", "async function loadRelevantMemories");
const compiledMemoryFunction = ts.transpileModule(functionSource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;

const dbErrorSource = readFileSync("src/lib/db-errors.ts", "utf8")
  .replace("export function dbError", "function dbError");
const compiledDbError = ts.transpileModule(dbErrorSource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const dbError = new Function(`${compiledDbError}\nreturn dbError`)();
const loadRelevantMemories = new Function(
  "dbError",
  `const MAX_MEMORIES_IN_CONTEXT = 12;\n${compiledMemoryFunction}\nreturn loadRelevantMemories`,
)(dbError);
const studyContextStart = memorySource.indexOf("/** Fetch aggregate study context");
const studyContextEnd = memorySource.indexOf("/** Build the memory section", studyContextStart);
assert.notEqual(studyContextStart, -1);
assert.notEqual(studyContextEnd, -1);
const studyContextSource = memorySource
  .slice(studyContextStart, studyContextEnd)
  .replace("export async function loadStudyContext", "async function loadStudyContext");
const compiledStudyContext = ts.transpileModule(studyContextSource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const loadStudyContext = new Function(
  "dbError",
  `${compiledStudyContext}\nreturn loadStudyContext`,
)(dbError);

function fakeSupabase(result) {
  const calls = [];
  const query = {
    select(columns) {
      calls.push(["select", columns]);
      return this;
    },
    eq(column, value) {
      calls.push(["eq", column, value]);
      return this;
    },
    or(expression) {
      calls.push(["or", expression]);
      return this;
    },
    order(column, options) {
      calls.push(["order", column, options]);
      return this;
    },
    limit(count) {
      calls.push(["limit", count]);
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

function fakeStudyContextSupabase(sessionsResult, statsResult) {
  const calls = [];
  return {
    calls,
    supabase: {
      from(table) {
        calls.push(["from", table]);
        if (table === "study_sessions") {
          return {
            select(columns) {
              calls.push(["select", columns]);
              return this;
            },
            eq(column, value) {
              calls.push(["eq", column, value]);
              return this;
            },
            gte(column, value) {
              calls.push(["gte", column, value]);
              return this;
            },
            order(column, options) {
              calls.push(["order", column, options]);
              return this;
            },
            limit(count) {
              calls.push(["limit", count]);
              return Promise.resolve(sessionsResult);
            },
          };
        }
        return {
          select(columns) {
            calls.push(["select", columns]);
            return this;
          },
          eq(column, value) {
            calls.push(["eq", column, value]);
            return this;
          },
          maybeSingle() {
            return Promise.resolve(statsResult);
          },
        };
      },
    },
  };
}

const memories = [{ id: "memory-1", kind: "goal", content: "Prepare for the exam" }];
const store = fakeSupabase({ data: memories, error: null });
assert.deepEqual(await loadRelevantMemories(store.supabase, "user-1", "roadmap-1"), memories);
assert.deepEqual(store.calls[0], ["from", "atlas_memories"]);
assert.ok(store.calls.some((call) => call[0] === "eq" && call[1] === "user_id" && call[2] === "user-1"));
assert.ok(store.calls.some((call) => call[0] === "or" && call[1] === "roadmap_id.is.null,roadmap_id.eq.roadmap-1"));
assert.deepEqual(store.calls.at(-1), ["limit", 12]);

const failedStore = fakeSupabase({ data: null, error: { message: "private database details" } });
const loggedErrors = [];
const originalConsoleError = console.error;
console.error = (...args) => loggedErrors.push(args);
try {
  await assert.rejects(
    loadRelevantMemories(failedStore.supabase, "user-1", "roadmap-1"),
    (error) => {
      assert.equal(error.message, "Something went wrong. Please try again.");
      assert.doesNotMatch(error.message, /private database details/);
      return true;
    },
  );
} finally {
  console.error = originalConsoleError;
}
assert.equal(loggedErrors[0][0], "[db:loadRelevantAtlasMemories]");

const missingStatsStore = fakeStudyContextSupabase(
  {
    data: [{ duration_seconds: 5400, started_at: "2026-12-25T12:00:00.000Z", topic_id: "topic-1" }],
    error: null,
  },
  { data: null, error: null },
);
const missingStatsContext = await loadStudyContext(missingStatsStore.supabase, "user-1");
assert.match(missingStatsContext, /90 min across 1 active day/);
assert.match(missingStatsContext, /no saved stats record/);
assert.doesNotMatch(missingStatsContext, /XP: 0/);

const failedSessionsStore = fakeStudyContextSupabase(
  { data: null, error: { message: "private sessions query details" } },
  { data: null, error: null },
);
loggedErrors.length = 0;
console.error = (...args) => loggedErrors.push(args);
let failedSessionsContext;
try {
  failedSessionsContext = await loadStudyContext(failedSessionsStore.supabase, "user-1");
} finally {
  console.error = originalConsoleError;
}
assert.match(failedSessionsContext, /unavailable because study activity could not be retrieved/);
assert.doesNotMatch(failedSessionsContext, /no study sessions recorded/);
assert.equal(loggedErrors[0][0], "[db:loadAtlasStudyContext.sessions]");
assert.equal(failedSessionsStore.calls.some((call) => call[1] === "user_stats"), false);

const failedStatsStore = fakeStudyContextSupabase(
  {
    data: [{ duration_seconds: 1800, started_at: "2026-12-24T12:00:00.000Z", topic_id: "topic-2" }],
    error: null,
  },
  { data: null, error: { message: "private stats query details" } },
);
loggedErrors.length = 0;
console.error = (...args) => loggedErrors.push(args);
let failedStatsContext;
try {
  failedStatsContext = await loadStudyContext(failedStatsStore.supabase, "user-1");
} finally {
  console.error = originalConsoleError;
}
assert.match(failedStatsContext, /30 min across 1 active day/);
assert.match(failedStatsContext, /metrics: unavailable/);
assert.doesNotMatch(failedStatsContext, /XP: 0/);
assert.equal(loggedErrors[0][0], "[db:loadAtlasStudyContext.stats]");

const migration = readFileSync("supabase/migrations/20261226190000_atlas_memories.sql", "utf8");
assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
assert.match(migration, /USING \(auth\.uid\(\) = user_id\)/);
assert.match(migration, /WITH CHECK \(auth\.uid\(\) = user_id\)/);
assert.match(migration, /FOREIGN KEY \(roadmap_id, user_id\)/);

console.log("Atlas memory ownership, context loading, and safe error handling passed");
