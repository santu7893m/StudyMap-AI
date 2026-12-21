import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getAtlasStatus } from "@/lib/roadmaps.functions";
import { explainReading, findVideo } from "@/lib/reading.functions";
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
        try {
          const { makePdf } = await import("@/lib/reading-pdf");
          const pdf = makePdf(name, items);
          pdf.save(name.replace(/[^a-z0-9_-]+/gi, "-").slice(0, 75) + ".pdf");
        } catch {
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
      {!books.length && (
        <p className="mb-3 text-sm text-muted-foreground">
          No verified textbook PDF for this chapter. The study guide includes
          every topic.
        </p>
      )}
      <Pdf
        items={items}
        name={course + " - " + name}
        label="Download chapter guide PDF"
      />
    </div>
  );
}
async function findArticle(topic: string) {
  const params = new URLSearchParams({
    origin: "*",
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: topic.slice(0, 130),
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
    .find((p) => p.extract && p.pageid > 0);
  if (!page) throw Error();
  return {
    site: "https://en.wikipedia.org/?curid=" + page.pageid,
    body: page.extract,
    title: page.title,
  };
}
export function TopicReading({
  course,
  topic,
  week,
  day,
}: {
  course: string;
  topic: Lesson;
  week: number;
  day: number;
}) {
  const [open, setOpen] = useState(false);
  const base = reading(course, topic, week, day);
  const selected = lessonVideo(
    course,
    topic.title,
    week,
    day,
    topic.cachedResources?.youtube,
  );
  const fetchVideo = useServerFn(findVideo);
  const extra = useQuery({
    queryKey: ["lesson-video", course, topic.title],
    enabled: !selected,
    retry: false,
    staleTime: 3600000,
    queryFn: () =>
      fetchVideo({
        data: {
          course: course.slice(0, 150),
          topic: topic.title.slice(0, 250),
        },
      }),
  });
  const clip = selected ?? directVideo(extra.data?.url, extra.data?.title);
  const check = useServerFn(getAtlasStatus);
  const status = useQuery({
    queryKey: ["atlas-status"],
    queryFn: () => check(),
    enabled: open,
    staleTime: 60000,
    retry: false,
  });
  const generate = useServerFn(explainReading);
  const ai = useQuery({
    queryKey: ["reading", course, topic.title, base.title],
    queryFn: () =>
      generate({
        data: {
          course: course.slice(0, 400),
          topic: (topic.title + " · " + base.title).slice(0, 500),
        },
      }),
    enabled: open && !!status.data?.configured,
    staleTime: Infinity,
    retry: false,
  });
  const article = useQuery({
    queryKey: ["reference", topic.title],
    queryFn: () => findArticle(topic.title),
    enabled: open && !base.site && !clip?.article,
    staleTime: Infinity,
    retry: false,
  });
  const site = clip?.article || base.site || article.data?.site;
  const item = {
    ...base,
    site: site || "",
    body: ai.data || base.body || article.data?.body || "",
  };
  return (
    <div className="mt-3 text-sm">
      <div className="grid gap-2 sm:grid-cols-2">
        {clip ? (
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
            {extra.isFetching
              ? "Checking video availability…"
              : "No matching video available yet."}
          </p>
        )}
        {site ? (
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
              {clip?.article && site.startsWith("https://en.wikipedia.org/wiki/")
                ? decodeURIComponent(site.split("/wiki/")[1]).replaceAll(
                    "_",
                    " ",
                  )
                : clip?.article
                  ? "How UMAP works"
                  : base.title}
            </span>
          </a>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={chip}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <FileText size={15} />
          {open ? "Close document" : "Read document"}
        </button>
      </div>
      {open && (
        <article className="mt-3 space-y-3 rounded-xl border p-4 leading-relaxed [overflow-wrap:anywhere]">
          <h5 className="text-base font-bold">{item.title}</h5>
          {ai.isFetching || article.isFetching ? (
            <p role="status">Preparing your reading…</p>
          ) : null}
          {item.body && <p className="whitespace-pre-line">{item.body}</p>}
          {ai.data ? (
            <p className="text-xs text-muted-foreground">
              AI study notes · Check important details against your textbook.
            </p>
          ) : article.data ? (
            <a
              href={site}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {article.data.title} · Wikipedia contributors, CC BY-SA
            </a>
          ) : null}
          {article.isError && (
            <p>No article found. Try again or use your course notes.</p>
          )}
          <p>
            <strong>Practice</strong> · {item.exercise}
          </p>
          {topic.chapters?.map((v, i) => (
            <p key={i}>{v}</p>
          ))}
          <div className="flex flex-wrap gap-2">
            <Pdf
              items={[
                {
                  ...item,
                  exercise: [item.exercise, ...(topic.chapters ?? [])].join(
                    "\n",
                  ),
                },
              ]}
              name={item.title}
              label="Topic PDF"
            />
            {item.doc && (
              <a
                className={chip}
                href={item.doc}
                target="_blank"
                rel="noreferrer"
              >
                Course notes PDF
              </a>
            )}
          </div>
        </article>
      )}
    </div>
  );
}
