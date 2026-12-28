const day = 86400000;
type Link = { title: string; url: string };
type Pair = { clip: Link | null; article: Link | null; failed: boolean };
export type Result = Link | Pair | null;
function safeLink(value: unknown) {
  if (value === null) return true;
  const link = value as Link;
  if (typeof link?.title !== "string" || typeof link.url !== "string")
    return false;
  const url = new URL(link.url);
  return (
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    !url.port &&
    !/[?&](?:key|token|signature|api_key)=/i.test(url.href)
  );
}
function valid(key: string, data: Result) {
  if (JSON.parse(key.slice("studymap:links:".length))[1] === "lesson") {
    if (!data || !("clip" in data)) return false;
    return (
      safeLink(data.article) &&
      safeLink(data.clip) &&
      (!data.clip ||
        /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(data.clip.url))
    );
  }
  return safeLink(data);
}
export function linkKey(owner: string, parts: unknown[]) {
  return "studymap:links:" + JSON.stringify([owner, ...parts]);
}
export function remember(key: string, data: Result) {
  try {
    if (!valid(key, data)) return;
    const long = data && (!("clip" in data) || data.clip || data.article);
    localStorage.setItem(
      key,
      JSON.stringify({ until: Date.now() + (long ? 30 * day : day), data }),
    );
  } catch {
    /* Storage is optional. Never retry with a provider key. */
  }
}
export function recalled<T extends Result>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const { until, data } = JSON.parse(raw);
    if (until > Date.now() && valid(key, data)) return data;
    localStorage.removeItem(key);
  } catch {}
}
export async function savedDocument(
  owner: string,
  id: string,
  generate: () => Promise<string | null>,
) {
  const key = "studymap:paper:" + JSON.stringify([owner, id]);
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
  } catch {}
  const text = await generate();
  if (text?.trim())
    try {
      sessionStorage.setItem(key, text);
    } catch {}
  return text;
}
