import assert from "node:assert/strict";
import {
  linkKey,
  recalled,
  remember,
  savedDocument,
} from "../src/lib/reopen-cache.ts";

const values = new Map();
globalThis.localStorage = globalThis.sessionStorage = {
  getItem: (k) => values.get(k) ?? null,
  setItem: (k, v) => values.set(k, v),
  removeItem: (k) => values.delete(k),
};
const parts = ["lesson", "English", "Biology", "Photosynthesis"];
const key = linkKey("student", parts);
const clip = {
  title: "Photosynthesis",
  url: "https://www.youtube.com/watch?v=33w-baH49rA",
};
const lesson = { clip, article: null, failed: false };
remember(key, lesson);
assert.deepEqual(recalled(key), lesson);
assert.equal(recalled(linkKey("other", parts)), undefined);
assert.equal(
  recalled(linkKey("student", ["lesson", "Hindi", ...parts.slice(2)])),
  undefined,
);
remember(key, {
  ...lesson,
  article: { url: "javascript:alert(1)", title: "X" },
});
assert.deepEqual(recalled(key), lesson);
values.set(key, JSON.stringify({ until: Date.now() - 1, data: lesson }));
assert.equal(recalled(key), undefined);
const book = linkKey("student", ["course-book", "Biology"]);
remember(book, null);
assert.equal(recalled(book), null);
let calls = 0;
const run = async () => {
  calls++;
  return "Document";
};
await savedDocument("student", "a", run);
await savedDocument("student", "a", run);
assert.equal(calls, 1);
await savedDocument("other", "a", run);
assert.equal(calls, 2);
await savedDocument("student", "b", async () => null);
await savedDocument("student", "b", run);
assert.equal(calls, 3);
console.log(
  "Account, language, link safety, expiry, empty results and document reuse passed",
);
