import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { getRoadmap } from "@/lib/roadmaps.functions";
import { logLearningEvent } from "@/lib/learning-hub.functions";
import { nextLearningTab, type LearningTab } from "@/lib/learning-tabs";
import { invalidateStudyData } from "@/lib/study-queries";
import { LearningHubVideo, type VideoMetrics } from "@/components/learn/LearningHubVideo";
import { LearningHubDoc, type DocMetrics } from "@/components/learn/LearningHubDoc";
import { SessionSummary } from "@/components/learn/SessionSummary";
import { useSessionTimer } from "@/hooks/use-session-timer";
import { AtlasChat, type ChatMessage } from "@/components/app/AtlasChat";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ArrowLeft, Check, Clock, Play, FileText, Loader2, MessageCircle, PanelRightOpen, PanelRightClose, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { Plan } from "@/components/app/RoadmapTimeline";
import { normalizePlan } from "@/lib/normalize-plan";

const searchSchema = z.object({
  videoUrl: z.string().url().optional(),
  videoTitle: z.string().optional(),
  docUrl: z.string().url().optional(),
  docTitle: z.string().optional(),
  topicTitle: z.string().optional(),
  tab: z.enum(["video", "notes"]).optional(),
});

export const Route = createFileRoute("/_authenticated/learn/$roadmapId/$topicId")({
  head: () => ({
    meta: [
      { title: "Learning Hub — StudyMap AI" },
      {
        name: "description",
        content: "Focused in-app study session with tracked video and reading time.",
      },
    ],
  }),
  validateSearch: (s) => searchSchema.parse(s),
  component: LearningHubPage,
});

const FLUSH_MIN_DELTA_SECONDS = 5;
const HEARTBEAT_MS = 60_000;

