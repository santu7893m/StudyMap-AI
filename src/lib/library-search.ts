export type LibraryPlan = {
  title?: string;
  plan?: unknown;
};

function collectText(value: unknown, output: string[] = []): string[] {
  if (typeof value === "string") {
    output.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectText(item, output);
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (
        key !== "resources" &&
        (typeof item === "string" ||
          typeof item === "number" ||
          Array.isArray(item) ||
          (item && typeof item === "object"))
      ) {
        collectText(item, output);
      }
    }
  }
  return output;
}

export function roadmapLibraryMatches<T extends LibraryPlan>(
  roadmaps: readonly T[],
  query: string,
) {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!terms.length) return [...roadmaps];

  return roadmaps.filter((roadmap) => {
    const searchable = collectText({
      title: roadmap.title,
      plan: roadmap.plan,
    })
      .join(" ")
      .toLowerCase();
    return terms.every((term) => searchable.includes(term));
  });
}
