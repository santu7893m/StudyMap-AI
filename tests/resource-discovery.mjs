import assert from "node:assert/strict";
import { createServer } from "vite";

const providerKeys = [
  "TAVILY_API_KEY",
  "FIRECRAWL_API_KEY",
  "SERPER_API_KEY",
  "EXA_API_KEY",
];
const previousKeys = new Map(providerKeys.map((key) => [key, process.env[key]]));
for (const key of providerKeys) delete process.env[key];

const server = await createServer({
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true },
  appType: "custom",
});

try {
  const {
    pickBestDocs,
    pickBestYoutube,
    searchTextbookDocs,
    searchTopicResources,
  } = await server.ssrLoadModule("/src/lib/resources.server.ts");

  const broadVideo = {
    url: "https://www.youtube.com/watch?v=aaaaaaaaaaa",
    title: "Khan Academy — Complete Biology Course",
  };
  const topicVideo = {
    url: "https://www.youtube.com/watch?v=bbbbbbbbbbb",
    title: "Photosynthesis explained — Khan Academy",
  };
  assert.equal(pickBestYoutube([broadVideo], "Photosynthesis"), null);
  assert.equal(
    pickBestYoutube([broadVideo, topicVideo], "Photosynthesis")?.url,
    topicVideo.url,
  );

  const searchPage = {
    url: "https://en.wikipedia.org/wiki/Special:Search?search=Photosynthesis",
    title: "Photosynthesis",
  };
  const broadArticle = {
    url: "https://openstax.org/books/biology-2e/pages/introduction",
    title: "Biology textbook introduction",
  };
  const topicArticle = {
    url: "https://openstax.org/books/biology-2e/pages/photosynthesis",
    title: "Photosynthesis: Light-dependent reactions",
  };
  assert.equal(pickBestDocs([searchPage], "Photosynthesis"), null);
  assert.equal(pickBestDocs([broadArticle], "Photosynthesis"), null);
  assert.equal(
    pickBestDocs([topicArticle], "Photosynthesis")?.url,
    topicArticle.url,
  );

  assert.deepEqual(
    await searchTopicResources("Photosynthesis", "Biology"),
    { youtube: null, docs: null },
  );
  assert.deepEqual(await searchTextbookDocs("Biology"), { docs: null });
  console.log("Topic relevance, direct links, and honest no-provider results passed");
} finally {
  await server.close();
  for (const [key, value] of previousKeys) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}
