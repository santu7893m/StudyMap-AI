import assert from "node:assert/strict"
import {blocks} from "../src/lib/paper-blocks.ts"
const sample=blocks(String.raw`### Worked Example
**Blocking plan:** Move the camera.
---
- **Start:** At $x=1$.
\[
\frac{1}{u}+\frac{1}{v}=\frac{1}{f}
\]
Measure \(d^2\).
$$\sqrt{x^2+y^2}$$`)
assert.deepEqual(sample[0],{kind:"heading",text:"Worked Example"})
assert.equal(sample.filter(b=>b.kind==="inline").length,2)
assert.equal(sample.filter(b=>b.kind==="display").length,2)
assert.ok(sample.find(b=>b.kind==="display").text.includes("\\frac"))
assert.ok(sample.every(b=>!/[#*$]|---/.test(b.text)))
console.log("Paper sections, Markdown removal and KaTeX delimiters passed")
