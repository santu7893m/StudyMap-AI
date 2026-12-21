type RawResource = Record<string, unknown>;

export type SafeResource = {
  type: string;
  title: string;
  source?: string;
  url: string;
  query: string;
  why?: string;
  role: "primary" | "backup";
};

const TRUSTED_HOSTS = new Set([
  "docs.python.org",
  "developer.mozilla.org",
  "react.dev",
  "nextjs.org",
  "www.geeksforgeeks.org",
  "geeksforgeeks.org",
  "www.freecodecamp.org",
  "freecodecamp.org",
  "www.w3schools.com",
  "w3schools.com",
  "realpython.com",
  "www.tutorialspoint.com",
  "tutorialspoint.com",
  "www.khanacademy.org",
  "khanacademy.org",
  "ocw.mit.edu",
  "nptel.ac.in",
  "cp-algorithms.com",
  "en.wikipedia.org",
  "docs.oracle.com",
  "learn.microsoft.com",
  "kubernetes.io",
  "pytorch.org",
  "www.tensorflow.org",
  "tensorflow.org",
  "scikit-learn.org",
  "roadmap.sh",
  "www.coursera.org",
  "coursera.org",
  "www.edx.org",
  "edx.org",
]);

const TRUSTED_YOUTUBE_HANDLES = new Set([
  "@freecodecamp",
  "@traversymedia",
  "@coreyms",
  "@sentdex",
  "@3blue1brown",
  "@khanacademy",
  "@physicswallah",
  "@unacademy",
  "@codewithharry",
  "@apnacollegeofficial",
  "@thecodingtrain",
  "@thenetninja",
  "@academind",
  "@fireship",
  "@programmingwithmosh",
  "@techwithtim",
  "@gatesmashers",
]);

const CURATED_FALLBACKS: Array<{
  match: RegExp;
  resources: Omit<SafeResource, "role" | "query">[];
}> = [
  {
    match: /python|variable|data\s*type|list|tuple|dictionary|loop|function/i,
    resources: [
      {
        type: "doc",
        title: "Python Official Tutorial",
        source: "Python.org",
        url: "https://docs.python.org/3/tutorial/",
        why: "Official, stable reference for Python fundamentals and syntax.",
      },
      {
        type: "article",
        title: "W3Schools Python Tutorial",
        source: "W3Schools",
        url: "https://www.w3schools.com/python/",
        why: "Beginner-friendly backup with quick examples and exercises.",
      },
    ],
  },
  {
    match: /react|hook|component|state|effect|jsx/i,
    resources: [
      {
        type: "doc",
        title: "React Hooks Reference",
        source: "React.dev",
        url: "https://react.dev/reference/react/hooks",
        why: "Official React documentation that stays current and reliable.",
      },
      {
        type: "doc",
        title: "Learn React",
        source: "React.dev",
        url: "https://react.dev/learn",
        why: "Structured official lessons for applying React concepts in practice.",
      },
    ],
  },
  {
    match: /newton|motion|force|physics|mechanics/i,
    resources: [
      {
        type: "course",
        title: "Newton's Laws of Motion",
        source: "Khan Academy",
        url: "https://www.khanacademy.org/science/physics/forces-newtons-laws/newtons-laws-of-motion",
        why: "Clear evergreen explanations and practice for Newtonian mechanics.",
      },
      {
        type: "article",
        title: "Newton's Laws of Motion",
        source: "Wikipedia",
        url: "https://en.wikipedia.org/wiki/Newton%27s_laws_of_motion",
        why: "Stable backup overview with definitions, examples, and context.",
      },
    ],
  },
  {
    match: /javascript|dom|html|css|web\s*development/i,
    resources: [
      {
        type: "doc",
        title: "MDN Web Docs Learn Web Development",
        source: "MDN",
        url: "https://developer.mozilla.org/en-US/docs/Learn_web_development",
        why: "Authoritative, stable documentation for web fundamentals.",
      },
      {
        type: "course",
        title: "freeCodeCamp Learn",
        source: "freeCodeCamp",
        url: "https://www.freecodecamp.org/learn",
        why: "Interactive free curriculum with durable lessons and projects.",
      },
    ],
  },
  {
    match: /algorithm|data\s*structure|graph|tree|dynamic\s*programming/i,
    resources: [
      {
        type: "article",
        title: "CP-Algorithms",
        source: "CP-Algorithms",
        url: "https://cp-algorithms.com/",
        why: "Reliable reference for algorithms with concise explanations.",
      },
      {
        type: "article",
        title: "GeeksforGeeks Data Structures",
        source: "GeeksforGeeks",
        url: "https://www.geeksforgeeks.org/data-structures/",
        why: "Broad backup coverage with examples and common interview patterns.",
      },
    ],
  },
];

