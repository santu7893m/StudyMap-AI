import {Adaptive} from "./Adaptive"
import {TopicReading, ChapterReading, CourseReading} from "./Readings";

import {AddReview} from "./Reviews";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  Youtube,
  Book,
  FileText,
  RotateCw,
  Loader2,
  Search,
  ExternalLink,
  Sigma,
  Copy,
  Flag,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { reportBrokenResource } from "@/lib/resources.functions";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { Checkbox } from "@/components/ui/checkbox";
import { normalizePlan } from "@/lib/normalize-plan";
import {
  useTextbookResource,
  useTopicResources,
  type FetchState,
  type TopicResources,
} from "@/hooks/use-resource-fetch";
import type { DocsResource, YoutubeResource } from "@/lib/url-validation";
import { getSourceBadge, sourceBadgeClass } from "@/lib/resource-source";
import { logResourceClick } from "@/lib/resource-clicks.functions";
import { DocReader } from "@/components/app/DocReader";
import { topicKey } from "./roadmap-progress";

function FormulaMd({ children }: { children: string }) {
  return (
    <div className="[&_p]:m-0">
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
function ensureMath(s: string): string {
  const t = (s ?? "").trim();
  if (!t) return t;
  if (t.includes("$")) return s;
  return `$$${t}$$`;
}

function FormulaePanel({ formulae }: { formulae: PlanFormula[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  if (!formulae?.length) return null;
  const filtered = q.trim()
    ? formulae.filter((f) =>
        `${f.name ?? ""} ${f.topic ?? ""} ${f.formula ?? ""} ${f.whenToUse ?? ""}`
          .toLowerCase()
          .includes(q.toLowerCase()),
      )
    : formulae;

  return (
    <div className="rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/8 via-surface/40 to-secondary/8 p-5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 text-left"
        aria-expanded={open}
      >
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
            <Sigma className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-primary font-semibold">
              Formulae Vault
            </div>
            <h3 className="font-display font-bold text-lg leading-tight">
              {formulae.length} exhaustive formulae · with symbol tables
            </h3>
          </div>
        </div>
        <span className="text-xs text-muted-foreground font-mono">{open ? "Hide" : "Open"}</span>
      </button>

      {open && (
        <div className="mt-4 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search formulae, topics, symbols…"
              className="w-full rounded-lg border border-border bg-surface/60 pl-9 pr-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {filtered.map((f, i) => (
              <FormulaTile key={i} f={f} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function FormulaTile({ f }: { f: PlanFormula }) {
  const [copied, setCopied] = useState(false);
  const raw = (f.formula ?? "").replace(/^\${1,2}|\${1,2}$/g, "").trim();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* noop */
    }
  };
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface/50 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {f.topic && (
            <div className="text-[10px] uppercase tracking-wider text-primary font-semibold">
              {f.topic}
            </div>
          )}
          {f.name && <div className="font-semibold text-sm">{f.name}</div>}
        </div>
        {raw && (
          <button
            type="button"
            onClick={copy}
            className="shrink-0 inline-flex items-center gap-1 rounded border border-border bg-surface/60 px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-primary hover:border-primary/40"
          >
            <Copy className="h-3 w-3" /> {copied ? "Copied" : "LaTeX"}
          </button>
        )}
      </div>
      {f.formula && (
        <div className="rounded-lg bg-primary/8 border border-primary/20 px-2 py-2 text-center overflow-x-auto text-sm">
          <FormulaMd>{ensureMath(f.formula)}</FormulaMd>
        </div>
      )}
      {f.terms && f.terms.length > 0 && (
        <ul className="space-y-0.5 text-xs">
          {f.terms.map((t, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-1.5">
              <span className="rounded bg-surface/70 border border-border px-1 font-mono text-[11px]">
                <FormulaMd>{ensureMath(t.symbol ?? "")}</FormulaMd>
              </span>
              <span className="text-foreground/90">{t.meaning}</span>
              {t.unit && <span className="text-[10px] text-muted-foreground">[{t.unit}]</span>}
            </li>
          ))}
        </ul>
      )}
      {f.whenToUse && (
        <div className="text-xs text-foreground/80">
          <span className="text-[10px] uppercase tracking-wider text-secondary font-semibold mr-1">
            When
          </span>
          {f.whenToUse}
        </div>
      )}
      {f.commonMistakes && (
        <div className="rounded border border-destructive/25 bg-destructive/5 px-2 py-1 text-[11px] text-foreground/90">
          <span className="text-[10px] uppercase tracking-wider text-destructive font-semibold mr-1">
            Trap
          </span>
          {f.commonMistakes}
        </div>
      )}
    </div>
  );
}



/** Fire-and-forget click telemetry — never throws, never awaited by the UI. */
function trackResourceClick(args: {
  url: string;
  kind: "video" | "doc" | "textbook";
  roadmapId?: string | null;
  topicId?: string | null;
  topicTitle?: string | null;
}) {
  try {
    const host = new URL(args.url).hostname.replace(/^www\./, "").toLowerCase();
    if (!host) return;
    const badge = getSourceBadge(args.url);
    void logResourceClick({
      data: {
        url: args.url,
        host,
        kind: args.kind,
        tone: badge?.tone ?? null,
        label: badge?.label ?? null,
        roadmapId: args.roadmapId ?? null,
        topicId: args.topicId ?? null,
        topicTitle: args.topicTitle ?? null,
      },
    }).catch(() => {});
  } catch {
    /* noop */
  }
}


type CachedResources = {
  youtube: YoutubeResource | null;
  docs: DocsResource | null;
  fallbackLinks?: { youtubeSearchUrl: string; googleSearchUrl: string };
  prefetched?: boolean;
};
type Topic = {
  title: string;
  difficulty?: "easy" | "medium" | "hard";
  chapters?: string[];
  cachedResources?: CachedResources | null;
};
type Day = { day: number; label?: string; estimatedHours?: number; topics?: Topic[] };
type Phase = { name: string; estimatedDays?: number; days?: Day[] };
type CachedTextbookDocs =
  | DocsResource
  | {
      docs: DocsResource | null;
      fallbackLinks?: { youtubeSearchUrl: string; googleSearchUrl: string };
      prefetched?: boolean;
    };
type PrimaryTextbook = {
  title?: string;
  author?: string;
  why?: string;
  query?: string;
  url?: string;
  cachedDocs?: CachedTextbookDocs | null;
};
export type PlanFormula = {
  topic?: string;
  name?: string;
  formula?: string;
  terms?: { symbol?: string; meaning?: string; unit?: string }[];
  whenToUse?: string;
  derivation?: string;
  commonMistakes?: string;
};
export type Plan = {
  title?: string;
  summary?: string;
  phases?: Phase[];
  primaryTextbook?: PrimaryTextbook;
  formulae?: PlanFormula[];
};

function diffColor(d?: string) {
  if (d === "easy") return "bg-success/15 text-success";
  if (d === "hard") return "bg-destructive/15 text-destructive";
  return "bg-warning/15 text-warning";
}

function ResourceSkeleton({ label }: { label: string }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-md border border-border bg-surface/40 px-2 py-1.5 text-xs text-muted-foreground">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
      <span>Finding verified {label}…</span>
    </div>
  );
}

function ResourceUnavailable({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border bg-surface/30 px-2 py-1.5 text-xs text-muted-foreground">
      <span>Resource not found — try searching on YouTube.</span>
      <button
        onClick={onRetry}
        className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
        type="button"
        aria-label={`Retry ${label}`}
      >
        <RotateCw className="h-3 w-3" /> Retry
      </button>
    </div>
  );
}

function FallbackSearchLinks({
  links,
  onRetry,
}: {
  links: { youtubeSearchUrl: string; googleSearchUrl: string };
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border bg-surface/30 px-2 py-2 text-xs">
      <span className="text-muted-foreground">No verified pick right now — search directly:</span>
      <a
        href={links.youtubeSearchUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-1 font-medium text-primary hover:bg-primary/20"
      >
        <Youtube className="h-3 w-3 text-[#FF0000]" /> Search YouTube
        <ExternalLink className="h-3 w-3" />
      </a>
      <a
        href={links.googleSearchUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded bg-secondary/10 px-2 py-1 font-medium text-secondary hover:bg-secondary/20"
      >
        <Search className="h-3 w-3" /> Search Google
        <ExternalLink className="h-3 w-3" />
      </a>
      <button
        onClick={onRetry}
        type="button"
        className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
        aria-label="Retry"
      >
        <RotateCw className="h-3 w-3" /> Retry
      </button>
    </div>
  );
}

function ResourceLink({
  kind,
  r,
  roadmapId,
  topicId,
  topicTitle,
  videoUrl,
  videoTitle,
  docUrl,
  docTitle,
}: {
  kind: "video" | "doc";
  r: YoutubeResource | DocsResource;
  roadmapId?: string | null;
  topicId?: string | null;
  topicTitle: string;
  videoUrl?: string;
  videoTitle?: string;
  docUrl?: string;
  docTitle?: string;
}) {
  const isVideo = kind === "video";
  const badgeClass = isVideo ? "bg-primary/10 text-primary" : "bg-secondary/10 text-secondary";
  const badgeLabel = isVideo ? "YouTube · Tracked" : "Docs · Tracked";
  const Icon = isVideo ? Youtube : FileText;
  const iconClass = isVideo ? "text-[#FF0000]" : "text-secondary";
  const subline = isVideo ? (r as YoutubeResource).channel : (r as DocsResource).source;
  const source = getSourceBadge(r.url);
  // Skip the source chip for videos — the "YouTube · Tracked" pill already
  // conveys that. Show it for docs so users see MDN/OpenStax/Wikipedia etc.
  const sourceChip =
    !isVideo && source ? (
      <span
        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${sourceBadgeClass[source.tone]}`}
        title={source.host}
      >
        {source.label}
      </span>
    ) : null;


  if (!roadmapId || !topicId) {
    // Fallback: without a topic context we can't open the Hub. Link out.
    return (
      <a
        href={r.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          trackResourceClick({
            url: r.url,
            kind,
            roadmapId,
            topicId,
            topicTitle,
          })
        }
        className="group inline-flex w-full items-start gap-2 rounded-md border border-border bg-surface/60 px-2 py-1.5 text-left text-xs hover:border-primary/50 transition"
      >
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded ${badgeClass} px-1.5 py-0.5 text-[10px] font-semibold uppercase`}
            >
              {badgeLabel}
            </span>
            {sourceChip}
            <span className="font-medium">{r.title}</span>

          </span>
          {subline && (
            <span className="mt-0.5 block text-[11px] text-muted-foreground">{subline}</span>
          )}
        </span>
      </a>
    );
  }

  return (
    <Link
      to="/learn/$roadmapId/$topicId"
      params={{ roadmapId, topicId }}
      search={{
        videoUrl: videoUrl || undefined,
        videoTitle: videoTitle || undefined,
        docUrl: docUrl || undefined,
        docTitle: docTitle || undefined,
        topicTitle,
        tab: isVideo ? "video" : "notes",
      }}
      onClick={() =>
        trackResourceClick({
          url: r.url,
          kind,
          roadmapId,
          topicId,
          topicTitle,
        })
      }
      className="group inline-flex w-full items-start gap-2 rounded-md border border-border bg-surface/60 px-2 py-1.5 text-left text-xs hover:border-primary/50 hover:text-primary transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      aria-label={`Open ${r.title} in Learning Hub`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded ${badgeClass} px-1.5 py-0.5 text-[10px] font-semibold uppercase`}
          >
            {badgeLabel}
          </span>
          {sourceChip}
          <span className="font-medium">{r.title}</span>

        </span>
        {subline && (
          <span className="mt-0.5 block text-[11px] text-muted-foreground">{subline}</span>
        )}
      </span>
    </Link>
  );
}

function ReportBrokenButton(props: {
  url: string;
  kind: "topic" | "textbook";
  topic?: string;
  courseContext?: string;
  courseName?: string;
  onReported?: () => void;
}) {
  const call = useServerFn(reportBrokenResource);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  return (
    <button
      type="button"
      disabled={state !== "idle"}
      onClick={async () => {
        setState("sending");
        try {
          await call({ data: {
            url: props.url,
            kind: props.kind,
            topic: props.topic,
            courseContext: props.courseContext,
            courseName: props.courseName,
          } });
          setState("done");
          props.onReported?.();
        } catch {
          setState("idle");
        }
      }}
      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition"
      title="Report broken or paid link — we'll find a better one"
    >
      <Flag className="h-3 w-3" />
      {state === "done" ? "Thanks — refreshing" : state === "sending" ? "Reporting…" : "Report"}
    </button>
  );
}

function TopicResourceRow({
  state,
  retry,
  roadmapId,
  topicId,
  topicTitle,
  topic,
  courseContext,
}: {
  state: FetchState<TopicResources>;
  retry: () => void;
  roadmapId?: string | null;
  topicId?: string | null;
  topicTitle: string;
  topic: string;
  courseContext: string;
}) {
  if (state.status === "idle" || state.status === "loading") {
    return (
      <div className="mt-3 flex flex-col gap-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Resources
        </div>
        <ResourceSkeleton label="YouTube tutorial" />
        <ResourceSkeleton label="documentation" />
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className="mt-3 flex flex-col gap-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Resources
        </div>
        <ResourceUnavailable label="resources" onRetry={retry} />
      </div>
    );
  }
  const { youtube, docs, fallbackLinks } = state.data;
  if (!youtube && !docs) {
    return (
      <div className="mt-3 flex flex-col gap-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Resources
        </div>
        {fallbackLinks ? (
          <FallbackSearchLinks links={fallbackLinks} onRetry={retry} />
        ) : (
          <ResourceUnavailable label="resources" onRetry={retry} />
        )}
      </div>
    );
  }
  const videoUrl = youtube?.url;
  const videoTitle = youtube?.title;
  const docUrl = docs?.url;
  const docTitle = docs?.title;
  return (
    <div className="mt-3 flex flex-col gap-1.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Resources
      </div>
      {youtube ? (
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <ResourceLink
              kind="video"
              r={youtube}
              roadmapId={roadmapId}
              topicId={topicId}
              topicTitle={topicTitle}
              videoUrl={videoUrl}
              videoTitle={videoTitle}
              docUrl={docUrl}
              docTitle={docTitle}
            />
          </div>
          <ReportBrokenButton
            url={youtube.url}
            kind="topic"
            topic={topic}
            courseContext={courseContext}
            onReported={retry}
          />
        </div>
      ) : fallbackLinks ? (
        <a
          href={fallbackLinks.youtubeSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border bg-surface/30 px-2 py-1.5 text-xs text-primary hover:bg-surface/50"
        >
          <Youtube className="h-3 w-3 text-[#FF0000]" /> Search YouTube for this topic
          <ExternalLink className="h-3 w-3" />
        </a>
      ) : (
        <ResourceUnavailable label="YouTube tutorial" onRetry={retry} />
      )}
      {docs ? (
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <ResourceLink
              kind="doc"
              r={docs}
              roadmapId={roadmapId}
              topicId={topicId}
              topicTitle={topicTitle}
              videoUrl={videoUrl}
              videoTitle={videoTitle}
              docUrl={docUrl}
              docTitle={docTitle}
            />
          </div>
          <ReportBrokenButton
            url={docs.url}
            kind="topic"
            topic={topic}
            courseContext={courseContext}
            onReported={retry}
          />
        </div>
      ) : fallbackLinks ? (
        <a
          href={fallbackLinks.googleSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border bg-surface/30 px-2 py-1.5 text-xs text-secondary hover:bg-surface/50"
        >
          <Search className="h-3 w-3" /> Search Google for docs
          <ExternalLink className="h-3 w-3" />
        </a>
      ) : (
        <ResourceUnavailable label="documentation" onRetry={retry} />
      )}
    </div>
  );
}

function TopicResources({
  topic,
  courseContext,
  cached,
  roadmapId,
  topicId,
  topicTitle,
}: {
  topic: string;
  courseContext: string;
  cached?: CachedResources | null;
  roadmapId?: string | null;
  topicId?: string | null;
  topicTitle: string;
}) {
  const { state, retry } = useTopicResources(
    topic,
    courseContext,
    cached,
    !!roadmapId,
    roadmapId,
    topicId,
  );
  const requestResources = () => {
    if (
      roadmapId &&
      !window.confirm("Searching may use your connected search-provider quota. Continue?")
    )
      return;
    retry();
  };
  return (
    <TopicResourceRow
      state={state}
      retry={requestResources}
      roadmapId={roadmapId}
      topicId={topicId}
      topicTitle={topicTitle}
      topic={topic}
      courseContext={courseContext}
    />
  );
}

function TextbookCard({
  textbook,
  courseContext,
  roadmapId,
}: {
  textbook: PrimaryTextbook;
  courseContext: string;
  roadmapId?: string | null;
}) {
  const lookupName = textbook.query || textbook.title || courseContext;
  const { state, retry } = useTextbookResource(
    lookupName,
    textbook.cachedDocs ?? null,
    !!roadmapId,
  );
  const requestBook = () => {
    if (
      roadmapId &&
      !window.confirm("Searching may use your connected search-provider quota. Continue?")
    )
      return;
    retry();
  };
  const [open, setOpen] = useState(false);

  const link = state.status === "success" ? state.data.docs : null;
  const fallback = state.status === "success" ? state.data.fallbackLinks : undefined;

  return (
    <div className="group block rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-surface/40 to-secondary/10 p-5 transition">
      <div className="flex items-start gap-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <Book className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] uppercase tracking-wider text-primary font-semibold">
            Recommended primary resource
          </div>
          <h3 className="font-display text-lg font-bold mt-0.5 group-hover:text-primary transition">
            {textbook.title}
          </h3>
          {textbook.author && (
            <p className="text-xs text-muted-foreground mt-0.5">by {textbook.author}</p>
          )}
          {textbook.why && <p className="text-sm mt-2 text-foreground/85">{textbook.why}</p>}
        </div>
      </div>
      <div className="mt-3">
        {state.status === "loading" || state.status === "idle" ? (
          <ResourceSkeleton label="official link" />
        ) : link ? (
          <>
            {(() => {
              const src = getSourceBadge(link.url);
              return (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      trackResourceClick({
                        url: link.url,
                        kind: "textbook",
                        roadmapId,
                        topicId: null,
                        topicTitle: textbook.title,
                      });
                      setOpen(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    aria-label={`Read ${link.title} with time tracking`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{link.title}</span>
                    <span className="text-[10px] font-normal text-muted-foreground">· {link.source}</span>
                  </button>
                  {src && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${sourceBadgeClass[src.tone]}`}
                      title={src.host}
                    >
                      {src.label}
                    </span>
                  )}
                  <ReportBrokenButton
                    url={link.url}
                    kind="textbook"
                    courseName={lookupName}
                    onReported={requestBook}
                  />
                </div>
              );
            })()}
            <DocReader
              open={open}
              onOpenChange={setOpen}
              url={link.url}
              title={link.title}
              roadmapId={roadmapId}
            />
          </>

        ) : fallback ? (
          <FallbackSearchLinks links={fallback} onRetry={requestBook} />
        ) : (
          <ResourceUnavailable label="official link" onRetry={requestBook} />
        )}
      </div>
    </div>
  );
}

export function RoadmapTimeline({created,input,
  plan: rawPlan,
  progress,
  onToggle,
  courseContext,
  roadmapId,
}: {
  plan: Plan; created?:string; input?:unknown;
  progress: Record<string, boolean>;
  onToggle: (key: string, val: boolean) => void;
  courseContext: string;
  roadmapId?: string | null;
}) {
  const plan = useMemo(() => normalizePlan(rawPlan) as Plan, [rawPlan]);
  useEffect(()=>{
const id=window.location.hash.slice(1)
if(!id.startsWith("topic-"))return
const frame=requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:"center"}))
return ()=>cancelAnimationFrame(frame)
},[roadmapId])
const phases = plan.phases ?? [];
const difficulty=(input as {level?:string})?.level
const level=difficulty==="beginner"||difficulty==="intermediate"||difficulty==="advanced"?difficulty:"any"


  return (
    <div className="space-y-10">


      

      {roadmapId&&created&&<Adaptive id={roadmapId} created={created} input={input} plan={plan} progress={progress}/>}
      {roadmapId&&<CourseReading roadmapId={roadmapId} course={courseContext} weeks={phases.map(phase=>(phase.days??[]).flatMap(day=>day.topics??[]))}/>}
      {plan.formulae && plan.formulae.length > 0 && <FormulaePanel formulae={plan.formulae} />}



      <div className="relative pl-0 sm:pl-8">
        <div className="hidden sm:block absolute left-2 top-2 bottom-2 w-px bg-gradient-to-b from-primary/60 via-violet/40 to-transparent" />
        {phases.map((phase, pi) => (
          <motion.section
            key={pi}
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.4 }}
            className="relative mb-10"
          >
            <span className="absolute -left-[30px] top-2 hidden sm:grid h-3.5 w-3.5 place-items-center rounded-full bg-gradient-primary shadow-glow">
              <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />
            </span>
            <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{phase.name}</h2><ChapterReading course={courseContext} name={phase.name} week={pi} topics={(phase.days??[]).flatMap(d=>d.topics??[])}/>
            {phase.estimatedDays && (
              <p className="text-xs text-muted-foreground mt-0.5">~{phase.estimatedDays} days</p>
            )}

            <div className="mt-4 space-y-3">
              {phase.days?.map((day, di) => {
                const dayTotal = day.topics?.length ?? 0;
                const dayDone =
                  day.topics?.reduce(
                    (acc, _, ti) => acc + (progress[topicKey(pi, di, ti)] ? 1 : 0),
                    0,
                  ) ?? 0;
                const dayPct = dayTotal ? Math.round((dayDone / dayTotal) * 100) : 0;
                const dayComplete = dayTotal > 0 && dayDone === dayTotal;
                return (
                  <div key={di} className="glass rounded-xl p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h3
                        className={`font-display text-base font-semibold tracking-tight ${dayComplete ? "text-success" : ""}`}
                      >
                        {day.label ?? `Day ${day.day}`}
                        {dayComplete && <Check className="inline h-4 w-4 ml-1.5 -mt-0.5" />}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono shrink-0">
                        <span>
                          {dayDone}/{dayTotal}
                        </span>
                        {day.estimatedHours && <span>· {day.estimatedHours}h</span>}
                      </div>
                    </div>
                    {dayTotal > 0 && (
                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface/60">
                        <motion.div
                          className={`h-full ${dayComplete ? "bg-success" : "bg-primary/70"}`}
                          initial={false}
                          animate={{ width: `${dayPct}%` }}
                          transition={{ type: "spring", stiffness: 120, damping: 20 }}
                        />
                      </div>
                    )}
                    <div className="mt-3 space-y-2">
                      {day.topics?.map((topic, ti) => {
                        const key = topicKey(pi, di, ti);
                        const done = !!progress[key];
                        return (
                          <motion.div
                            key={ti} id={"topic-"+key}
                            layout
                            animate={{ opacity: done ? 0.75 : 1 }}
                            className={`scroll-mt-32 target:ring-2 target:ring-teal-300 relative overflow-hidden rounded-lg border p-3 pl-4 transition-colors ${
                              done
                                ? "border-success/40 bg-success/10"
                                : "border-border bg-surface/30 hover:border-primary/40"
                            }`}
                          >
                            <span
                              className={`absolute left-0 top-0 h-full w-1 transition-colors ${done ? "bg-success" : "bg-transparent"}`}
                              aria-hidden
                            />
                            <div className="flex items-start gap-3">
                              <motion.div
                                animate={done ? { scale: [1, 1.25, 1] } : { scale: 1 }}
                                transition={{ duration: 0.3 }}
                                className="mt-0.5"
                              >
                                <Checkbox
                                  checked={done}
                                  onCheckedChange={(v) => onToggle(key, v === true)}
                                  aria-label={`Mark "${topic.title}" complete`}
                                  className="h-5 w-5 data-[state=checked]:bg-success data-[state=checked]:border-success data-[state=checked]:text-success-foreground"
                                />
                              </motion.div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4
                                    className={`font-display text-[15px] font-semibold leading-snug tracking-tight transition-all ${done ? "line-through text-muted-foreground" : ""}`}
                                  >
                                    {topic.title}
                                  </h4>
                                  {roadmapId&&<AddReview topicId={key} roadmapId={roadmapId} title={topic.title}/>}
                                  {topic.difficulty && (
                                    <span
                                      className={`text-[10px] uppercase tracking-wider rounded px-1.5 py-0.5 font-medium ${diffColor(topic.difficulty)}`}
                                    >
                                      {topic.difficulty}
                                    </span>
                                  )}
                                </div>
                                {topic.chapters && topic.chapters.length > 0 && (
                                  <ul
                                    className={`mt-2 text-xs space-y-0.5 ${done ? "text-muted-foreground/60" : "text-muted-foreground"}`}
                                  >
                                    {topic.chapters.map((c, i) => (
                                      <li key={i}>📖 {c}</li>
                                    ))}
                                  </ul>
                                )}
                                <TopicReading preferredLanguage={(input as {preferredLanguage?:string})?.preferredLanguage} resourceLanguage={(input as {resourceLanguage?:string})?.resourceLanguage} roadmapId={roadmapId} topicId={key} level={level} course={courseContext} topic={topic} week={pi} day={di}/>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.section>
        ))}
      </div>
    </div>
  );
}
