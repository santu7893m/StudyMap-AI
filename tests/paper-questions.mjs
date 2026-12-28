import assert from "node:assert/strict"
import {hasPaperQuestions} from "../src/lib/paper-questions.ts"
import {blocks} from "../src/lib/paper-blocks.ts"
const text=["E1 — Medium","E2 — Hard","Q1 — Medium","Q2 — Hard","Q3 — Hard","A1","A2","A3"].map((h,i)=>"### "+h+"\n"+i+" Find the eigenvalues and verify the product against the determinant $\\det(A)$ using the given matrix.").join("\n")
assert.ok(hasPaperQuestions(text))
assert.equal(blocks(text).filter(b=>b.kind==="inline").length,8)
for(const invalid of [text.replace("Hard","Easy"),text.split("### A3")[0],text.replace("Q2","Q1"),text.replace("3 Find","2 Find"),text.replace(/### E2[^]*?### Q1/,"### Q1")]) assert.equal(hasPaperQuestions(invalid),false)
console.log("Question levels, distinct problems, solutions and KaTeX passed")
