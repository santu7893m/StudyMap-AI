import { libraryBook } from "./open-library.server";
import { openVideo, openArticle } from "./open-lessons.server";
import { isPaidOrUpsellHost } from "./url-validation";
import { accept, rank, type Level } from "./quality";
import { verify } from "./quality.server";
import { getRequest } from "@tanstack/react-start/server";
import { sealSource, openSource } from "./key-vault.server";
import { matchesTopic } from "./curriculum";
import { searchTerms } from "./study-audit";
import { directVideo } from "./video-lesson";

import { parallelSearch, providerSearch } from "./search-adapters.server";
import { sourceIds, type Source } from "./discovery";

type Hit = { title?: string; url?: string };
async function json(url: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    redirect: "manual",
    signal: AbortSignal.timeout(8500),
  });
  if (!res.ok) throw Error(String(res.status));
  return res.json() as Promise<any>;
}
async function webConnection(user: string) {
  const headers = getRequest().headers;
  const connections = await Promise.allSettled(
    sourceIds.flatMap((source) => {
      if (source === "youtube") return [];
      const token = headers.get("x-study-" + source);
      return token
        ? [openSource(user, source, token).then((key) => ({ source, key }))]
        : [];
    }),
  );
  if (!connections.length) return;
  const engines = connections.flatMap((r) =>
    r.status === "fulfilled" ? [r.value] : [],
  );
  if (!engines.length) throw Error("Invalid resource connections");
  return (query: string, domains: string[], exclude: string[] = []) =>
    parallelSearch(
      engines.map((e) =>
        providerSearch(e.source, e.key, query, domains, exclude),
      ),
    );
}
function google(key: string, params: Record<string, string>) {
  return json(
    "https://www.googleapis.com/youtube/v3/" +
      (params.q ? "search" : "videos") +
      "?" +
      new URLSearchParams(params),
    { headers: { "X-Goog-Api-Key": key } },
  );
}
export async function register(source: Source, user: string) {
  const key = getRequest().headers.get("x-study-key")?.trim();
  if (
    !key ||
    !(
      source === "google"
        ? /^[a-zA-Z0-9._~-]{12,512}:[a-zA-Z0-9_:-]{1,100}$/
        : /^[a-zA-Z0-9._~-]{12,512}$/
    ).test(key)
  )
    return { error: "Check the key format." };
  try {
    if (source === "youtube")
      await google(key, { part: "id", id: "aircAruvnKk" });
    else await providerSearch(source, key, "mathematics");
    return { token: await sealSource(user, source, key) };
  } catch (e) {
    return {
      error:
        e instanceof Error && e.message === "429"
          ? "Quota reached. Try again later."
          : "Could not connect. Check your key, service access and remaining quota.",
    };
  }
}
export async function discover(
  user: string,
  course: string,
  topic: string,
  wantVideo: boolean,
  wantSite: boolean,
  level: Level = "any",
  avoid: string[] = [],
  lookup = "",
  resourceLanguage = "English",
) {
  const headers = getRequest().headers;
  const key = async (source: Source) => {
    const token = headers.get("x-study-" + source);
    return token ? openSource(user, source, token) : undefined;
  };
  let invalidKey = false;
  const [youtube, engine] = await Promise.all([
    key("youtube").catch(() => {
      invalidKey = true;
      return undefined;
    }),
    webConnection(user).catch(() => {
      invalidKey = true;
      return undefined;
    }),
  ]);
  const focus = lookup.trim() || topic;
  const query =
    searchTerms(course, focus).slice(0, 335) +
    (/^english$/i.test(resourceLanguage) ? "" : " " + resourceLanguage) +
    (level === "any" ? "" : " " + level);
  const web = async (video: boolean): Promise<Hit[]> => {
    const q = query + (video ? " lesson" : " explanation examples");
    if (engine)
      return engine(
        q,
        video ? ["youtube.com"] : [],
        video ? [] : ["youtube.com", "youtu.be"],
      );
    return []; // Public catalog fallback only when no user search service was requested.
  };
  async function video() {
    if (!wantVideo) return null;
    if (youtube)
      try {
        const data = await google(youtube, {
          part: "snippet",
          type: "video",
          videoEmbeddable: "true",
          videoSyndicated: "true",
          safeSearch: "strict",
          maxResults: "6",
          q: query + " tutorial",
        });
        for (const hit of rank<any>(
          data.items ?? [],
          (h) => h.snippet?.title || "",
          level,
        )) {
          const v = directVideo(
            "https://www.youtube.com/watch?v=" + hit.id?.videoId,
            hit.snippet?.title,
          );
          if (v && accept(v, avoid) && matchesTopic(focus, v.title)) return v;
        }
      } catch (error) {
        if (!engine) throw error;
      }
    if (youtube && !engine) return null;
    const results = await web(true);
    for (const hit of rank(results, (h) => h.title || "", level).slice(0, 4)) {
      const v = directVideo(hit.url, hit.title);
      if (!v || !accept(v, avoid)) continue;
      try {
        const info = await json(
          "https://www.youtube.com/oembed?format=json&url=" +
            encodeURIComponent(v.url),
        );
        if (matchesTopic(focus, info.title))
          return { ...v, title: String(info.title) };
      } catch {}
    }
    return null;
  }
  async function site() {
    if (!wantSite) return null;
    for (const hit of rank(await web(false), (h) => h.title || "", level)) {
      try {
        const url = new URL(hit.url ?? "");
        if (
          url.protocol !== "https:" ||
          isPaidOrUpsellHost(url.href) ||
          url.username ||
          url.password ||
          url.pathname.length < 2 ||
          /youtube|youtu\.be|\/search|[?&]q=|\.pdf($|\?)/i.test(url.href)
        )
          continue;
        if (
          hit.title &&
          accept({ title: hit.title, url: url.href }, avoid) &&
          matchesTopic(focus, hit.title)
        )
          return { url: url.href, title: hit.title };
      } catch {}
    }
    return null;
  }
  // Only public provider results are eligible. Never cache account details,
  // free-form prompts, credentials, or links supplied by a learner.
  async function shared(
    kind: "video" | "article",
    find: () => Promise<{ title: string; url: string } | null>,
  ) {
    if (kind === "video" ? !wantVideo : !wantSite) return null;
    const cache = (globalThis as { caches?: { default?: Cache } }).caches
      ?.default;
    if (!cache) return find();
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(
        JSON.stringify([
          kind,
          focus,
          resourceLanguage,
          course.trim().toLowerCase(),
          topic.trim().toLowerCase(),
          level,
        ]),
      ),
    );
    const address = new URL(
      "/__lessons/" +
        Array.from(new Uint8Array(hash), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join(""),
      getRequest().url,
    ).href;
    try {
      const cached = await cache.match(address);
      if (cached) {
        const item = (await cached.json()) as { title: string; url: string };
        if (
          accept(item, avoid) &&
          matchesTopic(focus, item.title) &&
          matchesTopic(course, item.title)
        )
          return item;
      }
    } catch {}
    const item = await find();
    if (!item) return null;
    const url = new URL(item.url);
    const publicLink =
      kind === "video"
        ? !!directVideo(item.url)
        : !url.search &&
          /^(?:en\.wikipedia\.org|openstax\.org|developer\.mozilla\.org|docs\.python\.org)$/.test(
            url.hostname,
          );
    if (publicLink && (await verify(item.url)) === "available") {
      try {
        await cache.put(
          address,
          Response.json(item, {
            headers: { "Cache-Control": "public, max-age=86400" },
          }),
        );
      } catch {}
    }
    return item;
  }
  let failed = invalidKey;
  const [clip, article] = await Promise.allSettled([
    shared("video", async () => {
      const match = await video().catch(() => {
        if (youtube || engine) failed = true;
        return null;
      });
      if (match) return match;
      const clip = await openVideo(focus, avoid);
      return clip || (focus !== topic ? openVideo(topic, avoid) : null);
    }),
    shared("article", async () => {
      const match = await site().catch(() => {
        if (engine) failed = true;
        return null;
      });
      return match ?? openArticle(course, focus, avoid);
    }),
  ]);
  return {
    clip: clip.status === "fulfilled" ? clip.value : null,
    article: article.status === "fulfilled" ? article.value : null,
    failed:
      failed ||
      (!!(youtube || engine) &&
        ((wantVideo && clip.status === "rejected") ||
          (wantSite && !!engine && article.status === "rejected"))),
  };
}

