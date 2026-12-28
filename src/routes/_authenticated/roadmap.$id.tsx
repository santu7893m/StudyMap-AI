import {PlanEditor} from "@/components/app/PlanEditor"
import {PermanentStorage} from "@/components/app/Readings";
import {RepairLinks} from "@/components/app/RepairLinks"
import {PlanOverview} from "@/components/app/PlanOverview"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { getRoadmap, updateProgress } from "@/lib/roadmaps.functions";
import { resizedAtlasWidth } from "@/lib/atlas-layout";
import { invalidateStudyData } from "@/lib/study-queries";
import { RoadmapTimeline, type Plan } from "@/components/app/RoadmapTimeline";
import { progressStats } from "@/components/app/roadmap-progress";
import { SurvivalGuide, type SurvivalPlan } from "@/components/app/SurvivalGuide";
import { survivalProgressStats } from "@/components/app/survival-progress";
import { AtlasChat, type ChatMessage } from "@/components/app/AtlasChat";
import { Logo } from "@/components/app/Logo";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Share2, MessageCircle, BookOpen, Brain, Flame, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/roadmap/$id")({
  head: () => ({ meta: [{ title: "Roadmap — StudyMap AI" }] }),
  component: RoadmapView,
});

function deriveCourseContext(roadmap: { mode: string; title: string; input?: unknown }): string {
  const input = (roadmap.input ?? {}) as Record<string, unknown>;
  const subject = typeof input.subject === "string" ? input.subject : "";
  const skill = typeof input.skill === "string" ? input.skill : "";
  return subject || skill || roadmap.title || "";
}

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
function extractUuid(param: string): string {
  const m = param.match(UUID_RE);
  return m ? m[0] : param;
}
function toSlug(s: string): string {
  return (
    (s || "roadmap")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 60)
      .replace(/^-|-$/g, "") || "roadmap"
  );
}

