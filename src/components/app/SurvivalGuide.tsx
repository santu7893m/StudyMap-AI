import {AddReview} from "./Reviews"
import {TopicReading, ChapterReading} from "./Readings";
import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  Flame,
  Target,
  Zap,
  FileQuestion,
  BookOpen,
  XCircle,
  Clock,
  Youtube,
  FileText,
  RotateCw,
  Loader2,
  Search,
  ExternalLink,
  Sigma,
  Copy,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import {
  useTopicResources,
  type FetchState,
  type TopicResources,
} from "@/hooks/use-resource-fetch";
import type { DocsResource, YoutubeResource } from "@/lib/url-validation";
import { YoutubeStudyPlayer } from "@/components/app/YoutubeStudyPlayer";
import { DocReader } from "@/components/app/DocReader";
import { survivalProgressStats } from "./survival-progress";

function MD({ children, className }: { children: string; className?: string }) {
  return (
    <div className={`markdown-content ${className ?? ""}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
        {children}
      </ReactMarkdown>
    </div>
  );
}

/**
 * Guarantee a formula string is wrapped in KaTeX math delimiters.
 * If the AI returned a bare formula like "F = ma" without $...$, wrap it
 * in $$...$$ so KaTeX renders it instead of showing plain text.
 */
function ensureMath(s: string): string {
  const t = s.trim();
  if (!t) return t;
  if (t.includes("$")) return s;
  return `$$${t}$$`;
}

export type SurvivalPlan = {
  kind: "survival";
  title?: string;
  subject?: string;
  daysLeft?: number;
  hoursAvailable?: number;
  highPriorityTopics?: {
    topic: string;
    reason?: string;
    studyTimeMin?: number;
    focus?: string;
    priority?: "must" | "important" | "good";
    cachedResources?: {
      youtube: YoutubeResource | null;
      docs: DocsResource | null;
      fallbackLinks?: { youtubeSearchUrl: string; googleSearchUrl: string };
      prefetched?: boolean;
    } | null;
  }[];

  revisionCards?: {
    topic: string;
    keyPoints?: string[];
    formula?: string;
    likelyQuestion?: string;
    modelAnswer?: string;
  }[];
  expectedQuestions?: {
    question: string;
    type?: "short" | "long" | "numerical" | "mcq";
    marks?: number;
    likelihood?: "very_likely" | "likely" | "possible";
    answerFramework?: string[];
    choices?: string[];
    answer?: number;
    explanation?: string;
    modelAnswer?: string;
  }[];
  theoryMustKnows?: {
    term: string;
    definition?: string;
    analogy?: string;
    mnemonic?: string;
  }[];
  whatToSkip?: { topic: string; reason?: string }[];
  schedule?: {
    time?: string;
    activity?: string;
    durationMin?: number;
    kind?: "study" | "break" | "revision";
  }[];
  formulae?: {
    topic?: string;
    name?: string;
    formula?: string;
    terms?: { symbol?: string; meaning?: string; unit?: string }[];
    whenToUse?: string;
    derivation?: string;
    commonMistakes?: string;
  }[];
};

const SECTIONS = [
  { id: "priority", label: "Priority Topics", icon: Target },
  { id: "cards", label: "Revision Cards", icon: Zap },
  { id: "questions", label: "Expected Questions", icon: FileQuestion },
  { id: "formulae", label: "Formulae", icon: Sigma },
  { id: "theory", label: "Theory Must-Knows", icon: BookOpen },
  { id: "skip", label: "What to Skip", icon: XCircle },
  { id: "schedule", label: "Schedule", icon: Clock },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

function priorityPill(p?: string) {
  if (p === "must") return "bg-destructive/15 text-destructive border-destructive/30";
  if (p === "important") return "bg-warning/15 text-warning border-warning/30";
  return "bg-success/15 text-success border-success/30";
}
function priorityLabel(p?: string) {
  if (p === "must") return "MUST STUDY";
  if (p === "important") return "IMPORTANT";
  return "GOOD TO KNOW";
}
function likelihoodPill(l?: string) {
  if (l === "very_likely") return "bg-destructive/15 text-destructive border-destructive/30";
  if (l === "likely") return "bg-warning/15 text-warning border-warning/30";
  return "bg-success/15 text-success border-success/30";
}
function likelihoodLabel(l?: string) {
  if (l === "very_likely") return "Very likely";
  if (l === "likely") return "Likely";
  return "Possible";
}

function SkelRow({ label }: { label: string }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-md border border-border bg-surface/40 px-2 py-1.5 text-xs text-muted-foreground">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
      <span>Finding verified {label}…</span>
    </div>
  );
}

function Unavailable({ label, onRetry }: { label: string; onRetry: () => void }) {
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

function FallbackLinks({
  links,
  onRetry,
}: {
  links: { youtubeSearchUrl: string; googleSearchUrl: string };
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border bg-surface/30 px-2 py-2 text-xs">
      <span className="text-muted-foreground">No verified pick — search directly:</span>
      <a
        href={links.youtubeSearchUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-1 font-medium text-primary hover:bg-primary/20"
      >
        <Youtube className="h-3 w-3 text-[#FF0000]" /> YouTube <ExternalLink className="h-3 w-3" />
      </a>
      <a
        href={links.googleSearchUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded bg-secondary/10 px-2 py-1 font-medium text-secondary hover:bg-secondary/20"
      >
        <Search className="h-3 w-3" /> Google <ExternalLink className="h-3 w-3" />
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

function YtLink({
  r,
  roadmapId,
  topicId,
}: {
  r: YoutubeResource;
  roadmapId?: string | null;
  topicId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group inline-flex w-full items-start gap-2 rounded-md border border-border bg-surface/60 px-2 py-1.5 text-left text-xs hover:border-primary/50 hover:text-primary transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        aria-label={`Watch ${r.title} with time tracking`}
      >
        <Youtube className="mt-0.5 h-4 w-4 shrink-0 text-[#FF0000]" />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">
              YouTube · Tracked
            </span>
            <span className="font-medium">{r.title}</span>
          </span>
          {r.channel && (
            <span className="mt-0.5 block text-[11px] text-muted-foreground">{r.channel}</span>
          )}
        </span>
      </button>
      <YoutubeStudyPlayer
        open={open}
        onOpenChange={setOpen}
        url={r.url}
        title={r.title}
        roadmapId={roadmapId}
        topicId={topicId}
      />
    </>
  );
}

function DocLink({
  r,
  roadmapId,
  topicId,
}: {
  r: DocsResource;
  roadmapId?: string | null;
  topicId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group inline-flex w-full items-start gap-2 rounded-md border border-border bg-surface/60 px-2 py-1.5 text-left text-xs hover:border-primary/50 hover:text-primary transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        aria-label={`Read ${r.title} with time tracking`}
      >
        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-secondary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-secondary">
              Docs · Tracked
            </span>
            <span className="font-medium">{r.title}</span>
          </span>
          {r.source && (
            <span className="mt-0.5 block text-[11px] text-muted-foreground">{r.source}</span>
          )}
        </span>
      </button>
      <DocReader
        open={open}
        onOpenChange={setOpen}
        url={r.url}
        title={r.title}
        roadmapId={roadmapId}
        topicId={topicId}
      />
    </>
  );
}

function PriorityResources({
  topic,
  courseContext,
  cached,
  roadmapId,
  topicId,
}: {
  topic: string;
  courseContext: string;
  cached?: TopicResources | null;
  roadmapId?: string | null;
  topicId?: string | null;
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
  return <ResourceBlock state={state} retry={requestResources} roadmapId={roadmapId} topicId={topicId} />;
}

function ResourceBlock({
  state,
  retry,
  roadmapId,
  topicId,
}: {
  state: FetchState<TopicResources>;
  retry: () => void;
  roadmapId?: string | null;
  topicId?: string | null;
}) {
  if (state.status === "idle" || state.status === "loading") {
    return (
      <div className="mt-3 flex flex-col gap-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Resources
        </div>
        <SkelRow label="YouTube tutorial" />
        <SkelRow label="documentation" />
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className="mt-3 flex flex-col gap-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Resources
        </div>
        <Unavailable label="resources" onRetry={retry} />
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
          <FallbackLinks links={fallbackLinks} onRetry={retry} />
        ) : (
          <Unavailable label="resources" onRetry={retry} />
        )}
      </div>
    );
  }
  return (
    <div className="mt-3 flex flex-col gap-1.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Resources
      </div>
      {youtube ? (
        <YtLink r={youtube} roadmapId={roadmapId} topicId={topicId} />
      ) : fallbackLinks ? (
        <a
          href={fallbackLinks.youtubeSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border bg-surface/30 px-2 py-1.5 text-xs text-primary hover:bg-surface/50"
        >
          <Youtube className="h-3 w-3 text-[#FF0000]" /> Search YouTube{" "}
          <ExternalLink className="h-3 w-3" />
        </a>
      ) : (
        <Unavailable label="YouTube tutorial" onRetry={retry} />
      )}
      {docs ? (
        <DocLink r={docs} roadmapId={roadmapId} topicId={topicId} />
      ) : fallbackLinks ? (
        <a
          href={fallbackLinks.googleSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border bg-surface/30 px-2 py-1.5 text-xs text-secondary hover:bg-surface/50"
        >
          <Search className="h-3 w-3" /> Search Google <ExternalLink className="h-3 w-3" />
        </a>
      ) : (
        <Unavailable label="documentation" onRetry={retry} />
      )}
    </div>
  );
}

function CoverageRing({ pct }: { pct: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const off = c - (pct / 100) * c;
  return (
    <div className="relative grid h-16 w-16 place-items-center">
      <svg className="absolute inset-0" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={r} stroke="hsl(var(--border))" strokeWidth="5" fill="none" />
        <circle
          cx="32"
          cy="32"
          r={r}
          stroke="url(#cov)"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={off}
          transform="rotate(-90 32 32)"
          style={{ transition: "stroke-dashoffset 400ms ease" }}
        />
        <defs>
          <linearGradient id="cov" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" />
            <stop offset="100%" stopColor="hsl(var(--secondary))" />
          </linearGradient>
        </defs>
      </svg>
      <span className="text-xs font-bold font-mono">{pct}%</span>
    </div>
  );
}

function FlipCard({ card }: { card: NonNullable<SurvivalPlan["revisionCards"]>[number] }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => setFlipped((f) => !f)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setFlipped((f) => !f);
        }
      }}
      className="relative h-80 w-full text-left [perspective:1200px] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-2xl"
    >
      <div
        className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]"
        style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
      >
        {/* Front */}
        <div className="absolute inset-0 rounded-2xl border border-border bg-surface/60 p-5 [backface-visibility:hidden] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mb-2 shrink-0">
            <h4 className="font-display text-base font-bold">{card.topic}</h4>
            <span className="text-[10px] text-muted-foreground">Tap to flip</span>
          </div>
          <ul className="text-sm space-y-1.5 text-foreground/90 overflow-y-auto pr-1">
            {card.keyPoints?.map((p, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-primary shrink-0">•</span>
                <MD className="min-w-0 [&_p]:m-0">{p}</MD>
              </li>
            ))}
          </ul>
          {card.formula && (
            <div className="mt-auto pt-3 shrink-0">
              <div className="rounded-lg bg-primary/10 border border-primary/20 px-3 py-2 text-sm overflow-x-auto">
                <MD className="[&_p]:m-0">{ensureMath(card.formula)}</MD>
              </div>
            </div>
          )}
        </div>
        {/* Back */}
        <div className="absolute inset-0 rounded-2xl border border-primary/40 bg-gradient-to-br from-primary/10 to-secondary/10 p-5 [transform:rotateY(180deg)] [backface-visibility:hidden] flex flex-col overflow-hidden">
          <div className="text-[10px] uppercase tracking-wider text-primary font-semibold mb-2 shrink-0">
            Likely exam question
          </div>
          <div className="text-sm font-medium mb-3 shrink-0">
            <MD className="[&_p]:m-0">{card.likelyQuestion ?? ""}</MD>
          </div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1 shrink-0">
            Model answer
          </div>
          <div className="text-xs text-foreground/85 leading-relaxed overflow-y-auto pr-1">
            <MD>{card.modelAnswer ?? ""}</MD>
          </div>
        </div>
      </div>
    </div>
  );
}

function Checkbox({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border transition ${
        checked ? "bg-success border-success" : "border-border hover:border-primary"
      }`}
      aria-label="Mark studied"
    >
      {checked && <Check className="h-3 w-3 text-success-foreground" />}
    </button>
  );
}