const GENERAL_FALLBACKS: Omit<SafeResource, "role" | "query">[] = [
  {
    type: "course",
    title: "freeCodeCamp Learn",
    source: "freeCodeCamp",
    url: "https://www.freecodecamp.org/learn",
    why: "Stable free learning platform with long-lived lessons and projects.",
  },
  {
    type: "course",
    title: "Khan Academy",
    source: "Khan Academy",
    url: "https://www.khanacademy.org/",
    why: "Trusted educational platform with durable topic explanations.",
  },
];

function isSearchOrPlaceholder(value: string) {
  const lowered = value.toLowerCase();
  return (
    !/^https:\/\//i.test(value) ||
    lowered.includes("site:") ||
    lowered.includes("search_query=") ||
    lowered.includes("/results?") ||
    lowered.includes("google.com/search") ||
    lowered.includes("example.com") ||
    lowered.includes("placeholder")
  );
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== "string" || isSearchOrPlaceholder(value)) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^m\./, "www.");
    if (host === "youtu.be") return null;
    if (host === "youtube.com" || host === "www.youtube.com") {
      const firstSegment = decodeURIComponent(
        url.pathname.split("/").filter(Boolean)[0] ?? "",
      ).toLowerCase();
      if (TRUSTED_YOUTUBE_HANDLES.has(firstSegment)) return url.toString();
      return null;
    }
    return TRUSTED_HOSTS.has(host) ? url.toString() : null;
  } catch {
    return null;
  }
}

function normalizeOne(raw: RawResource): SafeResource | null {
  const url = safeUrl(raw.url ?? raw.link ?? raw.href ?? raw.query);
  if (!url) return null;
  return {
    type: typeof raw.type === "string" ? raw.type : "link",
    title:
      typeof raw.title === "string"
        ? raw.title
        : typeof raw.name === "string"
          ? raw.name
          : "Resource",
    source: typeof raw.source === "string" ? raw.source : undefined,
    url,
    query: url,
    why:
      typeof raw.why === "string"
        ? raw.why
        : typeof raw.description === "string"
          ? raw.description
          : typeof raw.reason === "string"
            ? raw.reason
            : undefined,
    role: raw.role === "backup" ? "backup" : "primary",
  };
}

function fallbackResources(topicTitle: string, contextText: string) {
  const text = `${topicTitle} ${contextText}`;
  return (
    CURATED_FALLBACKS.find((entry) => entry.match.test(text))?.resources ?? GENERAL_FALLBACKS
  ).map(
    (resource, index) =>
      ({
        ...resource,
        query: resource.url,
        role: index === 0 ? "primary" : "backup",
      }) as SafeResource,
  );
}

export function normalizeResourcesForTopic(
  rawResources: unknown[],
  topicTitle: string,
  contextText = "",
): SafeResource[] {
  const seen = new Set<string>();
  const safe = rawResources
    .filter((resource): resource is RawResource => !!resource && typeof resource === "object")
    .map(normalizeOne)
    .filter((resource): resource is SafeResource => !!resource)
    .filter((resource) => {
      if (seen.has(resource.url)) return false;
      seen.add(resource.url);
      return true;
    });

  for (const fallback of fallbackResources(topicTitle, contextText)) {
    if (safe.length >= 2) break;
    if (!seen.has(fallback.url)) {
      safe.push(fallback);
      seen.add(fallback.url);
    }
  }

  return safe.slice(0, 2).map((resource, index) => ({
    ...resource,
    role: index === 0 ? "primary" : "backup",
  }));
}