function RoadmapView() {
  const { id: rawId } = Route.useParams();
  const id = extractUuid(rawId);
  const navigate = useNavigate();
  const fetch = useServerFn(getRoadmap);
  const saveProgress = useServerFn(updateProgress);
  const qc = useQueryClient();
  const launcher=useRef<HTMLButtonElement>(null)
const dock=useRef<HTMLElement>(null)
const [chatOpen,setChatOpen]=useState(()=>typeof window!=="undefined"&&location.hash==="#atlas"&&innerWidth<1024)
const closeChat=()=>{setChatOpen(false);requestAnimationFrame(()=>launcher.current?.focus())}

  const [atlasFull, setAtlasFull] = useState(()=>typeof window!=="undefined"&&window.location.hash==="#atlas"&&innerWidth>=1024);
  const exitFull=()=>{setAtlasFull(false);requestAnimationFrame(()=>dock.current?.querySelector<HTMLButtonElement>('button[aria-label="Fullscreen"]')?.focus())}
  const [atlasWidth, setAtlasWidth] = useState<number>(() => {
    if (typeof window === "undefined") return 400;
    const stored = Number(window.localStorage.getItem("atlas:width"));
    if (!stored || Number.isNaN(stored)) return 400;
    return Math.max(360, Math.min(stored, Math.round(window.innerWidth * 0.7)));
  });
  const draggingRef = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("atlas:width", String(atlasWidth));
  }, [atlasWidth]);

  useEffect(() => {
    const clampWidth = () => {
      const maxWidth = Math.max(360, Math.round(window.innerWidth * 0.7));
      setAtlasWidth((width) => Math.min(width, maxWidth));
    };
    window.addEventListener("resize", clampWidth);
    return () => window.removeEventListener("resize", clampWidth);
  }, []);

  useEffect(() => {
    if (!atlasFull) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) exitFull();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [atlasFull]);

  const startDrag = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      const maxW = Math.round(window.innerWidth * 0.7);
      const newW = Math.max(360, Math.min(maxW, window.innerWidth - ev.clientX - 24));
      setAtlasWidth(newW);
    };
    const onUp = () => {
      draggingRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, []);

  const { data, isLoading, error } = useQuery({
    queryKey: ["roadmap", id],
    gcTime: 30 * 60_000,
    queryFn: () => fetch({ data: { id } }),
  });

  const progressMut = useMutation({
    mutationFn: async (progress: Record<string, boolean>) =>
      saveProgress({ data: { id, progress } }),
    // Completing/uncompleting a topic changes XP, dashboard stats, Predicted
    // Score, Mission Control and the dashboard roadmap cards — refresh them all
    // so the user never has to reload to see updated progress.
    onSuccess: () => invalidateStudyData(qc, id),
  });

  // NOTE: ALL hooks must be declared BEFORE any early return. Adding a hook
  // below the `if (isLoading) return` / `if (!data) return` guards below
  // will cause React error #310 ("Rendered more hooks than during the
  // previous render") when the query resolves. Keep new hooks up here.

  const roadmapTitle = data?.roadmap?.title;
  useEffect(() => {
    if (typeof window === "undefined" || !roadmapTitle) return;
    const desired = `${toSlug(roadmapTitle)}-${id}`;
    if (rawId !== desired) {
      const newPath = `/roadmap/${desired}${window.location.search}${window.location.hash}`;
      window.history.replaceState(window.history.state, "", newPath);
    }
  }, [roadmapTitle, id, rawId]);

  // First-visit tooltip on the progress counter.
  const tooltipKey = `roadmap-progress-tip-seen:${id}`;
  const [showProgressTip, setShowProgressTip] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !data) return;
    try {
      if (!localStorage.getItem(tooltipKey)) {
        setShowProgressTip(true);
        const t = window.setTimeout(() => {
          setShowProgressTip(false);
          try {
            localStorage.setItem(tooltipKey, "1");
          } catch {
            /* localStorage unavailable (private mode) — non-critical */
          }
        }, 7000);
        return () => window.clearTimeout(t);
      }
    } catch {
      /* localStorage unavailable (private mode) — non-critical */
    }
  }, [tooltipKey, data]);
  const dismissProgressTip = () => {
    setShowProgressTip(false);
    try {
      localStorage.setItem(tooltipKey, "1");
    } catch {
      /* localStorage unavailable (private mode) — non-critical */
    }
  };

  const chatInitial: ChatMessage[] = useMemo(
    () =>
      (data?.messages ?? []).map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    [data?.messages],
  );

  if (isLoading)
    return (
      <div className="min-h-screen grid place-items-center">
        <div role="status" className="flex items-center gap-3"><Loader2 className="h-6 w-6 animate-spin text-primary" />Opening saved roadmap…</div>
      </div>
    );
  if (error || !data)
    return (
      <div className="min-h-screen grid place-items-center">
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">
            This roadmap couldn't be found. It may have failed to generate or was deleted.
          </p>
          <Button asChild>
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </div>
    );

  const { roadmap, messages } = data;

  const planRaw = (roadmap.plan ?? {}) as Record<string, unknown>;
  const isSurvival = planRaw.kind === "survival";
  const survivalPlan = planRaw as SurvivalPlan;
  const normalPlan = planRaw as Plan;
  const stats = isSurvival
    ? survivalProgressStats(survivalPlan, (roadmap.progress ?? {}) as Record<string, boolean>)
    : progressStats(normalPlan, (roadmap.progress ?? {}) as Record<string, boolean>);
  const progress = (roadmap.progress ?? {}) as Record<string, boolean>;

  const toggle = (key: string, val: boolean) => {
    const next = { ...progress, [key]: val };
    qc.setQueryData(["roadmap", id], { ...data, roadmap: { ...roadmap, progress: next } });
    progressMut.mutate(next);
  };

  const share = async () => {
    const url = window.location.href;
    await navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard");
  };

  const ModeIcon = isSurvival ? Flame : roadmap.mode === "exam" ? BookOpen : Brain;
  const modeLabel = isSurvival
    ? "Survival Mode"
    : roadmap.mode === "exam"
      ? "Exam Mode"
      : "Skill Mode";

  const atlasIntro = isSurvival
    ? "Hey! I can see your exam is very soon. I've built your survival guide. Ask me to **explain any topic in simple terms**, **generate more practice questions**, or tell me what's confusing you — I'll keep it short and exam-focused. 🔥"
    : 'Hi! I\'m **Atlas**, your study assistant 🦉\n\nAsk me anything about your plan, get explanations on any topic, or tell me to adjust your roadmap — e.g. *"I lost 3 days"* or *"add more Python projects"*.';

  return (
    <div
      className="min-h-screen"
      style={{
        // Roadmap palette
        ["--rr-bg" as string]: "#080e18",
        ["--rr-panel" as string]: "#111c2c",
        ["--rr-panel-2" as string]: "#1b2940",
        ["--rr-line" as string]: "#263448",
        ["--rr-ink" as string]: "#edf4fe",
        ["--rr-ink-dim" as string]: "#c2cede",
        ["--rr-ink-mute" as string]: "#a3b5ce",
        ["--rr-amber" as string]: "#5eead4",
        ["--rr-amber-soft" as string]: "rgba(45,212,191,0.14)",
        ["--rr-sage" as string]: "#8BAE9A",
        backgroundColor: "var(--rr-bg)",
        color: "var(--rr-ink)",
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      {/* Top bar — editorial masthead */}
      <header
        className="sticky top-0 z-20"
        style={{
          borderBottom: "1px solid var(--rr-line)",
          background: "linear-gradient(180deg, #101928 0%, rgba(8,14,24,0.85) 100%)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-2 px-4 py-3">
          <Logo size="sm" />
          <button
            type="button"
            onClick={() => navigate({ to: "/dashboard" })}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors"
            style={{ border: "1px solid var(--rr-line)", color: "var(--rr-ink-dim)" }}
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
          </button>
          <div className="hidden md:flex items-center gap-2 ml-1">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium uppercase"
              style={{
                border: "1px solid var(--rr-line)",
                background: "var(--rr-amber-soft)",
                color: "var(--rr-amber)",
                fontFamily: "'JetBrains Mono', monospace",
                letterSpacing: "0.14em",
              }}
            >
              <ModeIcon className="h-3 w-3" /> {modeLabel}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            {isSurvival && <div className="hidden sm:flex items-center gap-2 min-w-[180px] relative">
              <div
                className="h-1.5 flex-1 rounded-full overflow-hidden"
                style={{ background: "var(--rr-panel-2)" }}
              >
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${stats.pct}%`,
                    background: "linear-gradient(90deg, #F0C48A, #5eead4)",
                    boxShadow: "0 0 12px rgba(45,212,191,0.4)",
                  }}
                />
              </div>
              <span
                className="text-[11px] tabular-nums"
                style={{ fontFamily: "'JetBrains Mono', monospace", color: "var(--rr-ink-dim)" }}
              >
                {stats.pct}%
              </span>
              {showProgressTip && (
                <div
                  role="tooltip"
                  className="absolute right-0 top-full mt-2 z-40 w-64 rounded-lg shadow-lg p-3 text-xs animate-in fade-in slide-in-from-top-1"
                  style={{
                    border: "1px solid var(--rr-line)",
                    background: "var(--rr-panel)",
                    color: "var(--rr-ink)",
                  }}
                >
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5">💡</span>
                    <p className="leading-snug">
                      Check off topics as you complete them to track your progress.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={dismissProgressTip}
                    className="mt-2 text-[11px] font-medium hover:underline"
                    style={{ color: "var(--rr-amber)" }}
                  >
                    Got it
                  </button>
                </div>
              )}
            </div>}
            <button
              type="button"
              onClick={share}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors"
              style={{ border: "1px solid var(--rr-line)", color: "var(--rr-ink-dim)" }}
            >
              <Share2 className="h-3.5 w-3.5" /> Share
            </button>
            <PlanEditor roadmap={roadmap}/>
          </div>
        </div>
      </header>

      {/* Layout: content + chat */}
      <div className="mx-auto flex max-w-[1600px] gap-6 px-4 py-5 flex-col lg:flex-row">
        <main id="main-content" tabIndex={-1} ref={contentRef} className="min-w-0 flex-1">
          <PermanentStorage.Provider value={data?.storageReady !== false}>
          {data?.storageReady && <RepairLinks key={roadmap.id} id={roadmap.id} plan={planRaw} course={deriveCourseContext(roadmap)} language={String((roadmap.input as any)?.resourceLanguage||"English")}/>}
          {data?.storageReady === false && <p role="status" className="mb-4 text-sm text-muted-foreground">Permanent document storage is pending setup. Download PDFs to keep them. Generating a document again may use API credits.</p>}
          {isSurvival ? (
            <SurvivalGuide
              plan={survivalPlan}
              progress={progress}
              onToggle={toggle}
              courseContext={deriveCourseContext(roadmap)}
              roadmapId={roadmap.id}
            />
          ) : (
            <>
              <PlanOverview title={roadmap.title || normalPlan.title || "Study plan"} input={roadmap.input} summary={normalPlan.summary} starter={planRaw.generation==="rules"} stats={stats}/>
              <RoadmapTimeline created={roadmap.created_at} input={roadmap.input}
                plan={normalPlan}
                progress={progress}
                onToggle={toggle}
                courseContext={deriveCourseContext(roadmap)}
                roadmapId={roadmap.id}
              />
            </>
          )}
        </PermanentStorage.Provider></main>


        {/* Drag handle (desktop, when not fullscreen) */}
        {!atlasFull && (
          <div
            onMouseDown={startDrag}
            onKeyDown={(event) => {
              const nextWidth = resizedAtlasWidth(event.key, atlasWidth, window.innerWidth);
              if (nextWidth === null) return;
              event.preventDefault();
              setAtlasWidth(nextWidth);
            }}
            className="hidden lg:block w-1.5 shrink-0 cursor-col-resize rounded-full bg-border/40 hover:bg-primary/50 active:bg-primary transition-colors self-stretch sticky top-[73px] h-[calc(100vh-89px)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            role="separator"
            aria-label="Resize Atlas panel"
            aria-orientation="vertical"
            aria-controls="atlas-dock"
            aria-valuemin={360}
            aria-valuemax={Math.max(360, Math.round((typeof window === "undefined" ? 1600 : window.innerWidth) * 0.7))}
            aria-valuenow={atlasWidth}
            aria-valuetext={`${atlasWidth} pixels`}
            tabIndex={0}
            title="Drag to resize Atlas"
          />
        )}

        {/* Desktop chat (docked) */}
        {!atlasFull && (
          <aside ref={dock}
            id="atlas-dock"
            className="hidden lg:block shrink-0 sticky top-[73px] h-[calc(100vh-89px)] glass rounded-2xl overflow-hidden"
            style={{ width: atlasWidth }}
          >
            <AtlasChat
              roadmapId={id}
              initialMessages={chatInitial}
              introMessage={atlasIntro}
              onPlanUpdate={() => qc.invalidateQueries({ queryKey: ["roadmap", id] })}
              isFullscreen={false}
              onToggleFullscreen={() => setAtlasFull(true)}
            />
          </aside>
        )}
      </div>

      {/* Desktop fullscreen overlay */}
      {atlasFull && (
        <dialog aria-label="Atlas tutor" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={exitFull} className="fixed inset-0 m-0 w-full h-dvh max-w-none max-h-none text-foreground flex bg-background/80 backdrop-blur p-6 items-stretch justify-center" onClick={exitFull}
        >
          <div
            className="w-full max-w-6xl glass rounded-2xl overflow-hidden flex flex-col min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            <AtlasChat
              roadmapId={id}
              initialMessages={chatInitial}
              introMessage={atlasIntro}
              onPlanUpdate={() => qc.invalidateQueries({ queryKey: ["roadmap", id] })}
              isFullscreen
              onToggleFullscreen={exitFull}
              onClose={exitFull}
            />
          </div>
        </dialog>
      )}

      {/* Mobile chat toggle */}
      <button
        ref={launcher} aria-label="Open Atlas tutor" aria-expanded={chatOpen} aria-haspopup="dialog" onClick={() => setChatOpen(true)}
        className="lg:hidden fixed bottom-5 right-5 grid h-14 w-14 place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow animate-pulse-glow z-30"
      >
        <MessageCircle className="h-6 w-6" />
      </button>

      {chatOpen && (
        <dialog ref={el=>{if(el&&!el.open)el.showModal()}} aria-label="Atlas tutor" onCancel={closeChat} className="fixed inset-0 m-0 h-dvh w-full max-h-none max-w-none bg-background/80 text-foreground backdrop-blur" onClick={closeChat}
        >
          <div
            className="absolute inset-x-0 bottom-0 top-16 glass rounded-t-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <AtlasChat
              roadmapId={id}
              initialMessages={chatInitial}
              introMessage={atlasIntro}
              onPlanUpdate={() => qc.invalidateQueries({ queryKey: ["roadmap", id] })}
              onClose={closeChat}
            />
          </div></dialog>)} </div>); }
