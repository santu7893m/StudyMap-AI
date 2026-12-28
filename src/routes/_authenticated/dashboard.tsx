import {Resume} from "@/components/app/Resume"
import {StudyExport} from "@/components/app/StudyExport"
import {Studio} from "@/components/app/Studio"
import {progressStats} from "@/components/app/roadmap-progress"
import {survivalProgressStats} from "@/components/app/survival-progress"
import {DailyStats,Trends,Summit} from "@/components/app/StudyViews"
import {sessionLabel} from "@/lib/local-days"
import {StudyTools} from "@/components/app/StudyTools"
import {Reviews,useReviews} from "@/components/app/Reviews";
import {dayKey} from "@/lib/review"
import { readDraft } from "@/lib/plan-draft";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { listRoadmaps, deleteRoadmap } from "@/lib/roadmaps.functions";
import { deleteMyAccount } from "@/lib/account.functions";
import { getDashboardOverview } from "@/lib/study.functions";
import { getMissionControl } from "@/lib/mission.functions";
import { refreshAfterRoadmapChange } from "@/lib/study-queries";
import { Logo } from "@/components/app/Logo";
import { PomodoroTimer } from "@/components/app/PomodoroTimer";
import { TasksPanel } from "@/components/app/TasksPanel";
import { ExamCountdowns } from "@/components/app/ExamCountdowns";
import { AIRecommendations } from "@/components/app/AIRecommendations";
import { AtlasMemoriesPanel } from "@/components/app/AtlasMemoriesPanel";
import {
  MissionControlSkeleton,
  MissionControlError,
} from "@/components/app/MissionControl";
import {
  PredictedScore,
  PredictedScoreSkeleton,
  PredictedScoreError,
} from "@/components/app/PredictedScore";
import { Input } from "@/components/ui/input";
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
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import {
  BookOpen,
  Brain,
  Trash2,
  LogOut,
  ArrowRight,
  Search,
  Map as MapIcon,
  Sparkles,
  Rocket,
  GraduationCap,
  ChevronDown,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { roadmapLibraryMatches } from "@/lib/library-search";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — StudyMap AI" }] }),
  component: Dashboard,
});

