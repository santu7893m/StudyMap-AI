import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { score, outline } from "../src/lib/release-tools.ts";
assert.equal(score("GATE · numeric", false, false), 0);
assert.equal(score("GATE · 1-mark MCQ", false, false), -1 / 3);
assert.equal(score("NEET · objective", false, true), 0);
const data = outline({
  title: "Matrices",
  plan: {
    phases: [{ days: [{ topics: [{ title: "Rows" }, { title: "Columns" }] }] }],
  },
  progress: { "0-0-1": true },
});
assert.deepEqual(data.topics, [
  { title: "Rows", done: false },
  { title: "Columns", done: true },
]);
function element() {
  return {
    children: [],
    append(...args) {
      this.children.push(...args);
    },
    setAttribute() {},
    replaceChildren() {
      this.children = [];
    },
    querySelector() {
      return { focus() {} };
    },
  };
}
const els = {};
const document = {
  getElementById: (k) => (els[k] ??= element()),
  createElement: element,
};
runInNewContext(
  readFileSync("public/demo.html", "utf8")
    .split("<script>")[1]
    .split("</script>")[0],
  { document },
);
assert.equal(els.list.children.length, 4);
await els.file.onchange({
  target: {
    files: [
      {
        size: 400,
        text: async () => JSON.stringify({ ...data, start: "2028-02-29" }),
      },
    ],
  },
});
assert.equal(els.list.children[0].children[0].textContent, "2028-02-29");
els.list.children[0].children[3].onclick();
assert.equal(els.list.children[0].children[0].textContent, "Complete");
els.quiz.onsubmit({
  preventDefault() {},
  target: { elements: [{ valueAsNumber: 6 }] },
});
assert.match(els.feedback.textContent, /Correct/);
