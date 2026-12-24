import { matchesTopic } from "./curriculum.ts";
import { accept } from "./quality.ts";
import { directVideo } from "./video-lesson.ts";

export function searchFocus(topic: string) {
  return (
    topic
      .normalize("NFKC")
      .replace(
        /^(?:understanding|mastering|introduction to|intro to|learning|exploring|how to|getting started with|basics of|fundamentals of|overview of|practice|review)\s+/i,
        "",
      )
      .replace(
        /\s+(?:fundamentals|basics|for beginners|examples|exercises)$/i,
        "",
      )
      .split(/[:·|]|\s[-–—]\s/)[0]
      .trim()
      .slice(0, 140) || topic.slice(0, 140)
  );
}
async function read(url: string) {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "StudyMapAI/1.0 (https://github.com/santu7893m/StudyMap-AI)",
    },
    signal: AbortSignal.timeout(4800),
    redirect: "manual",
  });
  if (!res.ok) throw Error("Catalog unavailable");
  return res.json() as Promise<any>;
}
export async function openVideo(topic: string, avoid: string[]) {
  const focus = searchFocus(topic);
  const result = await read(
    "https://api.learn.mit.edu/api/v1/learning_resources_search/?" +
      new URLSearchParams({ resource_type: "video", limit: "12", q: focus }),
  );
  const seen = new Set<string>();
  for (const row of result.results ?? []) {
    if (
      typeof row.title !== "string" ||
      !matchesTopic(focus, row.title) ||
      /audio only/i.test(row.title)
    )
      continue;
    if (!/^[\w-]{11}$/.test(row.readable_id) || seen.has(row.readable_id))
      continue;
    const clip = directVideo(
      "https://www.youtube.com/watch?v=" + row.readable_id,
      row.title,
    );
    if (!clip || !accept(clip, avoid)) continue;
    seen.add(row.readable_id);
    try {
      const info = await read(
        "https://www.youtube.com/oembed?format=json&url=" +
          encodeURIComponent(clip.url),
      );
      if (typeof info.title === "string" && matchesTopic(focus, info.title))
        return { ...clip, title: info.title };
    } catch {}
    if (seen.size >= 2) break;
  }
  return null;
}
export async function openArticle(
  course: string,
  topic: string,
  avoid: string[],
) {
  const focus = searchFocus(topic);
  const queries = [
    focus,
    focus.split(/\s+(?:and|or|with|in|for)\s+/i)[0],
    searchFocus(course),
  ];
  for (const q of new Set(queries)) {
    if (!q.trim()) continue;
    try {
      const result = await read(
        "https://en.wikipedia.org/w/rest.php/v1/search/page?" +
          new URLSearchParams({ q, limit: "6" }),
      );
      const candidates = (result.pages ?? []).filter(
        (p: any) =>
          typeof p.title === "string" &&
          p.key &&
          !/disambiguation|may refer to/i.test(
            p.title + " " + p.description + " " + p.excerpt,
          ) &&
          matchesTopic(q, p.title),
      );
      const relevant =
        candidates.find(
          (p: any) => p.title.toLowerCase() === q.toLowerCase(),
        ) ??
        candidates.find((p: any) =>
          matchesTopic(course, p.title + " " + p.description + " " + p.excerpt),
        ) ??
        candidates[0];
      if (!relevant) continue;
      const item = {
        title:
          (q !== focus && q === queries[2] ? "Course overview · " : "") +
          relevant.title,
        url:
          "https://en.wikipedia.org/wiki/" + encodeURIComponent(relevant.key),
      };
      if (accept(item, avoid)) return item;
    } catch {}
  }
  return null;
}