function Dashboard() {
  const [clock,tick]=useState(()=>new Date())
  useEffect(()=>{const refresh=()=>tick(new Date());const id=setInterval(refresh,30000);window.addEventListener("focus",refresh);refresh();return ()=>{clearInterval(id);window.removeEventListener("focus",refresh)}},[])
  const date=dayKey(clock)
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
  const fetchRoadmaps = useServerFn(listRoadmaps);
  const fetchOverview = useServerFn(getDashboardOverview);
  const fetchMission = useServerFn(getMissionControl);
  const delRoadmap = useServerFn(deleteRoadmap);
  const deleteAccount = useServerFn(deleteMyAccount);
  const qc = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    const draft = readDraft();
    if (draft)
      void navigate({
        to: draft.kind === "exam" ? "/exam" : "/skill",
        replace: true,
      });
  }, [navigate]);

  const {
    data: roadmaps = [],
    isLoading,
    isError: roadmapsError,
    refetch: refetchRoadmaps,
  } = useQuery({
    queryKey: ["roadmaps"],
    queryFn: () => fetchRoadmaps(),
  });
  const {
    data: overview,
    isError: overviewError,
    refetch: refetchOverview,
  } = useQuery({ queryKey: ["dashboard",date,zone], queryFn: () => fetchOverview() });
  const {
    data: mission,
    isLoading: missionLoading,
    isError: missionError,
    refetch: refetchMission,
  } = useQuery({ queryKey: ["mission",date,zone], queryFn: () => fetchMission() });

  const views = ["Today", "Roadmaps", "Progress", "Atlas","Library"] as const;
  const [view, setView] = useState<(typeof views)[number]>("Today");
  const next = mission?.nextTopic;
  const current = mission?.primaryRoadmap;
  const currentId = next?.roadmap_id ?? current?.id;
  const due=useReviews().data?.find(row=>row.roadmap_id===currentId&&row.lapses>0&&row.due_date<=dayKey()&&/^\d+-\d+-\d+$/.test(row.topic_id))
  const progress = mission?.activeProgress ?? current;

  const tasks = (overview?.tasks ?? [])
    .filter(
      (t) =>
        t.status === "pending" || (t.status === "done" && t.due_date === date),
    )
    .sort(
      (a, b) =>
        Number(a.status === "done") - Number(b.status === "done") ||
        a.due_date.localeCompare(b.due_date),
    );
  const today = tasks.filter((t) => t.due_date === date);
  const done = today.filter((t) => t.status === "done").length;
  const action =
    "rounded-xl bg-teal-300 px-5 py-3 font-bold text-slate-950 hover:bg-teal-200";
  const [query, setQuery] = useState("");
  const [user, setUser] = useState<{
    name: string;
    email: string;
    initials: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (!u) return;
      const name =
        (u.user_metadata?.full_name as string) ||
        (u.user_metadata?.name as string) ||
        (u.email?.split("@")[0] ?? "Student");
      const initials = name
        .split(/\s+/)
        .map((p: string) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
      setUser({ name, email: u.email ?? "", initials });
    });
  }, []);

  const rename=useMutation({mutationFn:async({id,title}:{id:string;title:string})=>{
const {error}=await supabase.from("roadmaps").update({title}).eq("id",id).select("id").single()
if(error)throw error
},onSuccess:(_,v)=>refreshAfterRoadmapChange(qc,v.id),onError:()=>toast.error("Could not rename this roadmap.")})
const removeMut = useMutation({
    mutationFn: async (id: string) => delRoadmap({ data: { id } }),
    onSuccess: async (_,id) => {
      await refreshAfterRoadmapChange(qc,id,true);
      toast.success("Roadmap deleted");
    },
  });

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await deleteAccount();
      await qc.cancelQueries();
      qc.clear();
      await supabase.auth.signOut();
      toast.success("Your account and all data have been permanently deleted.");
      navigate({ to: "/", replace: true });
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : "Failed to delete account. Please try again.",
      );
      setDeletingAccount(false);
    }
  };

  const greeting=clock.getHours()<12?"Good morning":clock.getHours()<18?"Good afternoon":"Good evening"
  const heading=sessionLabel(due?.topic_title||next?.title||current?.title||"Create your first study plan",next?.phase||"")
  const course=next?.roadmap_title?.split(" · ")[0]
  const filtered = useMemo(
    () => roadmapLibraryMatches(roadmaps, query),
    [roadmaps, query],
  );

  const stats = overview?.stats ?? {
    xp_total: 0,
    level: 1,
    current_streak: 0,
    longest_streak: 0,
  };
  const firstName = user?.name?.split(" ")[0] ?? "there";

  return (
    <div
      className="relative min-h-screen overflow-x-hidden"
      style={{ background: "#080f1b" }}
    >
      {/* NAV */}
      <header
        className="sticky top-0 z-30 backdrop-blur-xl"
        style={{
          background: "rgba(8,15,27,0.94)",
          borderBottom: "1px solid rgba(139,92,246,0.12)",
        }}
      >
        <div className="mx-auto flex max-w-[1220px] items-center gap-3 px-4 py-3.5 md:px-6">
          <Logo />
          <div className="ml-2 hidden md:flex md:ml-4 flex-1 max-w-xl relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search your roadmaps"
              value={query}
              onFocus={() => setView("Roadmaps")}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your roadmaps..."
              className="h-11 pl-10 rounded-xl border-0 focus-visible:ring-1 focus-visible:ring-[#8B5CF6]/40"
              style={{
                background: "rgba(255,255,255,0.03)",
                boxShadow: "inset 0 0 0 1px rgba(139,92,246,0.14)",
              }}
            />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold font-mono"
              style={{
                borderColor: "rgba(198,255,61,0.35)",
                background: "rgba(198,255,61,0.08)",
                color: "#C6FF3D",
              }}
            >
              <Sparkles className="h-3 w-3" /> {stats.xp_total ?? 0} XP · L
              {stats.level ?? 1}
            </span>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="flex min-h-11 items-center gap-2 rounded-xl border pl-1 pr-2.5 py-1 transition hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/60"
                  style={{ borderColor: "rgba(139,92,246,0.18)" }}
                >
                  <span
                    className="grid h-8 w-8 place-items-center rounded-lg text-xs font-bold text-white"
                    style={{
                      background:
                        "linear-gradient(135deg, #0099FF, #8B5CF6 60%, #00C9A7)",
                    }}
                  >
                    {user?.initials ?? "··"}
                  </span>
                  <span className="hidden sm:block text-sm font-semibold">
                    {firstName}
                  </span>
                  <ChevronDown
                    className="hidden sm:block h-3.5 w-3.5 text-muted-foreground"
                    aria-hidden="true"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <div className="px-2 py-2">
                  <div className="text-sm font-semibold">
                    {user?.name ?? "Student"}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {user?.email}
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={signOut}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="h-4 w-4 mr-2" /> Sign out
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    setDeleteConfirm("");
                    setShowDeleteAccount(true);
                  }}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" /> Delete account
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="relative z-10 mx-auto max-w-[1220px] px-4 py-8 md:px-6 md:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p suppressHydrationWarning className="mb-1 text-sm font-medium text-teal-300">{clock.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})} · {clock.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}</p><h1 suppressHydrationWarning className="font-display text-2xl font-bold sm:text-3xl">
          {greeting}, {firstName}
        </h1></div>
        <StudyTools/></div>
        <nav
          aria-label="Dashboard sections"
          className="mb-6 mt-4 flex flex-wrap gap-1 border-b border-slate-700/70 sm:gap-6"
        >
          {views.map((v) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className="min-h-12 flex-1 border-b-2 border-transparent px-1 text-sm font-semibold text-slate-400 hover:text-white aria-pressed:border-teal-300 aria-pressed:text-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-300 sm:flex-none sm:px-3 sm:text-base"
            >
              {v}
            </button>
          ))}
        </nav>
        {view==="Library"&&<><StudyExport plans={roadmaps}/><Studio plans={roadmaps}/></>}
        {!isLoading&&!roadmapsError&&!roadmaps.length&&view==="Today"&&<section className="mb-5 rounded-2xl border border-teal-300/20 bg-teal-300/5 p-6"><h2 className="text-xl font-bold">Build your first study routine</h2><p className="my-3">Choose a skill or exam. Set a daily time budget and connect your AI provider. Save key ideas as cards in Library to practise later.</p><div className="flex flex-wrap gap-5 text-teal-200"><Link to="/skill">Learn a skill</Link><Link to="/exam">Prepare for an exam</Link><button onClick={()=>setView("Library")}>Explore Library</button></div></section>}
        <div hidden={view !== "Today"}><Resume/>
          <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_375px]">
          {missionLoading ? (
            <MissionControlSkeleton />
          ) : missionError ? (
            <MissionControlError onRetry={() => refetchMission()} />
          ) : (
            <section className="relative isolate flex min-h-[300px] flex-col justify-center overflow-hidden rounded-3xl border border-teal-300/20 bg-gradient-to-br from-[#143846] to-[#10233a] p-5 sm:p-8"><Summit/><div className="relative sm:max-w-[65%]">
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm font-semibold text-teal-200">
                <span>
                  {next
                    ? (due?"Review due":course||"Next lesson")
                    : current
                      ? "Your roadmap"
                      : "Get started"}
                </span>
                {mission?.primaryExam && (
                  <span>
                    {mission.primaryExam.name} ·{" "}
                    {mission.primaryExam.days_left === 0
                      ? "Today"
                      : mission.primaryExam.days_left + " days left"}
                  </span>
                )}
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold leading-tight [overflow-wrap:anywhere] sm:text-3xl">
                {heading.name}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {due?"Review a missed question before continuing your plan.":next
                  ? [next.phase?.split(" · ")[0],"Day "+next.day,heading.task].filter(Boolean).join("  ·  ")
                  : current
                    ? current.total > 0 && current.done === current.total
                      ? "All topics complete. Revisit the material when you want a refresher."
                      : "Open your plan to review the material."
                    : "Choose an exam or skill to get a daily schedule."}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {currentId ? (
                  <>
                    <Link
                      className={action}
                      to="/roadmap/$id"
                      params={{ id: currentId }}
                      hash={due?"topic-"+due.topic_id:next ? "topic-" + next.key : undefined}
                    >
                      {due?"Review topic":next ? "Start studying" : "Open roadmap"}
                    </Link>
                    <Link
                      className="rounded-xl border border-slate-500 px-5 py-3 font-semibold hover:bg-slate-800"
                      to="/roadmap/$id"
                      params={{ id: currentId }}
                      hash="atlas"
                    >
                      Ask Atlas
                    </Link>
                  </>
                ) : (
                  <>
                    <Link className={action} to="/exam">
                      Prepare for an exam
                    </Link>
                    <Link
                      className="rounded-xl border border-slate-500 px-5 py-3"
                      to="/skill"
                    >
                      Learn a skill
                    </Link>
                  </>
                )}
              </div>
              </div>
            </section>
          )}
          <div className="min-w-0 [&>div]:h-full"><PomodoroTimer/></div>
          </div>
          <div className="mt-4">{overview&&<DailyStats minutes={overview.week.at(-1)?.minutes??0} streak={stats.current_streak??0} done={done} total={today.length} pct={progress?.total?progress.completionPct:undefined}/>}</div>
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              {overviewError ? (
                <button className={action} onClick={() => refetchOverview()}>
                  Retry loading tasks
                </button>
              ) : overview ? (
                <TasksPanel tasks={tasks} />
              ) : (
                <p>Loading tasks…</p>
              )}
            </div>
            <div className="min-w-0 [&>section]:mt-0">
              {roadmapsError ? (
                <div role="alert" className="rounded-xl border border-destructive/30 p-4 text-sm">
                  <p>Could not load your roadmaps, so review items may be incomplete.</p>
                  <button className="mt-2 underline" onClick={() => refetchRoadmaps()}>
                    Retry loading roadmaps
                  </button>
                </div>
              ) : (
                <Reviews plans={roadmaps}/>
              )}
            </div>
          </div>
        </div>
        {view === "Progress" && (
          <>
            <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
             <div>{overviewError?<button className={action} onClick={()=>refetchOverview()}>Retry progress</button>:overview?<Trends days={overview.days90} xp={stats.xp_total??0} level={stats.level??1} streak={stats.current_streak??0} activity={overview.activity} analyticsAvailable={overview.analyticsAvailable}/>:<p>Loading progress…</p>}</div>
             <div className="min-w-0 space-y-4">
               <ExamCountdowns exams={overview?.exams??[]} roadmaps={roadmaps}/>
               <section className="rounded-3xl border border-slate-700/60 bg-[#101a29] p-5"><h2 className="mb-4 font-display text-lg font-bold">Roadmap progress</h2>
               {roadmapsError ? (
                 <div role="alert" className="text-sm">
                   <p>Could not load roadmap progress.</p>
                   <button className="mt-2 underline" onClick={() => refetchRoadmaps()}>
                     Retry loading roadmaps
                   </button>
                 </div>
               ) : roadmaps.slice(0,5).map(plan=>{
                 const raw=(plan.plan??{}) as Record<string,any>
                 const flags=(plan.progress??{}) as Record<string,boolean>
                 const result=raw?.kind==="survival"?survivalProgressStats(raw as any,flags):progressStats(raw as any,flags)
                 return <Link key={plan.id} to="/roadmap/$id" params={{id:plan.id}} className="mb-4 block text-sm last:mb-0"><div className="flex items-start justify-between gap-3"><span className="min-w-0 break-words">{plan.title}</span><span className="shrink-0 text-teal-200">{result.total?result.done+" / "+result.total:"—"}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded bg-slate-700"><div className="h-full bg-teal-300" style={{width:(result.pct||0)+"%"}}/></div></Link>
               })}
               {!roadmapsError&&!roadmaps.length&&<p className="text-sm text-slate-400">Create your first roadmap to track completed topics.</p>}
               {roadmaps.length>5&&<button className="text-sm text-teal-300" onClick={()=>setView("Roadmaps")}>View all roadmaps</button>}</section>
             </div>
            </section>
            {/* PREDICTED SCORE + RADAR + WEAKEST 3 — exam-mode roadmaps only */}
            {missionLoading ? (
              <section className="mt-6">
                <PredictedScoreSkeleton />
              </section>
            ) : missionError ? (
              <section className="mt-6">
                <PredictedScoreError onRetry={() => refetchMission()} />
              </section>
            ) : mission && mission.totalTopics>0 && mission.predictedScore==null ? <p className="my-5 rounded-xl border p-5">Estimated readiness · Not enough data yet. Complete {Math.min(2,mission.totalTopics)} exam topics and log at least 15 minutes of study this week.</p> : mission?.predictedScore != null ? (
              <section className="mt-6">
                <PredictedScore
                  predictedScore={mission.predictedScore}
                  globalCompletionPct={mission.globalCompletionPct ?? 0}
                  totalTopics={mission.totalTopics ?? 0}
                  totalDone={mission.totalDone ?? 0}
                  week7Minutes={mission.week7Minutes ?? 0}
                  radar={mission.radar ?? []}
                  weakest3={mission.weakest3 ?? []}
                />
              </section>
            ) : null}

          </>
        )}
        {view === "Atlas" && (
          <div className="grid gap-6 md:grid-cols-2">
            {isLoading?<p>Loading study progress…</p>:roadmapsError?<button onClick={()=>void refetchRoadmaps()}>Retry loading recommendations</button>:<AIRecommendations roadmaps={roadmaps} />}
            <AtlasMemoriesPanel />
          </div>
        )}
        {view === "Roadmaps" && (
          <>
            <Input
              className="md:hidden"
              placeholder="Search your roadmaps"
              aria-label="Search roadmaps"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {/* YOUR ROADMAPS */}
            <section className="mt-6">
              <div className="flex items-end justify-between">
                <div>
                  <h2 className="font-display text-2xl font-bold md:text-3xl">
                    Your roadmaps
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Everything you're learning, in one place.
                  </p>
                </div>
                {!roadmapsError && roadmaps.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    {filtered.length} of {roadmaps.length}
                  </div>
                )}
              </div>

              {isLoading && (
                <p role="status" className="mt-6 text-sm text-muted-foreground">Loading roadmaps…</p>
              )}

              {roadmapsError && (
                <div role="alert" className="mt-6 rounded-2xl border border-destructive/30 p-5">
                  <p>Could not load your saved roadmaps. Your plans have not been deleted.</p>
                  <button className="mt-3 underline" onClick={() => refetchRoadmaps()}>
                    Retry loading roadmaps
                  </button>
                </div>
              )}

              {!isLoading && !roadmapsError && roadmaps.length === 0 && (
                <div
                  className="relative mt-6 overflow-hidden rounded-3xl border p-10 md:p-14 text-center"
                  style={{
                    borderColor: "rgba(139,92,246,0.18)",
                    background:
                      "radial-gradient(800px circle at 50% 0%, rgba(139,92,246,0.10), transparent 60%), #0B0F1C",
                  }}
                >
                  <div className="relative mx-auto h-28 w-28">
                    <div
                      className="absolute inset-0 rounded-3xl blur-2xl opacity-60"
                      style={{
                        background:
                          "linear-gradient(135deg, #0099FF, #8B5CF6, #00C9A7)",
                      }}
                    />
                    <div
                      className="relative grid h-full w-full place-items-center rounded-3xl"
                      style={{
                        background:
                          "linear-gradient(135deg, #0099FF, #8B5CF6 55%, #00C9A7)",
                      }}
                    >
                      <MapIcon className="h-14 w-14 text-white" />
                    </div>
                  </div>
                  <h3 className="mt-7 font-display text-2xl md:text-3xl font-extrabold">
                    Your journey starts here
                  </h3>
                  <p className="mx-auto mt-3 max-w-md text-sm md:text-base text-muted-foreground">
                    Create your first AI-powered plan. Atlas will guide you
                    step-by-step. 🚀
                  </p>
                  <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                    <Link
                      to="/exam"
                      className="group inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white transition hover:-translate-y-0.5"
                      style={{
                        background: "linear-gradient(135deg, #0099FF, #8B5CF6)",
                        boxShadow: "0 10px 30px -10px rgba(0,153,255,0.55)",
                      }}
                    >
                      <GraduationCap className="h-4 w-4" /> Prep for an Exam{" "}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/skill"
                      className="group inline-flex items-center justify-center gap-2 rounded-xl border px-6 py-3.5 text-sm font-semibold transition hover:-translate-y-0.5"
                      style={{
                        borderColor: "rgba(0,201,167,0.4)",
                        background: "rgba(0,201,167,0.06)",
                        color: "#5EEAD4",
                      }}
                    >
                      <Rocket className="h-4 w-4" /> Learn a Skill{" "}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              )}

              {!isLoading && !roadmapsError && roadmaps.length > 0 && (
                <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((r, i) => {
                    const progress = (r.progress ?? {}) as Record<
                      string,
                      boolean
                    >;
                    // Derive the true topic total from the plan, not from the
                    // progress dict (which only holds keys the user has toggled).
                    const planAny = (r.plan ?? {}) as Record<string, unknown>;
                    const isSurvivalPlan = planAny.kind === "survival";
                    let total = 0;
                    if (isSurvivalPlan) {
                      const sections = (planAny.sections ?? []) as Array<{
                        items?: unknown[];
                      }>;
                      sections.forEach((s) => {
                        total += s.items?.length ?? 0;
                      });
                    } else {
                      const phases = (planAny.phases ?? []) as Array<{
                        days?: Array<{ topics?: unknown[] }>;
                      }>;
                      phases.forEach((p) =>
                        p.days?.forEach((d) => {
                          total += d.topics?.length ?? 0;
                        }),
                      );
                    }
                    // Fallback if the plan is empty or malformed
                    if (total === 0) total = Object.keys(progress).length;
                    const done = Object.values(progress).filter(Boolean).length;
                    const pct = total
                      ? Math.round((Math.min(done, total) / total) * 100)
                      : 0;
                    const isExam = r.mode === "exam";
                    const isSurvival = isExam && /survival/i.test(r.title);
                    const badge = isSurvival
                      ? {
                          label: "Survival Mode",
                          bg: "rgba(255,217,61,0.14)",
                          fg: "#FFD93D",
                        }
                      : isExam
                        ? {
                            label: "Exam Prep",
                            bg: "rgba(0,153,255,0.14)",
                            fg: "#60A5FA",
                          }
                        : {
                            label: "Skill",
                            bg: "rgba(139,92,246,0.16)",
                            fg: "#A78BFA",
                          };
                    const accent = isExam ? "#0099FF" : "#8B5CF6";
                    const accent2 = isExam ? "#8B5CF6" : "#00C9A7";
                    return (
                      <motion.div
                        key={r.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.04 }}
                      >
                        <article
                          className="group relative block overflow-hidden rounded-2xl border p-5 transition-all hover:-translate-y-1"
                          style={{
                            background:
                              "linear-gradient(180deg, rgba(255,255,255,0.02), transparent), #0B0F1C",
                            borderColor: "rgba(139,92,246,0.16)",
                          }}
                        >
                          <div
                            className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full blur-3xl opacity-0 transition-opacity group-hover:opacity-60"
                            style={{ background: accent }}
                          />
                          <div className="relative flex items-start justify-between gap-2">
                            <div
                              className="grid h-10 w-10 place-items-center rounded-xl"
                              style={{
                                background: `linear-gradient(135deg, ${accent}, ${accent2})`,
                              }}
                            >
                              {isExam ? (
                                <BookOpen className="h-5 w-5 text-white" />
                              ) : (
                                <Brain className="h-5 w-5 text-white" />
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className="inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider"
                                style={{
                                  background: badge.bg,
                                  color: badge.fg,
                                }}
                              >
                                {badge.label}
                              </span>
                              <button
                                type="button"
                                aria-label={`Delete roadmap ${r.title} ${r.id.slice(0,6)}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  setDeleteTarget({ id: r.id, title: r.title });
                                }}
                                className="grid h-9 w-9 place-items-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/60"
                              >
                                <Trash2
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </div>
                          <h3 className="relative mt-4 font-display text-[17px] font-bold tracking-tight leading-snug line-clamp-2">
                            {r.title}
                          </h3>
                          <div className="relative mt-1 text-[11px] text-muted-foreground">
                            {planAny.generation==="rules"?"Starter plan":"AI plan"} · Created {new Date(r.created_at).toLocaleString()} · {r.id.slice(0,6)}
                          </div>
                          <div
                            className="relative mt-4 h-1.5 rounded-full overflow-hidden"
                            role="progressbar"
                            aria-label={`Roadmap progress: ${r.title}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={pct}
                            aria-valuetext={`${pct}% complete, ${done} of ${total} topics`}
                            style={{ background: "rgba(255,255,255,0.06)" }}
                          >
                            <div
                              aria-hidden="true"
                              className="h-full transition-all"
                              style={{
                                width: `${pct}%`,
                                background: `linear-gradient(90deg, ${accent}, ${accent2})`,
                              }}
                            />
                          </div>
                          <div className="relative mt-2 flex items-center justify-between text-xs">
                            <span className="font-mono text-muted-foreground">
                              {pct}% · {done}/{total} topics
                            </span>
                            <button type="button" disabled={rename.isPending} aria-label={"Rename "+r.title+" "+r.id.slice(0,6)} className="px-2 py-3 underline" onClick={()=>{const title=window.prompt("Rename roadmap",r.title)?.trim();if(title&&title!==r.title){if(title.length>200)return toast.error("Use 200 characters or fewer.");rename.mutate({id:r.id,title})}}}>Rename</button>
<Link className="rounded-lg bg-teal-300 px-4 py-3 font-bold text-slate-950" aria-label={"Open "+r.title+" "+r.id.slice(0,6)} to="/roadmap/$id" params={{id:r.id}}>Open</Link></div></article>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {!isLoading &&
                !roadmapsError &&
                roadmaps.length > 0 &&
                filtered.length === 0 && (
                  <div
                    role="status"
                    className="mt-6 rounded-2xl border border-slate-700/60 bg-[#101a29] p-5 text-sm"
                  >
                    <p>No roadmaps match "{query}".</p>
                    <button
                      type="button"
                      className="mt-3 rounded-lg px-3 py-2 text-teal-200 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
                      onClick={() => setQuery("")}
                    >
                      Clear search
                    </button>
                  </div>
                )}
            </section>
            {roadmaps.length > 0 && (
              <>
                {/* START SOMETHING NEW */}
                <section className="mt-12">
                  <div className="flex items-end justify-between">
                    <div>
                      <h2 className="font-display text-2xl font-bold md:text-3xl">
                        Start something new
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Choose an exam or skill to build a schedule.
                      </p>
                    </div>
                  </div>
                  <div className="mt-6 grid gap-5 md:grid-cols-2">
                    <BigQuickAction
                      to="/exam"
                      icon={<BookOpen className="h-6 w-6" />}
                      title="New Exam Plan"
                      desc="Upload your syllabus and get a day-by-day plan tuned to your exam date."
                      cta="Create exam plan"
                      gradient="linear-gradient(135deg, #0099FF 0%, #8B5CF6 100%)"
                      glow="rgba(0,153,255,0.35)"
                    />
                    <BigQuickAction
                      to="/skill"
                      icon={<Brain className="h-6 w-6" />}
                      title="New Skill Roadmap"
                      desc="A phased journey from beginner to expert, with curated resources & checkpoints."
                      cta="Create roadmap"
                      gradient="linear-gradient(135deg, #8B5CF6 0%, #00C9A7 100%)"
                      glow="rgba(0,201,167,0.30)"
                    />
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this roadmap?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget ? (
                <>
                  "{deleteTarget.title}" and all its progress will be removed.
                  This can't be undone.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) removeMut.mutate(deleteTarget.id);
                setDeleteTarget(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={showDeleteAccount}
        onOpenChange={(o) => {
          if (deletingAccount) return;
          setShowDeleteAccount(o);
          if (!o) setDeleteConfirm("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">
              Delete your account permanently?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm">
                <p>
                  This will permanently erase your profile, all roadmaps, chats
                  with Atlas, tasks, study sessions, and progress. This action{" "}
                  <strong>cannot be undone</strong>.
                </p>
                <p>
                  Type{" "}
                  <span className="font-mono font-semibold text-foreground">
                    DELETE
                  </span>{" "}
                  to confirm.
                </p>
                <Input
                  autoFocus
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="DELETE"
                  disabled={deletingAccount}
                />
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingAccount}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteConfirm !== "DELETE" || deletingAccount}
              onClick={(e) => {
                e.preventDefault();
                handleDeleteAccount();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingAccount ? "Deleting..." : "Delete forever"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BigQuickAction({
  to,
  icon,
  title,
  desc,
  cta,
  gradient,
  glow,
}: {
  to: "/exam" | "/skill";
  icon: React.ReactNode;
  title: string;
  desc: string;
  cta: string;
  gradient: string;
  glow: string;
}) {
  return (
    <Link
      to={to}
      className="group relative overflow-hidden rounded-2xl border p-6 md:p-7 transition-all hover:-translate-y-1"
      style={{
        background:
          "linear-gradient(180deg, rgba(255,255,255,0.02), transparent), #0B0F1C",
        borderColor: "rgba(139,92,246,0.18)",
      }}
    >
      <div
        className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full blur-3xl transition-opacity opacity-40 group-hover:opacity-80"
        style={{ background: glow }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-60"
        style={{ background: gradient }}
      />
      <div className="relative flex items-start gap-4">
        <div
          className="grid h-14 w-14 place-items-center rounded-2xl shadow-lg"
          style={{
            background: gradient,
            boxShadow: `0 10px 30px -10px ${glow}`,
          }}
        >
          <span className="text-white">{icon}</span>
        </div>
        <div className="flex-1">
          <h3 className="font-display text-xl font-bold">{title}</h3>
          <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
            {desc}
          </p>
        </div>
      </div>
      <div
        className="relative mt-6 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition group-hover:gap-3"
        style={{ background: gradient }}
      >
        {cta} <ArrowRight className="h-4 w-4" />
      </div>
    </Link>
  );
}

function formatRelative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}
