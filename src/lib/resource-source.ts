/**
 * Classify a resource URL into a trust tier + short display label.
 * Rendered as a chip next to resource titles so users can judge the
 * source before clicking.
 */

export type SourceTone = "official" | "oer" | "community" | "video" | "generic";

export type SourceBadge = {
  /** Short label shown in the chip, e.g. "MDN", "OpenStax". */
  label: string;
  /** Trust tier — drives the chip color. */
  tone: SourceTone;
  /** Full hostname for the tooltip. */
  host: string;
};

const OFFICIAL: Record<string, string> = {
  "developer.mozilla.org": "MDN",
  "docs.python.org": "Python Docs",
  "python.org": "Python.org",
  "react.dev": "React Docs",
  "nodejs.org": "Node.js Docs",
  "www.postgresql.org": "PostgreSQL Docs",
  "postgresql.org": "PostgreSQL Docs",
  "kubernetes.io": "Kubernetes Docs",
  "docs.docker.com": "Docker Docs",
  "kernel.org": "kernel.org",
  "www.w3.org": "W3C",
  "w3.org": "W3C",
  "www.rust-lang.org": "Rust Docs",
  "doc.rust-lang.org": "Rust Docs",
  "go.dev": "Go Docs",
  "docs.oracle.com": "Oracle Docs",
  "learn.microsoft.com": "MS Learn",
  "docs.github.com": "GitHub Docs",
  "help.autodesk.com": "Autodesk Help",
  "knowledge.autodesk.com": "Autodesk KB",
};

const OER: Record<string, string> = {
  "openstax.org": "OpenStax",
  "ocw.mit.edu": "MIT OCW",
  "www.khanacademy.org": "Khan Academy",
  "khanacademy.org": "Khan Academy",
  "en.wikipedia.org": "Wikipedia",
  "wikipedia.org": "Wikipedia",
  "en.wikibooks.org": "Wikibooks",
  "www.freecodecamp.org": "freeCodeCamp",
  "freecodecamp.org": "freeCodeCamp",
  "cs50.harvard.edu": "CS50",
  "opencourselibrary.org": "OpenCourseLibrary",
};

const COMMUNITY: Record<string, string> = {
  "www.w3schools.com": "W3Schools",
  "w3schools.com": "W3Schools",
  "www.geeksforgeeks.org": "GeeksforGeeks",
  "geeksforgeeks.org": "GeeksforGeeks",
  "stackoverflow.com": "Stack Overflow",
  "dev.to": "DEV",
  "hackr.io": "hackr.io",
  "medium.com": "Medium",
};

function normalizeHost(url: string): string {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return h.startsWith("www.") ? h.slice(4) : h;
  } catch {
    return "";
  }
}

export function getSourceBadge(url: string | undefined | null): SourceBadge | null {
  if (!url) return null;
  const host = normalizeHost(url);
  if (!host) return null;

  if (host === "youtube.com" || host === "youtu.be" || host.endsWith(".youtube.com")) {
    return { label: "YouTube", tone: "video", host };
  }

  // exact + www-stripped lookup across tiers
  const lookup = (map: Record<string, string>) => map[host] ?? map[`www.${host}`];

  const off = lookup(OFFICIAL);
  if (off) return { label: off, tone: "official", host };

  const oer = lookup(OER);
  if (oer) return { label: oer, tone: "oer", host };

  const com = lookup(COMMUNITY);
  if (com) return { label: com, tone: "community", host };

  // docs.* subdomain heuristic → treat as official docs
  if (host.startsWith("docs.")) {
    return { label: host.replace(/^docs\./, "").split(".")[0] + " docs", tone: "official", host };
  }

  return { label: host, tone: "generic", host };
}

/**
 * Tailwind classes for the chip per tone. Kept as a tiny map so the caller
 * can inline it without importing extra styling utilities.
 */
export const sourceBadgeClass: Record<SourceTone, string> = {
  official: "bg-emerald-500/12 text-emerald-400 border border-emerald-500/25",
  oer: "bg-sky-500/12 text-sky-400 border border-sky-500/25",
  community: "bg-amber-500/12 text-amber-400 border border-amber-500/25",
  video: "bg-red-500/12 text-red-400 border border-red-500/25",
  generic: "bg-white/6 text-muted-foreground border border-white/10",
};
