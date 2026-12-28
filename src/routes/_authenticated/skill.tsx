import {useSearchPause} from "@/lib/use-search-pause"
import {WeekOptions} from "@/components/app/TimelinePicker"
import {checkpoint,clearCheckpoint} from "@/lib/checkpoints"
import {toast as draftToast} from "sonner"
import {fillResources,topics} from "@/lib/resource-ready"
import {sourceHeaders} from "@/lib/discovery"
import {ResourceSetup} from "@/components/app/Sources"
import {useSyncExternalStore} from "react"
import {ApiKey,RoadmapConnection} from "@/components/app/ApiKey"
import {aiHeaders,subscribe,currentProvider} from "@/lib/personal-ai"
import {refreshAfterRoadmapChange} from "@/lib/study-queries";
import {readDraft, clearDraft} from "@/lib/plan-draft";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMutation,useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GEN_STAGES, GEN_SOFT_CEILINGS, creepStep } from "@/lib/gen-progress";
import { motion, AnimatePresence } from "framer-motion";
import {
  generateRoadmapAI,
  prefetchRoadmapResourcesStaged,
  saveRoadmapStaged,
} from "@/lib/roadmaps.functions";
import { LoadingScreen } from "@/components/app/LoadingScreen";
import { Logo } from "@/components/app/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import {
  Brain,
  ArrowRight,
  Sparkles,
  ArrowLeft,
  Clock,
  Calendar,
  Target,
  Wand2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Rocket,
  Code2,
} from "lucide-react";
import skillIllustration from "/skill-illustration.png?url";

export const Route = createFileRoute("/_authenticated/skill")({
  head: () => ({ meta: [{ title: "Skill Roadmap — StudyMap AI" }] }),
  component: SkillForm,
});

const SKILL_SUGGESTIONS = [
  "Python for Data Science",
  "UI/UX Design with Figma",
  "Digital Marketing",
  "React + TypeScript",
  "Machine Learning",
  "DevOps with AWS",
  "Video Editing",
  "Public Speaking",
  "Fusion 360",
];

const GOAL_SUGGESTIONS = [
  "Get a job",
  "Build a portfolio project",
  "Pass certification",
  "Switch career",
  "Freelancing",
  "Hobby",
];

const LEVELS = [
  { value: "beginner", label: "Beginner", emoji: "🌱", hint: "New to this" },
  { value: "intermediate", label: "Intermediate", emoji: "⚡", hint: "Know the basics" },
  { value: "advanced", label: "Advanced", emoji: "🚀", hint: "Going deeper" },
] as const;

type LearningStyle = "Visual" | "Hands-on Projects" | "Video Lectures" | "Reading" | "Mixed";
const STYLES: { value: LearningStyle; emoji: string }[] = [
  { value: "Visual", emoji: "👁️" },
  { value: "Hands-on Projects", emoji: "🛠️" },
  { value: "Video Lectures", emoji: "🎬" },
  { value: "Reading", emoji: "📖" },
  { value: "Mixed", emoji: "🎯" },
];

