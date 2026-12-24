import assert from "node:assert/strict";
import { openVideo, openArticle } from "../src/lib/open-lessons.server.ts";
import { expandOutline } from "../src/lib/curriculum.ts";
import { filmLesson } from "../src/lib/course-library.ts";
const plan = expandOutline(
  { skill: "Botany", weeks: 1, hoursPerDay: 1 },
  {
    modules: [
      {
        name: "Plants",
        concepts: ["How plants convert light", "Roots", "Leaves"],
        lookup: ["Photosynthesis", "Roots", "Leaves"],
        exercise: "Observe a plant",
      },
    ],
  },
);
assert.equal(plan.phases[0].days[0].topics[0].lookup, "Photosynthesis");
const film = filmLesson("Creative writing", "Character development");
assert.match(film.article, /character-development/);
assert.match(film.url, /watch\?v=/);
assert.equal(filmLesson("Personal growth", "Character development"), undefined);
let blocked = false;
globalThis.fetch = async (url, options) => {
  assert.ok(!options.headers.Authorization);
  if (url.includes("api.learn.mit.edu"))
    return Response.json({
      results: [{ readable_id: "33w-baH49rA", title: "Photosynthesis" }],
    });
  if (url.includes("youtube.com/oembed"))
    return Response.json({
      title: blocked ? "Unrelated" : "Photosynthesis in plants",
    });
  if (url.includes("en.wikipedia.org"))
    return Response.json({
      pages: [
        { key: "Unrelated", title: "Unrelated" },
        { key: "Photosynthesis", title: "Photosynthesis" },
      ],
    });
  throw Error("Unexpected host");
};
const clip = await openVideo("Understanding photosynthesis", []);
assert.equal(clip.url, "https://www.youtube.com/watch?v=33w-baH49rA");
assert.equal(await openVideo("Photosynthesis", [clip.url]), null);
blocked = true;
assert.equal(await openVideo("Photosynthesis", []), null);
assert.equal(
  (await openArticle("Botany", "Photosynthesis", [])).url,
  "https://en.wikipedia.org/wiki/Photosynthesis",
);
assert.equal(await openArticle("Spanish", "Grammar", []), null);
console.log(
  "Direct links, empty matches, AI search terms and title validation passed",
);
