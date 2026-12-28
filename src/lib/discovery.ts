export const sourceIds = [
  "youtube",
  "tavily",
  "google",
  "brave",
  "exa",
  "serper",
  "firecrawl",
] as const;
export type Source = (typeof sourceIds)[number];
export const engines = {
  youtube: {
    name: "YouTube Data API",
    url: "https://console.cloud.google.com/apis/credentials",
  },
  tavily: { name: "Tavily", url: "https://app.tavily.com/" },
  google: {
    name: "Google Search",
    url: "https://developers.google.com/custom-search/v1/overview",
  },
  brave: {
    name: "Brave Search",
    url: "https://api-dashboard.search.brave.com/",
  },
  exa: { name: "Exa", url: "https://dashboard.exa.ai/" },
  serper: { name: "Serper", url: "https://serper.dev/" },
  firecrawl: { name: "Firecrawl", url: "https://www.firecrawl.dev/app" },
};
export function webSource(state: string) {
  return sourceIds.find(
    (s): s is Exclude<Source, "youtube"> =>
      s !== "youtube" && enabled(state, s),
  );
}
let revision = 0;
let owner: string | undefined;
let snapshot = "";
const listeners = new Set<() => void>();
export function subscribeSources(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const slot = (source: Source | "active") =>
  "studymap:discovery:" + owner + ":" + source;
function read(source: Source | "active") {
  try {
    return owner ? localStorage.getItem(slot(source)) : null;
  } catch {
    return null;
  }
}
export function getSources() {
  return snapshot;
}
export function enabled(state: string, source: Source) {
  return source === "youtube"
    ? state.includes("youtube")
    : state.split(":")[0].split(",").includes(source);
}
function refresh() {
  const ids = sourceIds.filter((s) => read(s));
  const active = ids.filter(
    (id) =>
      id !== "youtube" && (read("active") ?? "tavily").split(",").includes(id),
  );
  snapshot = ids.length
    ? (active.join(",") || "none") + ":" + ids.join(",") + ":" + ++revision
    : "";
  listeners.forEach((f) => f());
}
export function selectAccount(id?: string) {
  if (owner !== id) {
    owner = id;
    refresh();
  }
}
export function saveSource(source: Source, token?: string) {
  if (!owner) throw Error();
  if (token) {
    localStorage.setItem(slot(source), token);
    if (source !== "youtube") return activateSource(source);
  } else localStorage.removeItem(slot(source));
  refresh();
}
export function activateSource(source: Source, on = true) {
  if (source !== "youtube" && read(source)) {
    localStorage.setItem(
      slot("active"),
      sourceIds
        .filter(
          (id) =>
            id !== "youtube" && (id === source ? on : enabled(snapshot, id)),
        )
        .join(","),
    );
    refresh();
  }
}
export function sourceHeaders() {
  const headers: Record<string, string> = {};
  for (const engine of sourceIds) {
    if (!enabled(snapshot, engine)) continue;
    const token = read(engine);
    if (token) headers["x-study-" + engine] = token;
  }
  return headers;
}
if (typeof window !== "undefined")
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key.startsWith("studymap:discovery:")) refresh();
  });