function LearningHubPage() {
  const { roadmapId, topicId } = Route.useParams();
  const search = useSearch({ from: "/_authenticated/learn/$roadmapId/$topicId" });
  const navigate = useNavigate();
  const qc = useQueryClient();

  const fetchRoadmap = useServerFn(getRoadmap);
  const logFn = useServerFn(logLearningEvent);

  const { data, isLoading, error } = useQuery({
    queryKey: ["roadmap", roadmapId],
    queryFn: () => fetchRoadmap({ data: { id: roadmapId } }),
  });

  // Stable session id survives refresh via sessionStorage keyed on topic
  const sessionKey = `learn-session:${roadmapId}:${topicId}`;
  const sessionIdRef = useRef<string>("");
  if (!sessionIdRef.current && typeof window !== "undefined") {
    const existing = window.sessionStorage.getItem(sessionKey);
    if (existing) sessionIdRef.current = existing;
    else {
      const fresh = crypto.randomUUID();
      window.sessionStorage.setItem(sessionKey, fresh);
      sessionIdRef.current = fresh;
    }
  }

  const hasVideo = !!search.videoUrl;
  const hasDoc = !!search.docUrl;
  const tab: "video" | "notes" = search.tab ?? (hasVideo ? "video" : "notes");
  const activeUrl = tab === "video" ? search.videoUrl : search.docUrl;
  const activeTitle =
    tab === "video" ? (search.videoTitle ?? "Video") : (search.docTitle ?? "Document");
  const activeKind: "video" | "doc" = tab === "video" ? "video" : "doc";

  // Video/doc metrics stored in refs so heartbeat/flush read latest values
  const videoMetricsRef = useRef<VideoMetrics>({
    uniqueSeconds: 0,
    totalSeconds: 0,
    percent: 0,
    pauseCount: 0,
    rewindCount: 0,
    seekEvents: [],
  });
  const docMetricsRef = useRef<DocMetrics>({
    activeReadSeconds: 0,
    scrollPct: 0,
    estimatedSeconds: 300,
  });
  const [videoMetrics, setVideoMetrics] = useState<VideoMetrics>(videoMetricsRef.current);
  const [docMetrics, setDocMetrics] = useState<DocMetrics>(docMetricsRef.current);

  // Welcome-back on tab return
  const [welcomeBackMs, setWelcomeBackMs] = useState<number | null>(null);
  const handleReturn = useCallback((ms: number) => {
    if (ms >= 60_000) setWelcomeBackMs(ms);
  }, []);

  const timer = useSessionTimer(true, handleReturn);

  const canAccrue = useCallback(
    () =>
      typeof document !== "undefined" &&
      document.visibilityState === "visible" &&
      document.hasFocus(),
    [],
  );

  // Push a snapshot to the server. `final=true` marks the session ended.
  const flushRef = useRef({ pending: false, lastSent: 0 });
  const flush = useCallback(
    async (final: boolean, opts?: { completed?: boolean }) => {
      if (!activeUrl || flushRef.current.pending) return;
      const duration = timer.getSeconds();
      if (!final && duration - flushRef.current.lastSent < FLUSH_MIN_DELTA_SECONDS) return;

      try { if(localStorage.getItem("studymap:pause-learning")==="yes")return } catch {return}
      flushRef.current.pending = true;
      try {
        await logFn({
          data: {
            session_id: sessionIdRef.current,
            resource_kind: activeKind,
            resource_url: activeUrl,
            resource_title: activeTitle,
            roadmap_id: roadmapId,
            topic_id: topicId,
            duration_seconds: duration,
            video_unique_seconds:
              activeKind === "video" ? videoMetricsRef.current.uniqueSeconds : null,
            video_total_seconds:
              activeKind === "video" ? videoMetricsRef.current.totalSeconds : null,
            video_pct:
              activeKind === "video" ? Number(videoMetricsRef.current.percent.toFixed(2)) : null,
            pause_count: videoMetricsRef.current.pauseCount,
            rewind_count: videoMetricsRef.current.rewindCount,
            seek_events: videoMetricsRef.current.seekEvents.slice(-100),
            away_events: timer.getAwayEvents().slice(-100),
            doc_scroll_pct:
              activeKind === "doc" ? Number(docMetricsRef.current.scrollPct.toFixed(2)) : null,
            doc_estimated_seconds:
              activeKind === "doc" ? docMetricsRef.current.estimatedSeconds : null,
            completed: !!opts?.completed,
            final,
          },
        });
        flushRef.current.lastSent = duration;
        invalidateStudyData(qc, roadmapId);
      } catch (e) {
        if (final) toast.error("Couldn't save session: " + (e as Error).message);
      } finally {
        flushRef.current.pending = false;
      }
    },
    // logFn, qc and timer are stable refs/values by construction; re-creating
    // this callback on their identity would reset the flush cycle unnecessarily.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeUrl, activeTitle, activeKind, roadmapId, topicId],
  );

  // Heartbeat + on-unload flush
  useEffect(() => {
    const h = setInterval(() => {
      void flush(false);
    }, HEARTBEAT_MS);
    const onUnload = () => {
      void flush(true);
      try {
        localStorage.removeItem("studymap:active-session");
      } catch { /* ignore */ }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      clearInterval(h);
      window.removeEventListener("beforeunload", onUnload);
      void flush(true);
      try {
        localStorage.removeItem("studymap:active-session");
      } catch { /* ignore */ }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flush]);

  // Broadcast active session for the dashboard's Reactor live meter.
  // Written every 5s while the tab is active; cleared on unmount above.
  useEffect(() => {
    if (!activeUrl) return;
    const write = () => {
      try {
        localStorage.setItem(
          "studymap:active-session",
          JSON.stringify({
            id: sessionIdRef.current,
            startedAt: Date.now() - timer.getSeconds() * 1000,
            resource_kind: activeKind,
            resource_title: activeTitle,
            elapsedSeconds: timer.getSeconds(),
          }),
        );
      } catch { /* ignore */ }
    };
    write();
    const iv = setInterval(write, 5000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUrl, activeKind, activeTitle]);


  // Metric callbacks
  const onVideoMetrics = useCallback((m: VideoMetrics) => {
    videoMetricsRef.current = m;
    setVideoMetrics(m);
  }, []);
  const onDocMetrics = useCallback((m: DocMetrics) => {
    docMetricsRef.current = m;
    setDocMetrics(m);
  }, []);

  const switchTab = (next: "video" | "notes") => {
    if (next === tab) return;
    // Flush the current session final so metrics for prev resource are complete.
    void flush(true);
    // New session id for the next resource so metrics don't mix.
    const fresh = crypto.randomUUID();
    if (typeof window !== "undefined") window.sessionStorage.setItem(sessionKey, fresh);
    sessionIdRef.current = fresh;
    videoMetricsRef.current = {
      uniqueSeconds: 0,
      totalSeconds: 0,
      percent: 0,
      pauseCount: 0,
      rewindCount: 0,
      seekEvents: [],
    };
    docMetricsRef.current = { activeReadSeconds: 0, scrollPct: 0, estimatedSeconds: 300 };
    setVideoMetrics(videoMetricsRef.current);
    setDocMetrics(docMetricsRef.current);
    timer.reset();
    flushRef.current.lastSent = 0;
    navigate({
      to: "/learn/$roadmapId/$topicId",
      params: { roadmapId, topicId },
      search: { ...search, tab: next },
      replace: true,
    });
  };

  const handleResourceTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    current: LearningTab,
  ) => {
    const next = nextLearningTab(current, event.key);
    if (!next) return;
    event.preventDefault();
    document.getElementById(`resource-tab-${next}`)?.focus();
    switchTab(next);
  };

  // Auto-complete detection for chips
  const videoDone = videoMetrics.percent >= 80;
  const docDone = docMetrics.scrollPct >= 80;

  // Compute next topic in plan
  const nextTopic = useMemo(() => {
    if (!data?.roadmap?.plan) return null;
    const plan = normalizePlan(data.roadmap.plan) as Plan;
    const flat: Array<{ key: string; title: string }> = [];
    plan.phases?.forEach((p, pi) =>
      p.days?.forEach((d, di) =>
        d.topics?.forEach((t, ti) => flat.push({ key: `${pi}-${di}-${ti}`, title: t.title })),
      ),
    );
    const idx = flat.findIndex((x) => x.key === topicId);
    if (idx === -1 || idx === flat.length - 1) return null;
    return flat[idx + 1];
  }, [data?.roadmap?.plan, topicId]);

  const [showSummary, setShowSummary] = useState(false);
  const [docAtlasOpen, setDocAtlasOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(true);
  const markDone = async () => {
    await flush(true, { completed: true });
    setShowSummary(true);
  };

  const goBack = () => {
    navigate({ to: "/roadmap/$id", params: { id: roadmapId } });
  };

  const chatInitial: ChatMessage[] = useMemo(() => {
    const topicTitle = search.topicTitle ?? "this topic";
    const kindLabel = activeKind === "video" ? "video" : "reading";
    return [
      {
        id: "intro",
        role: "assistant" as const,
        content: `You're studying **${topicTitle}** — ${activeTitle}. Ask me to explain anything from this ${kindLabel}, generate practice questions on it, or clarify tricky parts.`,
      },
    ];
  }, [search.topicTitle, activeTitle, activeKind]);

  if (isLoading) {
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="min-h-screen grid place-items-center">
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">Couldn't load the roadmap for this session.</p>
          <Button onClick={goBack}>Back</Button>
        </div>
      </div>
    );
  }

  const mm = String(Math.floor(timer.elapsedSeconds / 60)).padStart(2, "0");

  const ss = String(timer.elapsedSeconds % 60).padStart(2, "0");

  return (
    <div
      className="flex h-dvh flex-col"
      style={{
        // Reading Room — warm editorial dark theme, scoped to this page
        ["--rr-bg" as string]: "#0F0D0B",
        ["--rr-panel" as string]: "#161310",
        ["--rr-panel-2" as string]: "#1D1915",
        ["--rr-line" as string]: "#2A2520",
        ["--rr-ink" as string]: "#F2EADA",
        ["--rr-ink-dim" as string]: "#B8AC97",
        ["--rr-ink-mute" as string]: "#7B7261",
        ["--rr-amber" as string]: "#E8B478",
        ["--rr-amber-soft" as string]: "rgba(232,180,120,0.14)",
        ["--rr-sage" as string]: "#8BAE9A",
        backgroundColor: "var(--rr-bg)",
        color: "var(--rr-ink)",
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      {/* Top bar — editorial masthead */}
      <header
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 px-5 py-3.5"
        style={{ borderBottom: "1px solid var(--rr-line)", background: "linear-gradient(180deg, #12100E 0%, #0F0D0B 100%)" }}
      >
        <button
          type="button"
          onClick={goBack}
          aria-label="Back to roadmap"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8B478]"
          style={{ border: "1px solid var(--rr-line)", color: "var(--rr-ink-dim)" }}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="min-w-0">
          <h1
            className="truncate text-lg sm:text-xl font-semibold leading-tight"
            style={{
              fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
              color: "var(--rr-ink)",
              letterSpacing: "-0.01em",
            }}
          >
            {search.topicTitle ?? data.roadmap.title}
          </h1>
        </div>


        <div className="flex items-center gap-2">
          <span
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs"
            style={{
              border: "1px solid var(--rr-line)",
              background: "var(--rr-panel)",
              color: "var(--rr-ink-dim)",
            }}
          >
            <Clock className="h-3 w-3" style={{ color: "var(--rr-amber)" }} /> {mm}:{ss}
          </span>
          <button
            type="button"
            onClick={() => setRailOpen((v) => !v)}
            aria-label={railOpen ? "Hide Atlas" : "Show Atlas"}
            className="hidden lg:grid h-9 w-9 place-items-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8B478]"
            style={{ border: "1px solid var(--rr-line)", color: "var(--rr-ink-dim)" }}
          >
            {railOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={markDone}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-transform hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F0D0B]"
            style={{
              background: "linear-gradient(180deg, #F0C48A, #E8B478)",
              color: "#1A1410",
              boxShadow: "0 8px 24px -12px rgba(232,180,120,0.5), inset 0 1px 0 rgba(255,255,255,0.25)",
            }}
          >
            <Check className="h-4 w-4" /> Mark done
          </button>
        </div>
      </header>

      {/* Tabs — subtle serif-tinged pills */}
      {hasVideo && hasDoc && (
        <div
          role="tablist"
          aria-label="Study resources"
          className="flex items-center gap-1 px-5"
          style={{ borderBottom: "1px solid var(--rr-line)", background: "var(--rr-bg)" }}
        >
          <RRTab id="resource-tab-video" active={tab === "video"} onClick={() => switchTab("video")} onKeyDown={(event) => handleResourceTabKeyDown(event, "video")} icon={<Play className="h-3.5 w-3.5" />} label="Video" done={videoDone} />
          <RRTab id="resource-tab-notes" active={tab === "notes"} onClick={() => switchTab("notes")} onKeyDown={(event) => handleResourceTabKeyDown(event, "notes")} icon={<FileText className="h-3.5 w-3.5" />} label="Notes" done={docDone} />
        </div>
      )}

      {/* Split layout — reader + collapsible atlas rail */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Reader pane */}
        <div
          id={hasVideo && hasDoc ? "resource-panel" : undefined}
          role={hasVideo && hasDoc ? "tabpanel" : undefined}
          aria-labelledby={hasVideo && hasDoc ? `resource-tab-${tab}` : undefined}
          tabIndex={hasVideo && hasDoc ? 0 : undefined}
          className="relative flex min-h-0 flex-1 flex-col"
          style={{ background: "var(--rr-bg)" }}
        >
          {/* Vignette top/bottom to frame the reading column */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-8" style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.35), transparent)" }} />
          {activeUrl ? (
            tab === "video" ? (
              <LearningHubVideo
                url={activeUrl}
                title={activeTitle}
                onMetrics={onVideoMetrics}
                canAccrue={canAccrue}
              />
            ) : (
              <LearningHubDoc
                url={activeUrl}
                title={activeTitle}
                onMetrics={onDocMetrics}
                canAccrue={canAccrue}
                onAskAtlas={() => setDocAtlasOpen(true)}
              />
            )
          ) : (
            <div className="grid flex-1 place-items-center p-6 text-sm" style={{ color: "var(--rr-ink-mute)" }}>
              No resource selected.
            </div>
          )}
        </div>

        {/* Atlas rail */}
        {railOpen && (
          <aside
            className="hidden lg:flex lg:w-[380px] shrink-0 flex-col min-h-0"
            style={{
              borderLeft: "1px solid var(--rr-line)",
              background: "linear-gradient(180deg, var(--rr-panel) 0%, var(--rr-panel-2) 100%)",
            }}
          >
            <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: "1px solid var(--rr-line)" }}>
              <div className="flex items-center gap-2">
                <div
                  className="grid h-7 w-7 place-items-center rounded-full"
                  style={{ background: "var(--rr-amber-soft)", color: "var(--rr-amber)" }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <div>
                  <div className="text-sm font-semibold" style={{ fontFamily: "'Fraunces', Georgia, serif" }}>
                    Atlas
                  </div>
                  <div className="text-[10px] uppercase tracking-widest" style={{ color: "var(--rr-ink-mute)", fontFamily: "'JetBrains Mono', monospace" }}>
                    Your study companion
                  </div>
                </div>
              </div>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px]"
                style={{ background: "rgba(139,174,154,0.14)", color: "var(--rr-sage)" }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--rr-sage)" }} />
                online
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <AtlasChat
                roadmapId={roadmapId}
                initialMessages={chatInitial}
                introMessage={chatInitial[0].content}
                onPlanUpdate={() => qc.invalidateQueries({ queryKey: ["roadmap", roadmapId] })}
              />
            </div>
          </aside>
        )}

        {/* Mobile Atlas trigger */}
        <MobileAtlas roadmapId={roadmapId} chatInitial={chatInitial} />
      </div>

      {/* Bottom status ribbon */}
      <div
        className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs"
        style={{ borderTop: "1px solid var(--rr-line)", background: "var(--rr-panel)", color: "var(--rr-ink-dim)" }}
      >
        <div className="flex items-center gap-2">
          <RRChip label="Video" done={videoDone} disabled={!hasVideo} />
          <RRChip label="Notes" done={docDone} disabled={!hasDoc} />
        </div>
        <div className="hidden sm:flex items-center gap-3 font-mono" style={{ color: "var(--rr-ink-mute)" }}>
          {hasVideo && <span>video {Math.round(videoMetrics.percent)}%</span>}
          {hasDoc && <span>read {Math.round(docMetrics.scrollPct)}%</span>}
          <span className="inline-flex items-center gap-1" style={{ color: "var(--rr-amber)" }}>
            <Clock className="h-3 w-3" /> {mm}:{ss}
          </span>
        </div>
      </div>


      {/* Welcome back dialog */}
      <AlertDialog open={welcomeBackMs != null} onOpenChange={(v) => !v && setWelcomeBackMs(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Welcome back!</AlertDialogTitle>
            <AlertDialogDescription>
              You were away for {welcomeBackMs ? Math.round(welcomeBackMs / 60_000) : 0} minute
              {welcomeBackMs && welcomeBackMs >= 120_000 ? "s" : ""}. Did you finish the{" "}
              {activeKind === "video" ? "video" : "reading"}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setWelcomeBackMs(null)}>Not yet</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                setWelcomeBackMs(null);
                await flush(true, { completed: true });
                toast.success("Marked complete");
              }}
            >
              Yes, I finished
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SessionSummary
        open={showSummary}
        onOpenChange={setShowSummary}
        totalSeconds={timer.elapsedSeconds}
        videoPct={hasVideo ? videoMetrics.percent : null}
        docPct={hasDoc ? docMetrics.scrollPct : null}
        atlasQuestions={0}
        hasNext={!!nextTopic}
        onBack={goBack}
        onNext={() => {
          setShowSummary(false);
          if (nextTopic) {
            navigate({
              to: "/learn/$roadmapId/$topicId",
              params: { roadmapId, topicId: nextTopic.key },
              search: { topicTitle: nextTopic.title },
            });
          } else {
            goBack();
          }
        }}
      />

      {/* Ask-Atlas slide-in drawer, sits above the doc fullscreen overlay */}
      <Dialog open={docAtlasOpen} onOpenChange={setDocAtlasOpen}>
        <DialogContent className="!fixed !inset-y-0 !right-0 !left-auto !top-0 !h-dvh !w-full !max-w-md !translate-x-0 !translate-y-0 !gap-0 flex flex-col overflow-hidden rounded-none border-l border-border bg-background p-0 [&>button]:hidden">
          <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
            <MessageCircle className="h-4 w-4 text-primary" />
            <DialogTitle className="text-sm font-semibold">Ask Atlas</DialogTitle>
          </div>
          <DialogDescription className="sr-only">
            Chat with Atlas about the reading while keeping your study session open.
          </DialogDescription>
          <div className="flex-1 min-h-0">
            <AtlasChat
              roadmapId={roadmapId}
              initialMessages={chatInitial}
              introMessage={chatInitial[0].content}
              onPlanUpdate={() => qc.invalidateQueries({ queryKey: ["roadmap", roadmapId] })}
              onClose={() => setDocAtlasOpen(false)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TabButton({
  id,
  active,
  onClick,
  onKeyDown,
  icon,
  label,
  done,
}: {
  id: string;
  active: boolean;
  onClick: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void;
  icon: React.ReactNode;
  label: string;
  done: boolean;
}) {
  return (
    <button
      type="button"
      id={id}
      role="tab"
      aria-selected={active}
      aria-controls="resource-panel"
      tabIndex={active ? 0 : -1}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className="relative inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8B478]"
      style={{
        color: active ? "var(--rr-amber)" : "var(--rr-ink-mute)",
        fontFamily: "'JetBrains Mono', monospace",
        letterSpacing: "0.06em",
      }}
    >
      {icon} <span className="uppercase">{label}</span>
      {done && <Check className="h-3 w-3" style={{ color: "var(--rr-sage)" }} />}
      {active && (
        <span
          className="absolute inset-x-2 -bottom-px h-[2px] rounded-t-full"
          style={{ background: "linear-gradient(90deg, transparent, var(--rr-amber), transparent)" }}
        />
      )}
    </button>
  );
}

function RRTab(props: {
  id: string;
  active: boolean;
  onClick: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void;
  icon: React.ReactNode;
  label: string;
  done: boolean;
}) {
  return <TabButton {...props} />;
}

function Chip({ label, done, disabled }: { label: string; done: boolean; disabled?: boolean }) {
  const bg = disabled
    ? "transparent"
    : done
      ? "rgba(139,174,154,0.14)"
      : "rgba(232,180,120,0.08)";
  const fg = disabled
    ? "var(--rr-ink-mute)"
    : done
      ? "var(--rr-sage)"
      : "var(--rr-ink-dim)";
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium"
      style={{
        background: bg,
        color: fg,
        border: disabled ? "1px dashed var(--rr-line)" : "1px solid transparent",
        fontFamily: "'JetBrains Mono', monospace",
        letterSpacing: "0.05em",
      }}
    >
      {done && !disabled && <Check className="h-3 w-3" />} {label}
    </span>
  );
}

