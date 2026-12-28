// URL validators for fetched resource links.
// Rules straight from the resource-linking spec (Part 4).

const HOMEPAGE_DOMAINS = new Set([
  "freecodecamp.org",
  "www.freecodecamp.org",
  "khanacademy.org",
  "www.khanacademy.org",
  "youtube.com",
  "www.youtube.com",
  "youtu.be",
  "reddit.com",
  "www.reddit.com",
  "twitter.com",
  "x.com",
  "www.twitter.com",
  "www.x.com",
]);

// Social/short-form sources never surfaced as a resource (no Instagram reels, etc.).
const BLOCKED_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
  "tiktok.com",
  "www.tiktok.com",
  "facebook.com",
  "www.facebook.com",
  "fb.com",
  "www.fb.com",
  "pinterest.com",
  "www.pinterest.com",
  "snapchat.com",
  "www.snapchat.com",
  "threads.net",
  "www.threads.net",
  "quora.com",
  "www.quora.com",
]);

/** Hosts strongly preferred when ranking docs/articles. Stored without www.
 *  Only hosts that (a) serve free content and (b) either allow iframing OR
 *  render cleanly through our /api/public/frame-proxy. Sites that hard-block
 *  framing via X-Frame-Options: DENY *and* fail through the proxy are moved
 *  to PENALIZED_DOC_HOSTS. */
export const TRUSTED_DOC_HOSTS = new Set<string>([
  "developer.mozilla.org",
  "mdn.io",
  "react.dev",
  "vuejs.org",
  "svelte.dev",
  "angular.dev",
  "nextjs.org",
  "docs.python.org",
  "go.dev",
  "rust-lang.org",
  "doc.rust-lang.org",
  "kotlinlang.org",
  "swift.org",
  "docs.oracle.com",
  "tensorflow.org",
  "pytorch.org",
  "scikit-learn.org",
  "numpy.org",
  "pandas.pydata.org",
  "matplotlib.org",
  "seaborn.pydata.org",
  "w3schools.com",
  "tutorialspoint.com",
  "freecodecamp.org",
  "khanacademy.org",
  "openstax.org",
  "ocw.mit.edu",
  "cs50.harvard.edu",
  "britannica.com",
  "arxiv.org",
  "ncert.nic.in",
  "wikipedia.org",
  "en.wikipedia.org",
  "simple.wikipedia.org",
  "wikibooks.org",
  "en.wikibooks.org",
  // India-specific trusted hosts
  "geeksforgeeks.org",
  "nptel.ac.in",
  "ncert.nic.in",
  "cp-algorithms.com",
]);

/** Iframe-friendly hosts get an extra ranking boost — they render inside
 *  the in-app reader without "refused to connect". */
export const IFRAME_FRIENDLY_HOSTS = new Set<string>([
  "en.wikipedia.org",
  "wikipedia.org",
  "simple.wikipedia.org",
  "en.wikibooks.org",
  "wikibooks.org",
  "openstax.org",
  "tutorialspoint.com",
  "w3schools.com",
  "docs.python.org",
  "numpy.org",
  "pandas.pydata.org",
  "matplotlib.org",
  "seaborn.pydata.org",
  "scikit-learn.org",
]);

/** Hosts deprioritized in docs ranking — either low-signal aggregators
 *  behind paywalls, or sites that hard-block iframing and don't proxy well
 *  (StackOverflow, Medium all send X-Frame-Options: DENY).
 *  NOTE: GeeksforGeeks is now trusted (moved to TRUSTED_DOC_HOSTS) as it is
 *  widely used by Indian students and serves free content. */
export const PENALIZED_DOC_HOSTS = new Set<string>([
  "medium.com",
  "dev.to",
  "hashnode.com",
  "hashnode.dev",
  "linkedin.com",
  "answers.yahoo.com",
  "ehow.com",
  "slideshare.net",
  "stackoverflow.com",
  "quora.com",
  "reddit.com",
  "github.com",
]);

/** Paid, upsell-heavy, or gated-content hosts. Hard-rejected in ranking so
 *  we never surface a link that leads to a signup / paywall. */
export const PAID_OR_UPSELL_HOSTS = new Set<string>([
  "coursera.org",
  "udemy.com",
  "udacity.com",
  "pluralsight.com",
  "datacamp.com",
  "educative.io",
  "brilliant.org",
  "skillshare.com",
  "oreilly.com",
  "learning.oreilly.com",
  "packtpub.com",
  "codecademy.com",
  "scribd.com",
  "chegg.com",
  "coursehero.com",
  "byjus.com",
  "vedantu.com",
  "toppr.com",
  "unacademy.com",
  "simplilearn.com",
  "greatlearning.com",
  "mygreatlearning.com",
  "upgrad.com",
  "edureka.co",
  "intellipaat.com",
  // Paid course marketplaces that live on otherwise-trusted domains.
  "market.tutorialspoint.com",
  "premium.tutorialspoint.com",
  "shop.tutorialspoint.com",
]);

/** Free open-textbook hosts — the ONLY hosts allowed for the whole-roadmap
 *  textbook link. These serve full-length free books/courses. */
