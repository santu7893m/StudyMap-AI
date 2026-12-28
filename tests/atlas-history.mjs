import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("src/lib/roadmaps.functions.ts", "utf8");
const start = source.indexOf("async function loadRecentChatHistory");
const end = source.indexOf("\nasync function runAtlasReply", start);
assert.notEqual(start, -1);
assert.notEqual(end, -1);

const helperSource = [
  "const MAX_ATLAS_HISTORY_MESSAGES = 40;",
  source.slice(start, end),
].join("\n");
const compiled = ts.transpileModule(helperSource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const loadRecentChatHistory = new Function(
  "dbError",
  `${compiled}\nreturn loadRecentChatHistory`,
)((error, operation) => new Error(`${operation}: ${error.message}`));

function fakeSupabase(rows, error = null) {
  const query = { filters: [], order: null, limit: null };
  const builder = {
    eq(column, value) {
      query.filters.push((row) => row[column] === value);
      return this;
    },
    lt(column, value) {
      query.filters.push((row) => row[column] < value);
      return this;
    },
    order(column, options) {
      query.order = { column, ...options };
      return this;
    },
    limit(value) {
      query.limit = value;
      return this;
    },
    then(resolve, reject) {
      if (error) return Promise.resolve({ data: null, error }).then(resolve, reject);
      let data = rows.filter((row) => query.filters.every((filter) => filter(row)));
      if (query.order?.ascending === false) {
        data.sort((left, right) =>
          right[query.order.column].localeCompare(left[query.order.column]),
        );
      }
      data = data.slice(0, query.limit);
      return Promise.resolve({ data, error: null }).then(resolve, reject);
    },
  };
  return {
    query,
    supabase: {
      from(table) {
        assert.equal(table, "chat_messages");
        return {
          select(columns) {
            assert.equal(columns, "role, content");
            return builder;
          },
        };
      },
    },
  };
}

const rows = Array.from({ length: 55 }, (_, index) => ({
  role: index % 2 ? "assistant" : "user",
  content: `message-${index}`,
  roadmap_id: "roadmap-id",
  created_at: new Date(Date.UTC(2026, 11, 26, 0, index)).toISOString(),
}));

const recentStore = fakeSupabase(rows);
const recent = await loadRecentChatHistory(recentStore.supabase, "roadmap-id");
assert.equal(recentStore.query.limit, 40);
assert.deepEqual(recent.map((row) => row.content), rows.slice(-40).map((row) => row.content));

const earlierStore = fakeSupabase(rows);
const earlier = await loadRecentChatHistory(
  earlierStore.supabase,
  "roadmap-id",
  rows[30].created_at,
);
assert.deepEqual(earlier.map((row) => row.content), rows.slice(0, 30).map((row) => row.content));

const failedStore = fakeSupabase(rows, { message: "history query failed" });
await assert.rejects(
  loadRecentChatHistory(failedStore.supabase, "roadmap-id"),
  /loadRecentChatHistory: history query failed/,
);

console.log("Atlas chat history is bounded, chronological, and reports query errors");
