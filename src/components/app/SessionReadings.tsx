import { useSavedLinks } from "@/hooks/use-saved-links";
import { useRouteContext } from "@tanstack/react-router";
import { savedDocument } from "@/lib/reopen-cache";
import { courseBook, filmLesson } from "@/lib/course-library";
import { webSource } from "@/lib/discovery";
import { aiHeaders } from "@/lib/personal-ai";
import { useQuality } from "./Quality";
import type { Level } from "@/lib/quality";
import { Sources } from "./Sources";
import { TopicQuiz } from "./TopicQuiz";
import { subscribeSources, getSources } from "@/lib/discovery";
import { lessonSubject, matchesTopic } from "@/lib/curriculum";
import { useEffect, useRef, useSyncExternalStore, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";

import { explainReading, findVideo, findBook } from "@/lib/reading.functions";
import { directVideo, lessonVideo } from "@/lib/video-lesson";
import { Youtube } from "lucide-react";
import { reading, type Lesson, type Reading } from "@/lib/readings";
import { BookOpen, FileText, Globe, Download } from "lucide-react";
import { toast } from "sonner";
const chip =
  "inline-flex min-h-10 items-center gap-2 rounded-lg border border-teal-400/30 bg-teal-400/5 px-3 py-2 text-sm font-semibold text-teal-300 hover:bg-teal-400/15";
function Pdf({
  items,
  name,
  label,
}: {
  items: Reading[];
  name: string;
  label: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={chip}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const preview = window.open("about:blank", "_blank");
        if (preview) preview.opener = null;
        try {
          const { makePdf } = await import("@/lib/reading-pdf");
          const pdf = makePdf(name, items);
          if (preview && !preview.closed) {
            const url = URL.createObjectURL(pdf.output("blob"));
            preview.location.replace(url);
            window.setTimeout(() => URL.revokeObjectURL(url), 300000);
          } else if (!preview)
            pdf.save(name.replace(/[^a-z0-9_-]+/gi, "-").slice(0, 75) + ".pdf");
        } catch {
          preview?.close();
          toast.error("Could not create this PDF. Please retry.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Download size={15} />
      {busy ? "Preparing…" : label}
    </button>
  );
}
export function CourseReading({
  course,
  weeks,
}: {
  course: string;
  weeks: Lesson[][];
}) {
  const sources = useSyncExternalStore(subscribeSources, getSources, () => "");
  const known = courseBook(course);
  const lookup = useServerFn(findBook);
  const book = useSavedLinks(
    ["course-book", course],
    !!course && !known,
    (headers) =>
      lookup({
        headers,
        data: { course: course.slice(0, 150), topic: course.slice(0, 150) },
      }),
  );
  const match = known || book.data;
  const items = weeks.flatMap((topics, w) =>
    topics.map((t, d) => {
      const r = reading(course, t, w, d);
      const film = filmLesson(course, lessonSubject(course, t.title));
      return {
        ...r,
        site: film?.article || r.site,
        exercise: [r.exercise, ...(t.chapters ?? [])].join("\n"),
      };
    }),
  );
  return (
    <section className="rounded-2xl border border-teal-300/25 bg-teal-300/5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex items-center gap-2 text-sm font-semibold text-teal-200">
            <BookOpen size={18} /> Roadmap textbook
          </div>
          {match ? (
            <a
              className="mt-2 block text-lg font-semibold underline underline-offset-4 [overflow-wrap:anywhere]"
              href={match.url}
              target="_blank"
              rel="noreferrer"
            >
              {match.title}
              {/\.pdf(?:$|\?)/i.test(match.url) ? " · PDF" : ""}
            </a>
          ) : (
            <p role="status" className="mt-2 text-sm">
              {book.isFetching
                ? "Looking for an open textbook…"
                : book.isError
                  ? "Textbook search failed. Check your connection or search quota."
                  : "No matching open textbook found. The study guide covers all " +
                    items.length +
                    " topics."}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {!match && !book.isFetching && (
            <button type="button" className={chip} onClick={book.search}>
              {webSource(sources)
                ? "Search with my key"
                : "Retry free book search"}
            </button>
          )}
          {items.length > 0 && (
            <Pdf
              items={items}
              name={course + " - Complete study guide"}
              label="Full study guide PDF"
            />
          )}
          <Sources />
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-300">
        {webSource(sources)
          ? "Web search connected. Opening this plan uses no AI or search credits. Search and Replace use your connected service."
          : sources.includes("youtube")
            ? "YouTube connected. Only manual video searches and replacements use your key."
            : "MIT Learn and Wikipedia receive course and topic names for free lookups. Connect a search key for wider coverage."}
      </p>
    </section>
  );
}
export function ChapterReading({
  course,
  week,
  name,
  topics,
}: {
  course: string;
  week: number;
  name: string;
  topics: Lesson[];
}) {
  const items = topics.map((t, i) => {
    const r = reading(course, t, week, i);
    return { ...r, exercise: [r.exercise, ...(t.chapters ?? [])].join("\n") };
  });
  const books = Array.from(
    new Map(items.filter((r) => r.pdf).map((r) => [r.pdf, r])).values(),
  );
  const sources = useSyncExternalStore(subscribeSources, getSources, () => "");
  const lookup = useServerFn(findBook);
  const book = useSavedLinks(["book", course, name], false, (headers) =>
    lookup({
      headers,
      data: {
        course: course.slice(0, 150),
        topic: name.replace(/^Week \d+ · /i, "").slice(0, 250),
      },
    }),
  );
  if (book.data)
    books.push({ ...items[0], book: book.data.title, pdf: book.data.url });
  if (!items.length) return null;
  return (
    <div className="mt-3 rounded-xl border border-teal-500/25 bg-teal-500/5 p-4">
      <p className="mb-2 text-sm font-semibold text-teal-300">
        Chapter reading · {items.length} topics
      </p>
      {books.map((b) => (
        <a
          className="mb-3 flex items-center gap-2 text-sm font-medium underline underline-offset-4"
          key={b.pdf}
          href={b.pdf}
          target="_blank"
          rel="noreferrer"
        >
          <BookOpen size={17} className="shrink-0" />
          Textbook PDF · {b.book}
        </a>
      ))}
      {!books.length && !courseBook(course) && webSource(sources) && (
        <div className="mb-3">
          <button
            type="button"
            className={chip}
            disabled={book.isFetching}
            onClick={book.search}
          >
            {book.isFetching
              ? "Checking open libraries…"
              : "Find an open textbook PDF"}
          </button>
          {book.isError ? (
            <p>Check your search connection and try again.</p>
          ) : (
            book.isFetched &&
            !book.isFetching && <p>No matching open PDF found.</p>
          )}
        </div>
      )}
      <Pdf
        items={items}
        name={course + " - " + name}
        label="Open chapter guide PDF"
      />
    </div>
  );
}
async function findArticle(course: string, topic: string) {
  const params = new URLSearchParams({
    origin: "*",
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: (topic + " " + (course === topic ? "" : course)).slice(0, 160),
    gsrlimit: "3",
    prop: "extracts",
    exintro: "1",
    explaintext: "1",
    exsentences: "3",
  });
  const res = await fetch("https://en.wikipedia.org/w/api.php?" + params, {
    signal: AbortSignal.timeout(10000),
  });
  const pages = Object.values((await res.json()).query?.pages ?? {}) as {
    title: string;
    extract: string;
    index: number;
    pageid: number;
  }[];
  const page = pages
    .sort((a, b) => a.index - b.index)
    .find((p) => p.extract && p.pageid > 0 && matchesTopic(topic, p.title));
  if (!page) throw Error();
  return {
    site: "https://en.wikipedia.org/?curid=" + page.pageid,
    body: page.extract,
    title: page.title,
  };
}
export function TopicReading({
  roadmapId,
  topicId,
  preferredLanguage = "English",
  resourceLanguage = "English",
  level = "any",
  course,
  topic,
  week,
  day,
}: {
  course: string;
  topic: Lesson;
  roadmapId?: string | null;
  topicId: string;
  preferredLanguage?: string;
  resourceLanguage?: string;
  level?: Level;
  week: number;
  day: number;
}) {
  const [busy, setBusy] = useState(false);
  const saved = useRef<{ id: string; blob: Blob } | null>(null);
  const base = reading(course, topic, week, day);
  const subject = lessonSubject(course, topic.title);
  const sources = useSyncExternalStore(subscribeSources, getSources, () => "");
  const root = useRef<HTMLDivElement>(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === "undefined") {
      show(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          show(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  const candidate = lessonVideo(
    course,
    topic.title,
    week,
    day,
    topic.cachedResources?.youtube,
  );
  const legacy =
    /machine learning/i.test(course) &&
    /basic vocabulary|guided exercise|independent practice|project and review/i.test(
      topic.title,
    );
  const film = filmLesson(course, subject);
  const selected =
    film ??
    (candidate && (legacy || matchesTopic(subject, candidate.title))
      ? candidate
      : undefined);
  const fetchVideo = useServerFn(findVideo);
  const lookup =
    typeof topic.lookup === "string" ? topic.lookup.trim().slice(0, 100) : "";

  const uid = useRouteContext({ from: "/_authenticated" }).user.id;
  const extra = useSavedLinks(
    [
      "lesson",
      resourceLanguage,
      lookup,
      course,
      subject,
      level,
      !!selected,
      !!selected?.article,
    ],
    visible && (!selected || !selected.article),
    (headers) =>
      fetchVideo({
        headers,
        data: {
          course: course.slice(0, 150),
          topic: subject.slice(0, 250),
          level,
          lookup,
          resourceLanguage,
          video: !selected,
          site: !selected?.article,
        },
      }),
  );
  const rawClip =
    selected ?? directVideo(extra.data?.clip?.url, extra.data?.clip?.title);
  const video = useQuality(
    roadmapId || course,
    topicId,
    course,
    subject,
    level,
    visible,
    "video",
    rawClip,
  );
  const clip = video.item;
  const generate = useServerFn(explainReading);
  const article = useQuery({
    queryKey: ["reference", course, subject],
    queryFn: () => findArticle(course, subject),
    enabled:
      visible && !rawClip?.article && !extra.data?.article && !extra.isFetching,
    staleTime: Infinity,
    retry: false,
  });
  const rawSite =
    rawClip?.article ||
    extra.data?.article?.url ||
    article.data?.site ||
    base.site ||
    base.doc;
  const web = useQuality(
    roadmapId || course,
    topicId,
    course,
    subject,
    level,
    visible,
    "article",
    rawSite
      ? {
          url: rawSite,
          title:
            extra.data?.article?.title || article.data?.title || base.title,
        }
      : undefined,
  );
  const site = web.item?.url;
  const exact =
    legacy ||
    subject === course ||
    matchesTopic(subject, base.site.replaceAll("-", " "));
  const fallback =
    topic.chapters?.join("\n") ||
    "Explain " + subject + " and work through one example from your course.";

  async function readPaper() {
    if (busy) return;
    const tab = window.open("about:blank", "_blank");
    if (tab) {
      tab.opener = null;
      tab.document.title = "Preparing PDF";
      tab.document.body.textContent = "Preparing your study document…";
      tab.document.body.style.cssText =
        "text-align:center;padding:15vh 1rem;font:20px Georgia,serif;color:black;background:white";
    }
    setBusy(true);
    try {
      const id = JSON.stringify([
        roadmapId,
        topicId,
        course,
        subject,
        preferredLanguage,
      ]);
      let blob = saved.current?.id === id ? saved.current.blob : null;
      if (!blob) {
        const [{ topicPaper }, answer] = await Promise.all([
          import("@/lib/topic-paper"),
          savedDocument(uid, id, () =>
            generate({
              headers: aiHeaders(),
              data: {
                course: course.slice(0, 400),
                topic: subject.slice(0, 500),
                preferredLanguage,
              },
            }).catch(() => null),
          ),
        ]);
        const ai = answer?.trim();
        const wiki = site === article.data?.site ? article.data : undefined;
        const body =
          ai ||
          [
            wiki?.body || (exact ? base.body : "") || fallback,
            "## Practice",
            base.exercise,
          ].join("\n\n");
        if (!ai)
          toast.info(
            "AI unavailable. Opening a study guide. Check your AI connection and retry for a new document.",
          );
        blob = await topicPaper({
          course,
          title: subject,
          body,
          ai: !!ai,
          reference:
            site && !web.broken
              ? {
                  url: site,
                  title: wiki
                    ? wiki.title + " - Wikipedia contributors, CC BY-SA"
                    : web.item?.title || subject,
                }
              : undefined,
        });
        if (ai) saved.current = { id, blob };
      }
      const url = URL.createObjectURL(blob);
      if (tab && !tab.closed) tab.location.replace(url);
      else if (!tab) window.location.assign(url);
      window.setTimeout(() => URL.revokeObjectURL(url), 300000);
    } catch {
      tab?.close();
      toast.error(
        "Could not typeset this document. Retry to generate a fresh PDF.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div ref={root} className="mt-3 text-sm">
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="min-w-0">
          {video.broken ? (
            <p>Video no longer available</p>
          ) : clip ? (
            <a
              href={clip.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-w-0 items-center gap-3 rounded-xl border border-rose-400/25 bg-rose-400/5 p-3 hover:border-rose-300 focus-visible:ring-2"
            >
              <Youtube size={22} className="shrink-0 text-rose-400" />
              <span className="min-w-0">
                <span className="block font-semibold text-rose-300">
                  Watch on YouTube
                </span>
                <span className="block break-words">{clip.title}</span>
              </span>
            </a>
          ) : (
            <p className="text-muted-foreground py-2">
              {!visible || extra.isFetching
                ? "Checking video availability…"
                : extra.data?.failed || extra.isError
                  ? "Search unavailable. Check your search key or quota."
                  : sources
                    ? "No matching video found."
                    : "No matching public lecture. Connect YouTube or web search for more options."}
            </p>
          )}
          {video.tools}
        </div>
        <div className="min-w-0">
          {web.broken ? (
            <p>Reading no longer available</p>
          ) : site ? (
            <a
              className="flex min-w-0 items-center gap-3 rounded-xl border border-teal-400/25 bg-teal-400/5 p-3 hover:border-teal-300 focus-visible:ring-2"
              href={site}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Globe size={20} className="shrink-0 text-teal-300" />
              <span className="min-w-0 break-words">
                <span className="block font-semibold text-teal-300">
                  Read on {new URL(site).hostname.replace("www.", "")}
                </span>
                {site !== rawSite
                  ? web.item?.title
                  : rawClip?.article &&
                      site.startsWith("https://en.wikipedia.org/wiki/")
                    ? decodeURIComponent(site.split("/wiki/")[1]).replaceAll(
                        "_",
                        " ",
                      )
                    : rawClip?.article
                      ? film
                        ? subject
                        : "How UMAP works"
                      : extra.data?.article?.title ||
                        article.data?.title ||
                        (exact ? base.title : "Course reference")}
              </span>
            </a>
          ) : (
            <p className="py-2 text-muted-foreground">
              {article.isFetching || extra.isFetching
                ? "Looking for a reading…"
                : "Open the topic document below for notes and practice."}
            </p>
          )}
          {web.tools}
        </div>
      </div>
      {(!clip || !site || web.broken || video.broken) &&
        visible &&
        !extra.isFetching && (
          <div className="mt-2 flex gap-3">
            <Sources />
            <button
              type="button"
              className="underline"
              onClick={() => {
                extra.search();
                if (!sources && !site) void article.refetch();
              }}
            >
              {sources ? "Search with my key" : "Retry free lookup"}
            </button>
          </div>
        )}
      <TopicQuiz
        roadmapId={roadmapId}
        topicId={topicId}
        course={course}
        topic={subject}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={chip}

          disabled={busy}
          aria-busy={busy}
          onClick={readPaper}
        >
          <FileText size={15} />
          {busy ? "Preparing PDF…" : "Read document (PDF)"}
        </button>
        {base.doc && (
          <a className={chip} href={base.doc} target="_blank" rel="noreferrer">
            Course notes PDF
          </a>
        )}
      </div>
    </div>
  );
}