export const FREE_TEXTBOOK_HOSTS = new Set<string>([
  "openstax.org",
  "en.wikibooks.org",
  "wikibooks.org",
  "ocw.mit.edu",
  "ncert.nic.in",
  "libretexts.org",
  "saylor.org",
  "oercommons.org",
  "open.umn.edu",
  "gutenberg.org",
  "doc.rust-lang.org",
  "docs.python.org",
]);

/** True if the URL's host (or any parent) is a paid / upsell resource. */
export function isPaidOrUpsellHost(rawUrl: string | undefined | null): boolean {
  if (!rawUrl) return false;
  const u = safeUrl(rawUrl);
  if (!u) return false;
  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  const path = u.pathname.toLowerCase();
  if (PAID_OR_UPSELL_HOSTS.has(host)) return true;
  // LinkedIn Learning specifically (linkedin.com is not paid overall).
  if (host.endsWith("linkedin.com") && path.startsWith("/learning")) {
    return true;
  }
  // Tutorialspoint keeps free tutorials at the root but sells paid courses
  // under /market/, /premium/, /courses/, and *.asp course pages.
  if ((host === "tutorialspoint.com" || host.endsWith(".tutorialspoint.com")) &&
      (path.startsWith("/market") || path.startsWith("/premium") ||
       path.startsWith("/courses") || path.endsWith(".asp"))) {
    return true;
  }
  for (const h of PAID_OR_UPSELL_HOSTS) {
    if (host.endsWith(`.${h}`)) return true;
  }
  return false;
}

/** True if the URL points to a real free-textbook host. */
export function isFreeTextbookHost(rawUrl: string | undefined | null): boolean {
  if (!rawUrl) return false;
  const u = safeUrl(rawUrl);
  if (!u) return false;
  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  if (FREE_TEXTBOOK_HOSTS.has(host)) return true;
  for (const h of FREE_TEXTBOOK_HOSTS) {
    if (host.endsWith(`.${h}`)) return true;
  }
  return false;
}

/** Trusted YouTube channels (lowercase substrings checked in title+description). */
export const TRUSTED_YT_CHANNELS = [
  // International trusted channels
  "3blue1brown",
  "khan academy",
  "freecodecamp",
  "mit opencourseware",
  "mit ocw",
  "crashcourse",
  "veritasium",
  "the organic chemistry tutor",
  "professor leonard",
  "computerphile",
  "numberphile",
  "fireship",
  "the coding train",
  "stanford online",
  "harvardx",
  "edx",
  "coursera",
  "two minute papers",
  "ben eater",
  "andrej karpathy",
  // India-specific trusted channels (high-quality free education)
  "physics wallah",
  "nptel",
  "code with harry",
  "apna college",
  "gate smashers",
  "gate smasher",
  "traversy media",
  "sentdex",
  "corey schafer",
];

export type YoutubeResource = {
  url: string;
  title: string;
  channel?: string;
  duration?: string;
};

export type DocsResource = {
  url: string;
  title: string;
  source: string;
  free?: boolean;
};

function safeUrl(u: string): URL | null {
  try {
    return new URL(u);
  } catch {
    return null;
  }
}

export function isSearchResultUrl(rawUrl: string): boolean {
  const u = safeUrl(rawUrl);
  if (!u) return false;
  const path = u.pathname.toLowerCase();
  if (/(?:^|\/)(?:search|special:search)(?:\/|$)/.test(path)) return true;
  return [...u.searchParams.keys()].some((key) =>
    ["q", "search", "query"].includes(key.toLowerCase()),
  );
}

/** Validate a YouTube video URL: must be /watch?v=<11 chars>, not a channel/playlist. */
export function isValidYoutubeVideoUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const u = safeUrl(rawUrl);
  if (!u) return false;
  const host = u.hostname.toLowerCase();
  if (host !== "www.youtube.com" && host !== "youtube.com" && host !== "m.youtube.com")
    return false;
  // ban channel/playlist/handle URLs
  const path = u.pathname;
  if (/^\/(channel|c|user|playlist)\b/i.test(path)) return false;
  if (/^\/@/.test(path)) return false;
  if (path !== "/watch") return false;
  const v = u.searchParams.get("v");
  if (!v || v.length !== 11) return false;
  // 11-char video ids are URL-safe base64 chars
  if (!/^[A-Za-z0-9_-]{11}$/.test(v)) return false;
  return true;
}

/** Validate a docs/article URL: must have a real path, not a homepage. */
export function isValidDocsUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const u = safeUrl(rawUrl);
  if (!u) return false;
  if (u.protocol !== "https:") return false;
  const host = u.hostname.toLowerCase();
  if (HOMEPAGE_DOMAINS.has(host)) return false;
  if (BLOCKED_HOSTS.has(host)) return false;
  if (isSearchResultUrl(u.href)) return false;
  const path = u.pathname.replace(/\/+$/, "");
  if (!path || path === "" || path === "/") return false;
  if (path.length < 2) return false;
  return true;
}

/** Normalize hostname → "Site Name" fallback when source is missing. */
export function siteFromUrl(rawUrl: string): string {
  const u = safeUrl(rawUrl);
  if (!u) return "";
  return u.hostname.replace(/^www\./, "");
}