export async function openBook(user: string, course: string, chapter: string) {
  const engine = await webConnection(user);
  if (course === chapter) {
    try {
      const book = await libraryBook(course);
      if (book) return book;
    } catch (error) {
      if (!engine) throw error;
    }
  }
  if (!engine) return null;
  const domains = [
    "openstax.org",
    "open.lib.umn.edu",
    "open.umn.edu",
    "opentextbc.ca",
    "openlibrary-repo.ecampusontario.ca",
    "openoregon.pressbooks.pub",
    "math.libretexts.org",
    "openbooks.lib.msu.edu",
  ];
  const result = await engine(
    searchTerms(course, chapter).slice(0, 230) + " open textbook filetype:pdf",
    domains,
  );
  for (const hit of result.slice(0, 5)) {
    if (!hit.url || !hit.title) continue;
    try {
      const url = new URL(hit.url);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.port ||
        !domains.includes(url.hostname) ||
        !url.pathname.toLowerCase().endsWith(".pdf")
      )
        continue;
      if (!matchesTopic(chapter, hit.title) && !matchesTopic(course, hit.title))
        continue;
      const res = await fetch(url.href, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(3500),
      });
      if (
        res.ok &&
        res.headers.get("content-type")?.includes("application/pdf")
      )
        return { url: url.href, title: String(hit.title) };
    } catch {}
  }
  return null;
}
