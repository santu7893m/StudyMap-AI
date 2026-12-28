import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("src/lib/atlas-grounding.server.ts", "utf8")
  .replace('import { dbError } from "@/lib/db-errors";', "")
  .replace(/^import type .*$/gm, "")
  .replace("export async function buildGroundingBlock", "async function buildGroundingBlock");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const dbErrorSource = readFileSync("src/lib/db-errors.ts", "utf8")
  .replace("export function dbError", "function dbError");
const compiledDbError = ts.transpileModule(dbErrorSource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const dbError = new Function(`${compiledDbError}\nreturn dbError`)();
const buildGroundingBlock = new Function(
  "dbError",
  `${compiled}\nreturn buildGroundingBlock`,
)(dbError);

const resourceUrl = "https://example.edu/photosynthesis";
const plan = {
  phases: [
    {
      title: "Plant biology",
      days: [
        {
          topics: [
            {
              title: "Photosynthesis",
              description: "How plants convert light into chemical energy.",
              resources: [{ title: "Photosynthesis notes", url: resourceUrl }],
            },
          ],
        },
      ],
    },
  ],
};

function fakeSupabase(data, error = null) {
  const calls = {};
  return {
    calls,
    supabase: {
      from(table) {
        calls.table = table;
        return {
          select(columns) {
            calls.columns = columns;
            return {
              in(column, values) {
                calls.column = column;
                calls.values = values;
                return Promise.resolve({ data, error });
              },
            };
          },
        };
      },
    },
  };
}

const cachedStore = fakeSupabase([
  {
    url: resourceUrl,
    title: "Photosynthesis notes",
    content: "Plants use light energy to convert carbon dioxide and water into sugars.",
  },
]);
const grounded = await buildGroundingBlock({
  supabase: cachedStore.supabase,
  plan,
  userMessage: "Explain photosynthesis",
});
assert.equal(cachedStore.calls.table, "resource_cache");
assert.deepEqual(cachedStore.calls.values, [resourceUrl]);
assert.match(grounded, /GROUNDED CONTEXT/);
assert.match(grounded, /Plants use light energy/);
assert.match(grounded, /\[1\] Photosynthesis notes — https:\/\/example\.edu\/photosynthesis/);
assert.match(grounded, /Sources/);

const emptyStore = fakeSupabase([]);
const withoutCache = await buildGroundingBlock({
  supabase: emptyStore.supabase,
  plan,
  userMessage: "Explain photosynthesis",
});
assert.match(withoutCache, /No cached resource content matched/);
assert.doesNotMatch(withoutCache, /end your reply with a "Sources"/);

const failedStore = fakeSupabase(null, { message: "database schema details" });
const loggedErrors = [];
const originalConsoleError = console.error;
console.error = (...args) => loggedErrors.push(args);
try {
  await assert.rejects(
    buildGroundingBlock({
      supabase: failedStore.supabase,
      plan,
      userMessage: "Explain photosynthesis",
    }),
    (error) => {
      assert.equal(error.message, "Something went wrong. Please try again.");
      assert.doesNotMatch(error.message, /database schema details/);
      return true;
    },
  );
} finally {
  console.error = originalConsoleError;
}
assert.equal(loggedErrors[0][0], "[db:buildAtlasGroundingBlock]");
assert.equal(loggedErrors[0][1].message, "database schema details");

console.log("Atlas grounding citations, cache misses, and query failures passed");
