import assert from "node:assert/strict";
import { courseBook, filmLesson } from "../src/lib/course-library.ts";
import { providerSearch } from "../src/lib/search-adapters.server.ts";
import { libraryBook } from "../src/lib/open-library.server.ts";
import {
  selectAccount,
  saveSource,
  activateSource,
  sourceHeaders,
  getSources,
  webSource,
} from "../src/lib/discovery.ts";
import { matchesTopic } from "../src/lib/curriculum.ts";
import { reading } from "../src/lib/readings.ts";
import { directVideo } from "../src/lib/video-lesson.ts";
import {roadmapLibraryMatches} from "../src/lib/library-search.ts";
import {notificationStateMessage,notificationSupport} from "../src/lib/notification-support.ts";
for (const course of ["Film making", "Filmmaking", "Film-making"]) {
  const subject = "Understanding shot composition";
  const lesson = filmLesson(course, subject);
  assert.ok(directVideo(lesson.url));
  assert.match(lesson.article, /shot-composition/);
  assert.match(courseBook(course).url, /\.pdf$/);
  assert.ok(matchesTopic(subject, lesson.title));
}
assert.equal(filmLesson("Music", "composition"), undefined);
assert.equal(reading("Film making", { title: "Evaluation" }).pdf, "");
assert.equal(courseBook("Basket weaving"), undefined);
const db = new Map();
globalThis.localStorage = {
  getItem: (k) => db.get(k),
  setItem: (k, v) => db.set(k, v),
  removeItem: (k) => db.delete(k),
};
selectAccount("student");
saveSource("tavily", "sealed1");
saveSource("exa", "sealed2");
saveSource("youtube", "sealed3");
assert.deepEqual(sourceHeaders(), {
  "x-study-youtube": "sealed3",
  "x-study-exa": "sealed2",
  "x-study-tavily": "sealed1",
});
activateSource("tavily");
assert.equal(webSource(getSources()), "tavily");
saveSource("tavily");
assert.equal(webSource(getSources()), "exa");
activateSource("exa",false);
assert.equal(webSource(getSources()), undefined);
selectAccount("other");
assert.deepEqual(sourceHeaders(), {});
selectAccount("student");
activateSource("exa");
assert.equal(sourceHeaders()["x-study-exa"], "sealed2");
const hit = { title: "Film lighting", url: "https://example.org/lighting" };
for (const source of ["tavily", "brave", "serper", "exa", "firecrawl"]) {
  globalThis.fetch = async (url, init) => {
    assert.equal(init.redirect, "manual");
    assert.ok(!url.includes("sample-credential"));
    assert.ok(
      Object.values(init.headers).some((v) => v.includes("sample-credential")),
    );
    const result = {
      serper: { organic: [{ link: hit.url, title: hit.title }] },
      brave: { web: { results: [hit] } },
      firecrawl: { data: { web: [hit] } },
    };
    return Response.json(result[source] || { results: [hit] });
  };
  assert.deepEqual(
    await providerSearch(source, "sample-credential", "film lighting"),
    [hit],
  );
}
globalThis.fetch = async () =>
  Response.json({
    data: [
      {
        title: "Biology",
        url: "https://open.umn.edu/opentextbooks/textbooks/biology-2e",
        formats: [
          {
            type: "Online",
            price: { cents: 0 },
            url: "https://openstax.org/books/biology-2e/pages/1-introduction",
          },
        ],
      },
    ],
  });
assert.match((await libraryBook("Biology")).url, /openstax/);
assert.equal(await libraryBook("Plant physiology"), null);
const roadmaps=[
 {id:"physics",title:"Physics prep",plan:{phases:[{days:[{topics:[{title:"Newton's laws"}]}]}]}},
 {id:"python",title:"Python basics",plan:{phases:[{days:[{topics:[{title:"Classes and objects"}]}]}]}},
];
assert.deepEqual(roadmapLibraryMatches(roadmaps,"physics"),[roadmaps[0]]);
assert.deepEqual(roadmapLibraryMatches(roadmaps,"newton laws"),[roadmaps[0]]);
assert.deepEqual(roadmapLibraryMatches(roadmaps,"classes"),[roadmaps[1]]);
assert.equal(roadmapLibraryMatches(roadmaps,"quantum").length,0);
assert.equal(notificationSupport(undefined),"unsupported");
assert.equal(notificationSupport({permission:"granted"}),"granted");
assert.match(notificationStateMessage("denied"),/blocked/);
console.log(
  "Filmmaking, five search adapters, switching, account isolation and open books passed",
);