function RRChip(props: { label: string; done: boolean; disabled?: boolean }) {
  return <Chip {...props} />;
}

function MobileAtlas({
  roadmapId,
  chatInitial,
}: {
  roadmapId: string;
  chatInitial: ChatMessage[];
}) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="lg:hidden fixed bottom-16 right-4 grid h-12 w-12 place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow z-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        aria-label="Open Atlas chat"
      >
        <MessageCircle className="h-5 w-5" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="!fixed !inset-x-0 !bottom-0 !left-0 !top-12 !h-[calc(100dvh-3rem)] !w-full !max-w-none !translate-x-0 !translate-y-0 !gap-0 flex flex-col overflow-hidden rounded-t-3xl border-border p-0 glass [&>button]:hidden">
            <DialogTitle className="sr-only">Atlas study companion</DialogTitle>
            <DialogDescription className="sr-only">
              Ask questions about your current study topic.
            </DialogDescription>
            <AtlasChat
              roadmapId={roadmapId}
              initialMessages={chatInitial}
              introMessage={chatInitial[0].content}
              onPlanUpdate={() => qc.invalidateQueries({ queryKey: ["roadmap", roadmapId] })}
              onClose={() => setOpen(false)}
            />
        </DialogContent>
      </Dialog>
    </>
  );
}
