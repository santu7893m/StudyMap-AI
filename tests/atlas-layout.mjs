import assert from "node:assert/strict";
import { resizedAtlasWidth } from "../src/lib/atlas-layout.ts";

assert.equal(resizedAtlasWidth("ArrowLeft", 400, 1366), 424);
assert.equal(resizedAtlasWidth("ArrowRight", 400, 1366), 376);
assert.equal(resizedAtlasWidth("Home", 500, 1366), 360);
assert.equal(resizedAtlasWidth("End", 500, 1366), 956);
assert.equal(resizedAtlasWidth("ArrowLeft", 950, 1366), 956);
assert.equal(resizedAtlasWidth("ArrowRight", 370, 1366), 360);
assert.equal(resizedAtlasWidth("Escape", 400, 1366), null);

console.log("Atlas keyboard resize steps and width limits passed");
