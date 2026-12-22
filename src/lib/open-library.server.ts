type Entry = {
  title: string;
  url: string;
  formats?: { type: string; url: string; price?: { cents: number } }[];
};
function words(title: string) {
  return (
    title
      .toLowerCase()
      .normalize("NFKC")
      .match(/[\p{L}\p{N}+#]+/gu)
      ?.filter(
        (t) =>
          ![
            "a",
            "the",
            "introduction",
            "to",
            "introductory",
            "basics",
            "of",
            "for",
            "beginners",
            "and",
            "course",
            "fundamentals",
          ].includes(t),
      ) || []
  );
}
export async function libraryBook(course: string) {
  const terms = words(course);
  if (!terms.length) return null;
  const response = await fetch(
    "https://open.umn.edu/opentextbooks/textbooks.json?" +
      new URLSearchParams({ q: terms.join(" ") }),
    { redirect: "manual", signal: AbortSignal.timeout(5500) },
  );
  if (!response.ok) throw Error("Catalog unavailable");
  const { data } = (await response.json()) as { data: Entry[] };
  const candidates = data.filter(
    (b) =>
      typeof b.title === "string" &&
      terms.every((t) => words(b.title).includes(t)) &&
      /^https:\/\/open\.umn\.edu\/opentextbooks\/textbooks\/[\w-]+$/.test(
        b.url,
      ),
  );
  const book = candidates.sort(
    (a, b) => words(a.title).length - words(b.title).length,
  )[0];
  if (!book) return null;
  const formats = book.formats?.filter(
    (f) =>
      f.price?.cents === 0 &&
      /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//i.test(f.url) &&
      !/[?&](?:key|token|signature|q)=|\/search\b/i.test(f.url),
  );
  const direct =
    formats?.find((f) => f.type === "PDF" && /\.pdf$/i.test(f.url)) ||
    formats?.find((f) => f.type === "Online");
  return { title: book.title, url: direct?.url || book.url };
}