function MCQBlock({
  q,
}: {
  q: NonNullable<SurvivalPlan["expectedQuestions"]>[number];
}) {
  const [pick, setPick] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const choices = q.choices ?? [];
  const correct = typeof q.answer === "number" ? q.answer : -1;

  return (
    <div className="mt-3 space-y-2">
      <div className="grid gap-1.5">
        {choices.map((c, ci) => {
          const isPicked = pick === ci;
          const isCorrect = ci === correct;
          const showState = revealed && (isPicked || isCorrect);
          const cls = showState
            ? isCorrect
              ? "border-success/60 bg-success/10 text-success"
              : isPicked
                ? "border-destructive/60 bg-destructive/10 text-destructive"
                : "border-border bg-surface/40"
            : isPicked
              ? "border-primary/60 bg-primary/10"
              : "border-border bg-surface/40 hover:border-primary/40";
          return (
            <button
              key={ci}
              type="button"
              disabled={revealed}
              onClick={() => {
                setPick(ci);
                setRevealed(true);
              }}
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm transition ${cls}`}
            >
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-current text-[10px] font-bold">
                {String.fromCharCode(65 + ci)}
              </span>
              <div className="min-w-0 flex-1">
                <MD className="[&_p]:m-0">{c}</MD>
              </div>
            </button>
          );
        })}
      </div>
      {revealed && q.explanation && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-foreground/90">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-primary mb-1">
            Explanation
          </div>
          <MD>{q.explanation}</MD>
        </div>
      )}
      {q.modelAnswer && (
        <div>
          <button
            type="button"
            onClick={() => setShowAnswer((s) => !s)}
            className="text-xs font-medium text-primary hover:underline"
          >
            {showAnswer ? "Hide" : "Show"} full worked solution
          </button>
          {showAnswer && (
            <div className="mt-2 rounded-lg border border-border bg-surface/40 px-3 py-2 text-sm text-foreground/90 leading-relaxed">
              <MD>{q.modelAnswer}</MD>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FormulaeSection({
  formulae,
}: {
  formulae: NonNullable<SurvivalPlan["formulae"]>;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return formulae;
    return formulae.filter((f) => {
      const hay = `${f.name ?? ""} ${f.topic ?? ""} ${f.formula ?? ""} ${f.whenToUse ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [formulae, query]);

  if (!formulae.length) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface/30 p-8 text-center text-sm text-muted-foreground">
        No formulae extracted for this syllabus (theory-only subject or the AI returned an empty list).
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search formulae, topics, symbols…"
            className="w-full rounded-lg border border-border bg-surface/40 pl-9 pr-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none"
          />
        </div>
        <span className="text-xs text-muted-foreground font-mono">
          {filtered.length} / {formulae.length} formulae
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {filtered.map((f, i) => (
          <FormulaCard key={i} f={f} />
        ))}
      </div>
    </div>
  );
}

function FormulaCard({ f }: { f: NonNullable<SurvivalPlan["formulae"]>[number] }) {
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
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface/40 p-4 hover:border-primary/40 transition">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {f.topic && (
            <div className="text-[10px] uppercase tracking-wider text-primary font-semibold">
              {f.topic}
            </div>
          )}
          {f.name && <h3 className="font-display font-bold text-base leading-snug">{f.name}</h3>}
        </div>
        {raw && (
          <button
            type="button"
            onClick={copy}
            aria-label="Copy LaTeX"
            className="shrink-0 inline-flex items-center gap-1 rounded-md border border-border bg-surface/60 px-2 py-1 text-[11px] text-muted-foreground hover:text-primary hover:border-primary/40"
          >
            <Copy className="h-3 w-3" /> {copied ? "Copied" : "LaTeX"}
          </button>
        )}
      </div>

      {f.formula && (
        <div className="rounded-lg bg-primary/8 border border-primary/20 px-3 py-3 text-center overflow-x-auto">
          <MD className="[&_p]:m-0">{ensureMath(f.formula)}</MD>
        </div>
      )}

      {f.terms && f.terms.length > 0 && (
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
            Terms
          </div>
          <ul className="space-y-1 text-xs">
            {f.terms.map((t, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-1.5">
                <span className="rounded bg-surface/70 border border-border px-1.5 py-0.5 font-mono">
                  <MD className="inline [&_p]:m-0 [&_p]:inline">{ensureMath(t.symbol ?? "")}</MD>
                </span>
                <span className="text-foreground/90">{t.meaning}</span>
                {t.unit && (
                  <span className="text-[10px] text-muted-foreground font-mono">[{t.unit}]</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {f.whenToUse && (
        <div className="text-xs text-foreground/85">
          <span className="text-[10px] uppercase tracking-wider text-secondary font-semibold mr-1.5">
            When to use
          </span>
          <MD className="inline [&_p]:m-0 [&_p]:inline">{f.whenToUse}</MD>
        </div>
      )}

      {f.derivation && (
        <details className="rounded-md border border-border bg-surface/30 text-xs">
          <summary className="cursor-pointer px-2 py-1 text-[10px] uppercase tracking-wider font-semibold text-primary">
            Derivation
          </summary>
          <div className="px-2 pb-2 text-foreground/85 leading-relaxed">
            <MD>{f.derivation}</MD>
          </div>
        </details>
      )}

      {f.commonMistakes && (
        <div className="rounded-md border border-destructive/25 bg-destructive/5 px-2 py-1.5 text-xs text-foreground/90">
          <span className="text-[10px] uppercase tracking-wider text-destructive font-semibold mr-1.5">
            Common mistake
          </span>
          <MD className="inline [&_p]:m-0 [&_p]:inline">{f.commonMistakes}</MD>
        </div>
      )}
    </div>
  );
}



export function SurvivalGuide({
  plan,
  progress,
  onToggle,
  courseContext,
  roadmapId,
}: {
  plan: SurvivalPlan;
  progress: Record<string, boolean>;
  onToggle: (key: string, val: boolean) => void;
  courseContext: string;
  roadmapId?: string | null;
}) {
  const [active, setActive] = useState<SectionId>("priority");
  const stats = useMemo(() => survivalProgressStats(plan, progress), [plan, progress]);
  const hoursLeft = plan.hoursAvailable ?? 0;

  return (
    <div className="space-y-6">
      <ChapterReading course={courseContext||plan.subject||""} name="Rapid revision" week={0} topics={(plan.highPriorityTopics??[]).map(t=>({title:t.topic,chapters:t.focus?[t.focus]:[]}))}/>{/* Hero */}
      <div
        className="relative overflow-hidden rounded-2xl border border-destructive/30 p-6"
        style={{
          background:
            "linear-gradient(135deg, rgba(255,107,107,0.10), rgba(255,217,61,0.05) 50%, rgba(0,153,255,0.08)), #0B0F1C",
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-destructive/15 text-destructive px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider mb-3">
              <Flame className="h-3 w-3" /> Survival Mode
            </div>
            <h1 className="font-display text-3xl md:text-4xl font-bold leading-tight">
              Your Exam Survival Guide
            </h1>
            <p className="mt-1 text-muted-foreground">
              <span className="font-medium text-foreground">{plan.subject ?? plan.title}</span> ·{" "}
              <span className="text-destructive font-semibold">
                {plan.daysLeft === 1 ? "1 day" : `${plan.daysLeft ?? 0} days`} left
              </span>{" "}
              · {hoursLeft}h available
            </p>
          </div>
          <div className="flex flex-col items-center gap-1">
            <CoverageRing pct={stats.pct} />
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
              Coverage
            </span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface/40 p-1">
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          const isActive = active === s.id;
          return (
            <button
              key={s.id}
              onClick={() => setActive(s.id)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? "bg-gradient-primary text-primary-foreground shadow-glow"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {s.label}
            </button>
          );
        })}
      </div>

      {/* Sections */}
      <AnimatePresence mode="wait">
        <motion.div
          key={active}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
        >
          {active === "priority" && (
            <div className="grid gap-3 sm:grid-cols-2">
              {plan.highPriorityTopics?.map((t, i) => {
                const key = `p-${i}`;
                const done = !!progress[key];
                return (
                  <div
                    key={i} id={"topic-"+key}
                    className={`rounded-xl border p-4 transition ${done ? "border-success/40 bg-success/5" : "border-border bg-surface/40"}`}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox checked={done} onChange={(v) => onToggle(key, v)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            className={`font-semibold ${done ? "line-through text-muted-foreground" : ""}`}
                          >
                            {t.topic}
                          </h3>
                          {roadmapId&&<AddReview roadmapId={roadmapId} title={t.topic} topicId={key}/>} 
                          <span
                            className={`text-[10px] uppercase tracking-wider rounded-full border px-2 py-0.5 font-semibold ${priorityPill(t.priority)}`}
                          >
                            {priorityLabel(t.priority)}
                          </span>
                        </div>
                        {t.reason && (
                          <p className="mt-1 text-xs text-muted-foreground">{t.reason}</p>
                        )}
                        {t.focus && <p className="mt-2 text-sm">🎯 {t.focus}</p>}
                        {t.studyTimeMin != null && (
                          <p className="mt-2 text-xs text-primary font-mono">
                            ~{t.studyTimeMin} min
                          </p>
                        )}
                        <TopicReading roadmapId={roadmapId} topicId={key} course={courseContext||plan.subject||""} topic={{title:t.topic,chapters:t.focus?[t.focus]:[],cachedResources:t.cachedResources}} week={0} day={i}/>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {active === "cards" && (
            <div className="grid gap-4 sm:grid-cols-2">
              {plan.revisionCards?.map((c, i) => (
                <FlipCard key={i} card={c} />
              ))}
            </div>
          )}

          {active === "questions" && (
            <div className="space-y-3">
              {plan.expectedQuestions?.map((q, i) => {
                const key = `q-${i}`;
                const done = !!progress[key];
                return (
                  <div
                    key={i}
                    className={`rounded-xl border p-4 ${done ? "border-success/40 bg-success/5" : "border-border bg-surface/40"}`}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox checked={done} onChange={(v) => onToggle(key, v)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <span
                            className={`text-[10px] uppercase tracking-wider rounded-full border px-2 py-0.5 font-semibold ${likelihoodPill(q.likelihood)}`}
                          >
                            {likelihoodLabel(q.likelihood)}
                          </span>
                          {q.type && (
                            <span className="text-[10px] uppercase tracking-wider rounded bg-surface px-2 py-0.5 text-muted-foreground">
                              {q.type}
                            </span>
                          )}
                          {q.marks != null && (
                            <span className="text-[10px] font-mono text-muted-foreground">
                              {q.marks} marks
                            </span>
                          )}
                        </div>
                        <div
                          className={`font-medium ${done ? "line-through text-muted-foreground" : ""}`}
                        >
                          <MD className="[&_p]:m-0">{q.question}</MD>
                        </div>

                        {q.type === "mcq" && q.choices && q.choices.length > 0 ? (
                          <MCQBlock q={q} />
                        ) : (
                          <>
                            {q.answerFramework && q.answerFramework.length > 0 && (
                              <ul className="mt-3 space-y-1 text-sm text-foreground/85">
                                {q.answerFramework.map((b, j) => (
                                  <li key={j} className="flex gap-2">
                                    <span className="text-primary shrink-0">›</span>
                                    <MD className="min-w-0 [&_p]:m-0">{b}</MD>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {q.modelAnswer && (
                              <details className="mt-3 rounded-lg border border-border bg-surface/40">
                                <summary className="cursor-pointer px-3 py-2 text-xs font-semibold uppercase tracking-wider text-primary">
                                  Model answer
                                </summary>
                                <div className="px-3 pb-3 text-sm text-foreground/90 leading-relaxed">
                                  <MD>{q.modelAnswer}</MD>
                                </div>
                              </details>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {active === "formulae" && <FormulaeSection formulae={plan.formulae ?? []} />}

          {active === "theory" && (
            <div className="grid gap-3 sm:grid-cols-2">
              {plan.theoryMustKnows?.map((t, i) => {
                const key = `t-${i}`;
                const done = !!progress[key];
                return (
                  <div
                    key={i}
                    className={`rounded-xl border p-4 ${done ? "border-success/40 bg-success/5" : "border-border bg-surface/40"}`}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox checked={done} onChange={(v) => onToggle(key, v)} />
                      <div className="min-w-0 flex-1">
                        <h3
                          className={`font-display font-bold ${done ? "line-through text-muted-foreground" : ""}`}
                        >
                          {t.term}
                        </h3>
                        {t.definition && (
                          <div className="mt-1 text-sm text-foreground/90">
                            <MD className="[&_p]:m-0">{t.definition}</MD>
                          </div>
                        )}
                        {t.analogy && (
                          <div className="mt-2 text-xs text-muted-foreground italic">
                            💡 <MD className="inline [&_p]:m-0 [&_p]:inline">{t.analogy}</MD>
                          </div>
                        )}
                        {t.mnemonic && (
                          <div className="mt-2 inline-block rounded-md bg-primary/10 border border-primary/20 px-2 py-1 text-xs">
                            🧠 <MD className="inline [&_p]:m-0 [&_p]:inline">{t.mnemonic}</MD>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {active === "skip" && (
            <div className="space-y-2">
              {plan.whatToSkip?.map((s, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 rounded-xl border border-border bg-surface/40 p-4"
                >
                  <span className="rounded-full bg-muted/30 text-muted-foreground border border-border px-2 py-0.5 text-[10px] uppercase tracking-wider font-semibold">
                    Skip
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{s.topic}</p>
                    {s.reason && <p className="mt-0.5 text-xs text-muted-foreground">{s.reason}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {active === "schedule" && (
            <div className="space-y-2">
              {plan.schedule?.map((s, i) => {
                const isBreak = s.kind === "break";
                const isRev = s.kind === "revision";
                return (
                  <div
                    key={i}
                    className={`flex items-center gap-4 rounded-xl border p-4 ${
                      isBreak
                        ? "border-success/30 bg-success/5"
                        : isRev
                          ? "border-secondary/30 bg-secondary/5"
                          : "border-border bg-surface/40"
                    }`}
                  >
                    <div className="w-20 shrink-0 font-mono text-sm text-primary">{s.time}</div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm">{s.activity}</p>
                      {s.durationMin != null && (
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {s.durationMin} min · {s.kind ?? "study"}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
              <p className="text-center text-xs text-muted-foreground pt-2">
                ⏱ Last hour before the exam → only revise Quick Cards.
              </p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
