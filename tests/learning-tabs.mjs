import assert from "node:assert/strict";
import { nextLearningTab } from "../src/lib/learning-tabs.ts";

assert.equal(nextLearningTab("video", "ArrowRight"), "notes");
assert.equal(nextLearningTab("notes", "ArrowRight"), "video");
assert.equal(nextLearningTab("notes", "ArrowLeft"), "video");
assert.equal(nextLearningTab("video", "ArrowLeft"), "notes");
assert.equal(nextLearningTab("notes", "Home"), "video");
assert.equal(nextLearningTab("video", "End"), "notes");
assert.equal(nextLearningTab("video", "Tab"), null);

console.log("Learning resource tab keyboard navigation passed");
