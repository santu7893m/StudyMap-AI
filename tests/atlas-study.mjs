import assert from "node:assert/strict"
import fs from "node:fs"
import ts from "typescript"
import katex from "katex"
import {blocks} from "../src/lib/paper-blocks.ts"
const formulas=blocks("Matrix A = [[3, 1], [0, 2]] and v = [1, 2]^T. Compute det(A - λI), A^TA, x_12 and √2.").filter(x=>x.kind==="inline")
for(const f of formulas)katex.renderToString(f.text,{throwOnError:true})
assert.equal(formulas.length,6)
for(const syntax of ["bmatrix","mathsf","\\det","_{12}","\\sqrt"])assert.ok(formulas.some(f=>f.text.includes(syntax)))
const src=fs.readFileSync("src/components/app/AIRecommendations.tsx","utf8")
const recs=new Function(ts.transpileModule(src.slice(src.indexOf("function recsFor"),src.indexOf("export function AIRecommendations")),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText+";return recsFor")()
const plan={phases:[{days:[{topics:[{title:"Vectors"},{title:"Matrices"}]}]}]}
assert.deepEqual(recs([]),[])
assert.match(recs([{plan,progress:{"0-0-0":true}}])[0].subtitle,/1 of 2 complete · Matrices/)
assert.match(recs([{plan,progress:{"0-0-0":true,"0-0-1":true}}])[0].subtitle,/All topics complete/)
assert.match(recs([{plan,progress:{"0-0-0":false}}])[0].subtitle,/Vectors/)
console.log("KaTeX examples and sparse roadmap progress passed")