function SkillForm() {
  const navigate = useNavigate();
  const runAI = useServerFn(generateRoadmapAI);
  const runResources = useServerFn(prefetchRoadmapResourcesStaged);
  const qc=useQueryClient()
const draft=useRef<Awaited<ReturnType<typeof runAI>>|null>(null)
const {paused,toggleSearch,resumeSearch,beforeBatch}=useSearchPause()
const [resourceStatus,setResourceStatus]=useState("")
const attempt=useRef("")
const lock=useRef(false)
const provider=useSyncExternalStore(subscribe,currentProvider,()=>undefined)
const submitPlan=(retry=false)=>{if(lock.current)return;if(!currentProvider()){setGenError(null);return;}lock.current=true;if(!retry)draft.current=null;setResourceStatus("");if(!retry||!attempt.current)attempt.current=crypto.randomUUID();mut.mutate()}
const runSave = useServerFn(saveRoadmapStaged);
  const [genProgress, setGenProgress] = useState<number | undefined>(undefined);
  const [genError, setGenError] = useState<string | null>(null);
  // Live progress controller: creep smoothly toward each stage's soft ceiling
  // while it runs, then snap to the real ceiling when the stage completes.
  const genValueRef = useRef(0);
  const genTargetRef = useRef(0);
  const genTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopCreep = useCallback(() => {
    if (genTimerRef.current) {
      clearInterval(genTimerRef.current);
      genTimerRef.current = null;
    }
  }, []);

  const setGen = useCallback((v: number) => {
    genValueRef.current = v;
    setGenProgress(Math.round(v * 10) / 10);
  }, []);

  // Snap the bar to a real milestone reached by a completed stage.
  const snapTo = useCallback(
    (value: number) => {
      stopCreep();
      setGen(value);
    },
    [setGen, stopCreep],
  );

  // Continuously creep toward `softCeiling` while a stage is in flight.
  const creepTo = useCallback(
    (softCeiling: number) => {
      genTargetRef.current = softCeiling;
      if (genTimerRef.current) return;
      genTimerRef.current = setInterval(() => {
        const next = creepStep(genValueRef.current, genTargetRef.current);
        setGen(next);
        if (next >= genTargetRef.current) stopCreep();
      }, 120);
    },
    [setGen, stopCreep],
  );

  // Guarantee timers are cleared if the component unmounts mid-generation.
  useEffect(() => stopCreep, [stopCreep]);

  const [skill, setSkill] = useState("");
  const [level, setLevel] = useState<(typeof LEVELS)[number]["value"]>("beginner");
  const [goal, setGoal] = useState("");
  const [hours, setHours] = useState(2);
  const [weeks, setWeeks] = useState(8);
  const [style, setStyle] = useState<LearningStyle>("Mixed");
  const [preferredLanguage, setPreferredLanguage] = useState("English");
  const [resourceLanguage, setResourceLanguage] = useState("English");

  useEffect(()=>{
const draft=readDraft()
if(draft?.kind!=="skill") return
setHours(draft.hours)
setSkill(draft.topic);setGoal(draft.detail);setWeeks(draft.duration)
clearDraft()
},[])
const [advancedOpen, setAdvancedOpen] = useState(false);
  const [focusAreas, setFocusAreas] = useState("");
  const [constraints, setConstraints] = useState("");
  const [targetProject, setTargetProject] = useState("");

  const skillMatches = skill
    ? SKILL_SUGGESTIONS.filter(
        (s) =>
          s.toLowerCase().includes(skill.toLowerCase()) && s.toLowerCase() !== skill.toLowerCase(),
      ).slice(0, 4)
    : [];

  const weeksHint =
    weeks <= 2
      ? "⚡ Sprint — expect intensity"
      : weeks <= 8
        ? "💪 Focused — great for one strong skill"
        : weeks <= 16
          ? "🌱 Comfortable — room for mastery + projects"
          : "🌳 Long-haul — deep specialization";

  const enrichedGoal = useMemo(() => {
    const extra: string[] = [];
    extra.push(`PREFERRED LEARNING STYLE: ${style}`);
    if (targetProject.trim()) extra.push(`TARGET PROJECT / OUTCOME: ${targetProject.trim()}`);
    if (focusAreas.trim()) extra.push(`SPECIFIC TOPICS / FOCUS AREAS:\n${focusAreas.trim()}`);
    if (constraints.trim()) extra.push(`STUDENT CONSTRAINTS:\n${constraints.trim()}`);
    return `${goal}\n\n--- ADDITIONAL CONTEXT ---\n${extra.join("\n")}`;
  }, [goal, style, targetProject, focusAreas, constraints]);

  const mut = useMutation({
    retry:false,
    mutationFn: async () => {
      setGenError(null);
      snapTo(GEN_STAGES.start);
      creepTo(GEN_SOFT_CEILINGS.ai);

      // Stage 1: AI generation — snap to real ceiling when it resolves.
      const aiResult = draft.current ?? await runAI({headers:aiHeaders("roadmap"),
        data: { mode: "skill", skill, level, goal: enrichedGoal, hoursPerDay: hours, weeks, preferredLanguage:preferredLanguage.trim()||"English", resourceLanguage:resourceLanguage.trim()||"English", syllabus: focusAreas || undefined, specialRequirements: constraints || undefined },
      })
      if("failure" in aiResult)throw new Error(aiResult.failure)
      if(!aiResult.plan||aiResult.plan.generation==="rules")throw new Error("No AI roadmap was returned. Go back and check your connection.")
      snapTo(GEN_STAGES.aiDone);

      draft.current=aiResult
      const resourceResult=aiResult
      let warned=false
      const persist=async()=>{
        try{await checkpoint(attempt.current,{result:aiResult,input:{ mode: "skill", skill, level, goal: enrichedGoal, hoursPerDay: hours, weeks, preferredLanguage:preferredLanguage.trim()||"English", resourceLanguage:resourceLanguage.trim()||"English", syllabus: focusAreas || undefined, specialRequirements: constraints || undefined }})}
        catch{if(!warned)draftToast.warning("Cloud drafts unavailable. Keep this tab open.");warned=true}
      }
      await persist()
      const coverage=await fillResources(aiResult.plan,async batch=>{
        await beforeBatch()
        const response=await runResources({headers:sourceHeaders(),data:{
          plan:{phases:[{days:[{topics:batch.map(t=>({...t,title:t.title||t.topic}))}]}]},
          courseContext:aiResult.courseContext,mode:aiResult.mode,title:aiResult.title,
          language:resourceLanguage.trim()||"English"
        }})
        return topics(response.plan)
      },(done,total)=>{
        setResourceStatus(done+" of "+total+" learning topics have topic-specific resources")
        snapTo(65+Math.floor(22*done/Math.max(total,1)))
      },aiResult.courseContext,persist)
      await beforeBatch()
      setResourceStatus(coverage.covered<coverage.total
        ? `${coverage.covered} of ${coverage.total} learning topics have topic-specific resources; broader links are saved as course overviews.`
        : "")
      snapTo(GEN_STAGES.resourcesDone);
      creepTo(GEN_SOFT_CEILINGS.save);

      // Stage 3: Save to DB.
      const saveResult = await runSave({headers:aiHeaders(),
        data: {requestId:attempt.current,
          plan: resourceResult.plan as Record<string, unknown>,
          title: resourceResult.title,
          mode: resourceResult.mode,
          input: {
            mode: "skill",
            skill,
            level,
            goal: enrichedGoal,
            hoursPerDay: hours,
            weeks,
            preferredLanguage:preferredLanguage.trim()||"English",
            resourceLanguage:resourceLanguage.trim()||"English",
            syllabus: focusAreas || undefined,
            specialRequirements: constraints || undefined,
          } as Record<string, unknown>,
        },
      });
      if(saveResult.id)await clearCheckpoint(attempt.current).catch(()=>draftToast.warning("Saved, but draft cleanup is pending."))
      snapTo(GEN_STAGES.saved);
      return saveResult;
    },
    onSuccess: async (result) => {
      if(!result?.id)lock.current=false;
      const id = result?.id;
      if (!id) {
        console.error("[skill] generateRoadmap returned no id:", result);
        stopCreep();
        setGenError("Your roadmap was generated but we couldn't open it. Please try again.");
        return;
      }
      // Small delay so the 100% complete state is visible before navigation
      await refreshAfterRoadmapChange(qc,id)
if(result.examWarning)window.alert("Your roadmap was saved, but the exam could not be tracked. Add it from Progress → Upcoming exams.")
await navigate({to:"/roadmap/$id",params:{id}})
    },
    onError: (e) => {lock.current=false;resumeSearch();

      stopCreep();
      setGenProgress(undefined);
      setGenError(e instanceof Error ? e.message : "Failed to generate roadmap. Please try again.");
    },
  });

  if (mut.isPending || genError) {
    return (
      <LoadingScreen
        progress={genProgress ?? 0} resourceStatus={resourceStatus}
        paused={paused} toggleSearch={mut.isPending&&(genProgress??0)>=GEN_STAGES.aiDone&&(genProgress??0)<GEN_STAGES.resourcesDone?toggleSearch:undefined}
        error={
          genError
            ? {
                message: genError,
                onRetry: () => submitPlan(true),
                onBack: () => setGenError(null),
              }
            : null
        }
      />
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#06070D] text-foreground">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(168,85,247,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(59,130,246,0.10),transparent_50%),radial-gradient(ellipse_at_bottom_left,rgba(20,184,166,0.10),transparent_50%)]" />
        <div className="absolute -top-32 left-1/3 h-96 w-96 rounded-full bg-purple-500/15 blur-[120px]" />
        <div className="absolute top-1/3 -right-20 h-96 w-96 rounded-full bg-blue-500/15 blur-[120px]" />
        <div className="absolute bottom-0 left-0 h-80 w-80 rounded-full bg-teal-500/10 blur-[120px]" />
        <svg
          className="absolute inset-0 h-full w-full opacity-[0.04]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      {/* Header */}
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <Logo /><ApiKey/>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-white/70 backdrop-blur transition hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
        </Link>
      </header>

      <main className="mx-auto grid max-w-7xl gap-10 px-4 pb-16 sm:px-6 lg:grid-cols-[1fr_360px]">
        {/* LEFT — form */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Title */}
          <div className="mb-8 flex items-start gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-purple-500 via-blue-500 to-teal-400 shadow-[0_0_30px_-5px_rgba(168,85,247,0.6)]">
              <Brain className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-purple-300/80">
                Skill Mode
              </div>
              <h1 className="mt-1 bg-gradient-to-r from-white via-purple-100 to-teal-200 bg-clip-text font-display text-3xl font-bold text-transparent sm:text-4xl">
                Create Your Skill Learning Roadmap
              </h1>
              <p className="mt-2 max-w-xl text-sm text-white/60 sm:text-base">
                Tell Atlas what you want to master — the more details you give, the better your plan
                ✨
              </p>
            </div>
          </div>

          {/* CARD 1 — Skill */}
          <Section
            icon={<Code2 className="h-4 w-4" />}
            title="What do you want to learn?"
            subtitle="Be specific — 'Python for Data Science' beats 'Python'"
            highlight
          >
            <Field
              label="Skill name"
              hint="Examples: Python for Data Science, UI/UX Design with Figma, Digital Marketing"
            >
              <div className="relative">
                <Input
                  placeholder="e.g. React + TypeScript"
                  value={skill}
                  onChange={(e) => setSkill(e.target.value)}
                  className={inputCls}
                />
                {skillMatches.length > 0 && (
                  <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-white/10 bg-[#0B0D17]/95 shadow-xl backdrop-blur-xl">
                    {skillMatches.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSkill(s)}
                        className="block w-full px-3 py-2 text-left text-sm text-white/80 transition hover:bg-white/5 hover:text-white"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {!skill && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SKILL_SUGGESTIONS.slice(0, 6).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSkill(s)}
                      className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-white/55 transition hover:border-purple-400/40 hover:text-purple-100"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </Field>
          </Section>

          {/* CARD 2 — Level + Goal */}
          <Section
            icon={<Target className="h-4 w-4" />}
            title="Where you are & where you want to go"
            subtitle="Honest answers = sharper plan"
          >
            <Field label="Current level" hint="We'll adjust depth to match">
              <div className="grid grid-cols-3 gap-3">
                {LEVELS.map((l) => (
                  <button
                    key={l.value}
                    type="button"
                    onClick={() => setLevel(l.value)}
                    className={`group flex flex-col items-center gap-1 rounded-xl border px-3 py-3 text-center transition ${
                      level === l.value
                        ? "border-purple-400/50 bg-gradient-to-br from-purple-500/20 to-blue-500/20 shadow-[0_0_20px_-8px_rgba(168,85,247,0.7)]"
                        : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"
                    }`}
                  >
                    <span className="text-xl">{l.emoji}</span>
                    <span
                      className={`text-sm font-semibold ${level === l.value ? "text-white" : "text-white/75"}`}
                    >
                      {l.label}
                    </span>
                    <span className="text-[10px] text-white/45">{l.hint}</span>
                  </button>
                ))}
              </div>
            </Field>

            <div className="mt-5">
              <Field label="Your goal" hint="Pick a suggestion or write your own">
                <Input
                  placeholder="e.g. Get my first frontend job"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className={inputCls}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {GOAL_SUGGESTIONS.map((g) => {
                    const active = goal === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGoal(g)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                          active
                            ? "border-teal-400/60 bg-teal-400/15 text-teal-100"
                            : "border-white/10 bg-white/[0.03] text-white/55 hover:border-teal-400/40 hover:text-teal-100"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {g}
                      </button>
                    );
                  })}
                </div>
              </Field>
            </div>
          </Section>

          {/* CARD 3 — Time */}
          <Section
            icon={<Calendar className="h-4 w-4" />}
            title="Your time"
            subtitle="How much can you commit?"
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field
                label={
                  <span className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-purple-300" /> Hours per day
                    </span>
                    <span className="rounded-md bg-gradient-to-r from-purple-500/25 to-teal-400/25 px-2 py-0.5 font-mono text-xs font-semibold text-purple-100">
                      {hours}h
                    </span>
                  </span>
                }
                hint="Consistency beats intensity"
              >
                <Slider
                  min={0.5}
                  max={8}
                  step={0.5}
                  value={[hours]}
                  onValueChange={([v]) => setHours(v)}
                />
                <div className="mt-1 flex justify-between text-[10px] text-white/40">
                  <span>0.5h</span>
                  <span>4h</span>
                  <span>8h</span>
                </div>
              </Field>

              <Field
                label={
                  <span className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-blue-300" /> Total weeks available
                  </span>
                }
                hint={weeksHint}
              >
                <Input
                  type="number"
                  min={1}
                  max={104}
                  value={weeks}
                  onChange={(e) => setWeeks(Math.min(104,Math.max(1,Math.trunc(Number(e.target.value)||1))))}
                  className={inputCls}
                />
                <WeekOptions weeks={weeks} change={setWeeks}/>
              </Field>
            </div>
          </Section>

          {/* CARD 4 — Learning style */}
          <Section
            icon={<Brain className="h-4 w-4" />}
            title="How you learn best"
            subtitle="So Atlas picks the right resources"
          >
            <Field label="Preferred learning style">
              <div className="flex flex-wrap gap-2">
                {STYLES.map((s) => {
                  const on = style === s.value;
                  return (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => setStyle(s.value)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                        on
                          ? "border-teal-400/50 bg-gradient-to-br from-teal-400/20 to-blue-500/20 text-teal-100 shadow-[0_0_20px_-8px_rgba(45,212,191,0.6)]"
                          : "border-white/10 bg-white/[0.03] text-white/65 hover:bg-white/[0.06]"
                      }`}
                    >
                      <span className="mr-1.5">{s.emoji}</span>
                      {s.value}
                    </button>
                  );
                })}
              </div>
            </Field>
          </Section>

          {/* Advanced (collapsible) */}
          <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02] backdrop-blur-xl">
            <button
              type="button"
              onClick={() => setAdvancedOpen((o) => !o)}
              className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left transition hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-purple-500/30 to-teal-400/30 text-purple-200">
                  <Wand2 className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">
                    Make it personal (optional)
                  </div>
                  <div className="text-xs text-white/50">
                    Focus areas, constraints & target project — boosts plan quality
                  </div>
                </div>
              </div>
              {advancedOpen ? (
                <ChevronUp className="h-4 w-4 text-white/60" />
              ) : (
                <ChevronDown className="h-4 w-4 text-white/60" />
              )}
            </button>
            <AnimatePresence>
              {advancedOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="space-y-5 border-t border-white/5 px-6 py-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Explanation language" hint="Preferred language for AI lessons and study documents">
                        <Input value={preferredLanguage} onChange={(e)=>setPreferredLanguage(e.target.value)} className={inputCls} maxLength={80}/>
                      </Field>
                      <Field label="Resource language" hint="Preferred language for videos and articles">
                        <Input value={resourceLanguage} onChange={(e)=>setResourceLanguage(e.target.value)} className={inputCls} maxLength={80}/>
                      </Field>
                    </div>
                    <Field
                      label="Syllabus or priority topics"
                      hint="e.g. React Hooks, API integration, deployment"
                    >
                      <Textarea
                        placeholder="Paste your syllabus or enter one topic per line"
                        value={focusAreas}
                        onChange={(e) => setFocusAreas(e.target.value)}
                        className={`${inputCls} min-h-20`}
                      />
                    </Field>
                    <Field
                      label="Any constraints"
                      hint='e.g. "Only study after 7 PM", "Project-based only", "Resources in Hindi + English"'
                    >
                      <Textarea
                        placeholder="Anything we should plan around..."
                        value={constraints}
                        onChange={(e) => setConstraints(e.target.value)}
                        className={`${inputCls} min-h-20`}
                      />
                    </Field>
                    <Field
                      label={
                        <span className="flex items-center gap-2">
                          <Rocket className="h-3.5 w-3.5 text-teal-300" /> Target project / outcome
                        </span>
                      }
                      hint="The 'final boss' you want to build by the end"
                    >
                      <Input
                        placeholder='e.g. "Build a full-stack web app", "Ship an iOS app to App Store"'
                        value={targetProject}
                        onChange={(e) => setTargetProject(e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <RoadmapConnection/>
          <ResourceSetup/><div className="sticky bottom-4 z-10 mt-8">
            <div className="rounded-2xl border border-white/10 bg-[#0B0D17]/80 p-3 backdrop-blur-xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.6)]">
              <Button
                onClick={() => submitPlan()}
                disabled={!provider || !skill || !goal || mut.isPending}
                className="group relative h-14 w-full overflow-hidden rounded-xl bg-gradient-to-r from-purple-500 via-blue-500 to-teal-400 text-base font-semibold text-white shadow-[0_0_40px_-10px_rgba(168,85,247,0.8)] transition hover:shadow-[0_0_60px_-10px_rgba(45,212,191,0.9)]"
              >
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition group-hover:translate-x-full" />
                <Sparkles className="h-5 w-5" />
                Generate My Personalized Learning Roadmap ✨
                <ArrowRight className="h-5 w-5" />
              </Button>
              {(!skill || !goal) && (
                <p className="mt-2 text-center text-[11px] text-white/50">
                  {!skill ? "Pick a skill" : "Tell us your goal"} to continue
                </p>
              )}
            </div>
          </div>
        </motion.div>

        {/* RIGHT — illustration */}
        <motion.aside
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="hidden lg:block"
        >
          <div className="sticky top-6 space-y-5">
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-purple-500/15 via-blue-500/10 to-teal-400/15 p-6 backdrop-blur-xl">
              <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-purple-500/30 blur-3xl" />
              <div className="absolute -bottom-12 -left-8 h-44 w-44 rounded-full bg-teal-400/20 blur-3xl" />
              <img
                src={skillIllustration}
                alt="Student learning with AI skill tree"
                width={768}
                height={768}
                loading="lazy"
                className="relative mx-auto h-auto w-full max-w-[260px] drop-shadow-[0_10px_40px_rgba(168,85,247,0.4)]"
              />
              <div className="relative mt-4 text-center">
                <h3 className="font-display text-lg font-bold text-white">
                  Your mentor in your pocket 🧠
                </h3>
                <p className="mt-1.5 text-sm text-white/60">
                  Lessons load videos and readings as you scroll through your plan.
                </p>
              </div>
            </div>

            <TipCard
              icon={<Lightbulb className="h-4 w-4" />}
              title="Pro tip"
              body="Add a target project — roadmaps with a real outcome are 3× more likely to finish."
              gradient="from-yellow-400/20 to-orange-500/10"
              iconBg="bg-yellow-400/20 text-yellow-200"
            />
            <TipCard
              icon={<Rocket className="h-4 w-4" />}
              title="Stay consistent"
              body="1 hour daily for 8 weeks beats 8 hours on weekends. Pick a number you'll actually hit."
              gradient="from-teal-400/15 to-blue-500/10"
              iconBg="bg-teal-400/20 text-teal-200"
            />
          </div>
        </motion.aside>
      </main>
    </div>
  );
}

/* ---------- Subcomponents ---------- */

const inputCls =
  "h-11 rounded-xl border-white/10 bg-white/[0.03] text-white placeholder:text-white/30 backdrop-blur transition focus-visible:border-purple-400/50 focus-visible:ring-2 focus-visible:ring-purple-400/30";

function Section({
  icon,
  title,
  subtitle,
  children,
  highlight = false,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`mb-6 rounded-2xl border p-6 backdrop-blur-xl ${
        highlight
          ? "border-purple-400/30 bg-gradient-to-br from-purple-400/[0.06] via-blue-500/[0.04] to-teal-400/[0.06] shadow-[0_0_40px_-20px_rgba(168,85,247,0.5)]"
          : "border-white/10 bg-white/[0.02]"
      }`}
    >
      <div className="mb-5 flex items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-purple-500/30 via-blue-500/30 to-teal-400/30 text-white">
          {icon}
        </div>
        <div>
          <h2 className="font-display text-base font-semibold text-white">{title}</h2>
          {subtitle && <p className="text-xs text-white/50">{subtitle}</p>}
        </div>
      </div>
      {children}
    </motion.section>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: React.ReactNode;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-xs font-medium text-white/80">{label}</Label>
      {children}
      {hint && <p className="text-[11px] text-white/45">{hint}</p>}
    </div>
  );
}

function TipCard({
  icon,
  title,
  body,
  gradient,
  iconBg,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  gradient: string;
  iconBg: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-white/10 bg-gradient-to-br ${gradient} p-4 backdrop-blur-xl`}
    >
      <div className="flex items-start gap-3">
        <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${iconBg}`}>
          {icon}
        </div>
        <div>
          <div className="text-sm font-semibold text-white">{title}</div>
          <p className="mt-0.5 text-xs leading-relaxed text-white/65">{body}</p>
        </div>
      </div>
    </div>
  );
}
