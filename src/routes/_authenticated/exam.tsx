import {useSearchPause} from "@/lib/use-search-pause"
import {ExamPicker} from "@/components/app/TimelinePicker"
import {checkpoint,clearCheckpoint} from "@/lib/checkpoints"
import {toast as draftToast} from "sonner"
import {fillResources,topics} from "@/lib/resource-ready"
import {sourceHeaders} from "@/lib/discovery"
import {ResourceSetup} from "@/components/app/Sources"
import {useSyncExternalStore} from "react"
import {ApiKey,RoadmapConnection} from "@/components/app/ApiKey"
import {aiHeaders,subscribe,currentProvider} from "@/lib/personal-ai"
import {timeSplit} from "@/lib/month-two";
import {examDay} from "@/lib/study-audit";
import {refreshAfterRoadmapChange} from "@/lib/study-queries";
import {readDraft, clearDraft, daysUntil} from "@/lib/plan-draft";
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
import { PdfDropzone } from "@/components/app/PdfDropzone";
import { LoadingScreen } from "@/components/app/LoadingScreen";
import { Logo } from "@/components/app/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  BookOpen,
  ArrowRight,
  Sparkles,
  Flame,
  Target,
  Calendar,
  Clock,
  GraduationCap,
  Brain,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  Lightbulb,
  ListChecks,
  Wand2,
} from "lucide-react";
import examIllustration from "/exam-illustration.png?url";

export const Route = createFileRoute("/_authenticated/exam")({
  head: () => ({ meta: [{ title: "Exam Prep — StudyMap AI" }] }),
  component: ExamForm,
});

type LearningStyle = "Visual" | "Auditory" | "Reading/Writing" | "Kinesthetic" | "Mixed";
const STYLE_TO_BACKEND: Record<LearningStyle, "video" | "textbook" | "mixed"> = {
  Visual: "video",
  Auditory: "video",
  "Reading/Writing": "textbook",
  Kinesthetic: "mixed",
  Mixed: "mixed",
};

const LEVEL_OPTIONS = ["Beginner", "Intermediate", "Advanced"] as const;
const WEAK_AREA_SUGGESTIONS = [
  "Mechanics",
  "Thermodynamics",
  "Electromagnetism",
  "Modern Physics",
  "Organic Chemistry",
  "Inorganic Chemistry",
  "Physical Chemistry",
  "Algebra",
  "Calculus",
  "Coordinate Geometry",
  "Trigonometry",
  "Biology - Botany",
  "Biology - Zoology",
  "Genetics",
];

function ExamForm() {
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

  // Core fields
  const [subject, setSubject] = useState("");
  const [examName, setExamName] = useState("");
  const [targetScore, setTargetScore] = useState(85);

  const [days, setDays] = useState(14);const [trackExam,setTrackExam]=useState(false);const examDate=examDay(Number.isFinite(days)?days:1)
  const [hours, setHours] = useState(3);
  const [style, setStyle] = useState<LearningStyle>("Mixed");
  const [preferredLanguage, setPreferredLanguage] = useState("English");
  const [resourceLanguage, setResourceLanguage] = useState("English");

  // Level + weak areas
  const [level, setLevel] = useState<(typeof LEVEL_OPTIONS)[number]>("Intermediate");
  const [weakAreas, setWeakAreas] = useState<string[]>([]);
  const [customWeak, setCustomWeak] = useState("");

  // Syllabus
  const [pastedSyllabus, setPastedSyllabus] = useState("");
  const [uploadedSyllabus, setUploadedSyllabus] = useState("");
  const [uploadedName, setUploadedName] = useState("");

  // Advanced (collapsible)
  useEffect(()=>{
const draft=readDraft()
if(draft?.kind!=="exam") return
setHours(draft.hours)
setSubject(draft.topic);setPastedSyllabus(draft.detail);setDays(Math.max(1,daysUntil(draft.date)))
clearDraft()
},[])
const [advancedOpen, setAdvancedOpen] = useState(false);
  const [importantTopics, setImportantTopics] = useState("");
  const [constraints, setConstraints] = useState("");

  // Survival
  const [examType, setExamType] = useState("University Exam");
  const [marksDistribution, setMarksDistribution] = useState("");
  const [alreadyStudied, setAlreadyStudied] = useState("");

  const isSurvival = days <= 3;
  const budget=timeSplit(Math.round(hours*60));
  const rawSyllabus = uploadedSyllabus || pastedSyllabus;
  const hasUpload = !!uploadedSyllabus;

  // Build enriched syllabus payload so the AI gets all extra context
  const enrichedSyllabus = useMemo(() => {
    const lines: string[] = [];
    if (examName) lines.push(`EXAM / BOARD: ${examName}`);
    if (targetScore) lines.push(`TARGET SCORE / PERCENTILE: ${targetScore}`);
    lines.push(`CURRENT LEVEL: ${level}`);
    if (weakAreas.length) lines.push(`WEAK AREAS: ${weakAreas.join(", ")}`);
    if (importantTopics.trim()) lines.push(`IMPORTANT TOPICS TO FOCUS:\n${importantTopics.trim()}`);
    if (constraints.trim()) lines.push(`STUDENT CONSTRAINTS:\n${constraints.trim()}`);
    lines.push(`LEARNING STYLE PREFERENCE: ${style}`);
    const header = lines.length
      ? `--- STUDENT CONTEXT ---\n${lines.join("\n")}\n\n--- SYLLABUS ---\n`
      : "";
    return header + rawSyllabus;
  }, [examName, targetScore, level, weakAreas, importantTopics, constraints, style, rawSyllabus]);

  const daysHint =
    days <= 3
      ? "Survival Mode · focus on your priorities"
      : days <= 7
        ? "⚡ Crunch time — we'll prioritize ruthlessly"
        : days <= 30
          ? "💪 Solid window — balanced revision & practice"
          : "🌱 Plenty of runway — strong foundation + mastery";

  const mut = useMutation({
    retry:false,
    mutationFn: async () => {
      setGenError(null);
      snapTo(GEN_STAGES.start);
      creepTo(GEN_SOFT_CEILINGS.ai);

      const examInput = {
        mode: "exam" as const,
        subject: examName ? `${subject} — ${examName}` : subject,
        syllabus: enrichedSyllabus,
        daysLeft: days,
        hoursPerDay: hours,
        learningStyle: STYLE_TO_BACKEND[style],
        preferredLanguage:preferredLanguage.trim()||"English",
        resourceLanguage:resourceLanguage.trim()||"English",
        ...(isSurvival && {
          examType,
          marksDistribution: marksDistribution || undefined,
          alreadyStudied: alreadyStudied || undefined,
        }),
      };

      // Stage 1: AI generation — snap to real ceiling when it resolves.
      const requestPlan=async()=>{
        const controller=new AbortController()
        let timer:ReturnType<typeof setTimeout>|undefined
        try{
          return await Promise.race([
            runAI({headers:aiHeaders("roadmap"),data:examInput,signal:controller.signal}),
            new Promise<never>((_,reject)=>{timer=setTimeout(()=>{
              reject(new Error("No response after 90 seconds. Your exam details are preserved. Retry or choose another model."))
              controller.abort()
            },90000)})
          ])
        }finally{clearTimeout(timer)}
      }
      const aiResult = draft.current ?? await requestPlan()
      if("failure" in aiResult)throw new Error(aiResult.failure)
      if(!aiResult.plan||aiResult.plan.generation==="rules")throw new Error("No AI roadmap was returned. Go back and check your connection.")
      snapTo(GEN_STAGES.aiDone);
      setResourceStatus("Preparing topic searches…")

      draft.current=aiResult
      const resourceResult=aiResult
      let warned=false
      const persist=async()=>{
        try{await checkpoint(attempt.current,{result:aiResult,input:{...examInput,examDate},trackDate:trackExam?examDate:undefined})}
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
        data: {requestId:attempt.current,trackDate:trackExam?examDate:undefined,
          plan: resourceResult.plan as Record<string, unknown>,
          title: resourceResult.title,
          mode: resourceResult.mode,
          input: {...examInput,examDate} as Record<string, unknown>,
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
        console.error("[exam] generateRoadmap returned no id:", result);
        stopCreep();
        setGenError("Your roadmap was generated but we couldn't open it. Please try again.");
        return;
      }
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
        examWaiting={mut.isPending && (genProgress??0)<GEN_STAGES.aiDone}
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

  const toggleWeak = (tag: string) =>
    setWeakAreas((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));

  const addCustomWeak = () => {
    const v = customWeak.trim();
    if (v && !weakAreas.includes(v)) setWeakAreas((p) => [...p, v]);
    setCustomWeak("");
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#06070D] text-foreground">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(168,85,247,0.10),transparent_50%),radial-gradient(ellipse_at_bottom_left,rgba(20,184,166,0.10),transparent_50%)]" />
        <div className="absolute -top-32 left-1/3 h-96 w-96 rounded-full bg-blue-500/15 blur-[120px]" />
        <div className="absolute top-1/3 -right-20 h-96 w-96 rounded-full bg-purple-500/15 blur-[120px]" />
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
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue-500 via-purple-500 to-teal-400 shadow-[0_0_30px_-5px_rgba(99,102,241,0.6)]">
              <BookOpen className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-300/80">
                Exam Mode
              </div>
              <h1 className="mt-1 bg-gradient-to-r from-white via-blue-100 to-teal-200 bg-clip-text font-display text-3xl font-bold text-transparent sm:text-4xl">
                Create Your Exam Study Plan
              </h1>
              <p className="mt-2 max-w-xl text-sm text-white/60 sm:text-base">
                Tell Atlas about your exam — the more details, the better your plan ✨
              </p>
            </div>
          </div>

          {/* Survival banner */}
          <AnimatePresence>
            {isSurvival && (
              <motion.div
                initial={{ opacity: 0, y: -8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -8, height: 0 }}
                className="mb-6 overflow-hidden"
              >
                <div className="flex items-start gap-3 rounded-2xl border border-orange-500/40 bg-gradient-to-r from-orange-500/15 via-red-500/10 to-purple-500/10 p-4">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-orange-500/20 text-orange-300">
                    <Flame className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-orange-100">
                      Survival Mode activated 🔥
                    </p>
                    <p className="mt-0.5 text-xs text-white/60">
                      Suggested daily split · {budget.recall} min recall · {budget.practice} min timed practice · {budget.correct} min corrections. Mark your priority topics below.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* CARD 1 — Basics */}
          <Section
            icon={<GraduationCap className="h-4 w-4" />}
            title="The basics"
            subtitle="What are you preparing for?"
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Subject" hint="e.g. Class 11 Physics, Organic Chemistry">
                <Input
                  placeholder="Class 11 Physics"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label="Exam name / Board" hint="e.g. JEE Main 2026, NEET 2026, CBSE Boards">
                <Input
                  placeholder="JEE Main 2026"
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  className={inputCls}
                />
              </Field>
            </div>

            <div className="mt-5">
              <Field
                label={
                  <span className="flex items-center gap-2">
                    <Target className="h-3.5 w-3.5 text-teal-300" /> Target score / percentile
                  </span>
                }
                hint="Aim high — we'll plan backwards from your goal"
              >
                <div className="flex items-center gap-4">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={targetScore}
                    onChange={(e) =>
                      setTargetScore(Math.min(100, Math.max(0, parseInt(e.target.value || "0"))))
                    }
                    className={`${inputCls} w-24 text-center font-mono`}
                  />
                  <div className="flex-1">
                    <Slider
                      min={0}
                      max={100}
                      step={1}
                      value={[targetScore]}
                      onValueChange={([v]) => setTargetScore(v)}
                    />
                    <div className="mt-1 flex justify-between text-[10px] text-white/40">
                      <span>0</span>
                      <span>50</span>
                      <span>100</span>
                    </div>
                  </div>
                  <div className="grid h-10 min-w-[60px] place-items-center rounded-lg bg-gradient-to-br from-teal-400/20 to-blue-500/20 px-3 font-mono text-sm font-semibold text-teal-200">
                    {targetScore}%
                  </div>
                </div>
              </Field>
            </div>
          </Section>

          {/* CARD 2 — Time */}
          <Section
            icon={<Calendar className="h-4 w-4" />}
            title="Your timeline"
            subtitle="How much runway do you have?"
          >
            <div className="mb-5"><p className="mb-2 text-sm font-medium">Exam date</p><ExamPicker value={examDate} change={date=>setDays(daysUntil(date))}/></div>
            <div className="grid gap-5 md:grid-cols-2">
              <Field
                label={
                  <span className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-blue-300" /> Days until exam
                  </span>
                }
                hint={daysHint}
              >
                <Input
                  type="number"
                  min={1}
                  max={365}
                  value={days}
                  onChange={(e) => setDays(Math.max(1,Math.min(365,Math.trunc(Number(e.target.value)||1))))}
                  className={inputCls}
                />
              </Field>

              <Field
                label={
                  <span className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-purple-300" /> Daily study hours
                    </span>
                    <span className="rounded-md bg-gradient-to-r from-teal-400/25 to-blue-500/25 px-2 py-0.5 font-mono text-xs font-semibold text-teal-200">
                      {hours}h
                    </span>
                  </span>
                }
                hint="Be realistic — consistency beats marathons"
              >
                <Slider
                  min={1}
                  max={8}
                  step={0.5}
                  value={[hours]}
                  onValueChange={([v]) => setHours(v)}
                />
                <div className="mt-1 flex justify-between text-[10px] text-white/40">
                  <span>1h</span>
                  <span>4h</span>
                  <span>8h</span>
                </div>
              </Field>
            </div>
          </Section>

          {/* CARD 3 — Style + Level */}
          <Section
            icon={<Brain className="h-4 w-4" />}
            title="How you learn best"
            subtitle="So Atlas matches your brain"
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field
                label="Preferred learning style"
                hint="We'll pick the right kinds of resources"
              >
                <Select value={style} onValueChange={(v) => setStyle(v as LearningStyle)}>
                  <SelectTrigger className={inputCls}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Visual">👁️ Visual (diagrams, videos)</SelectItem>
                    <SelectItem value="Auditory">🎧 Auditory (lectures, podcasts)</SelectItem>
                    <SelectItem value="Reading/Writing">
                      📖 Reading / Writing (notes, books)
                    </SelectItem>
                    <SelectItem value="Kinesthetic">✋ Kinesthetic (practice, doing)</SelectItem>
                    <SelectItem value="Mixed">🎯 Mixed (a bit of everything)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Current level" hint="Be honest — we'll adjust depth accordingly">
                <div className="grid grid-cols-3 gap-2">
                  {LEVEL_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setLevel(opt)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                        level === opt
                          ? "border-teal-400/50 bg-gradient-to-br from-teal-400/20 to-blue-500/20 text-teal-100 shadow-[0_0_20px_-8px_rgba(45,212,191,0.6)]"
                          : "border-white/10 bg-white/[0.03] text-white/60 hover:bg-white/[0.06]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </Field>
            </div>

            <div className="mt-5">
              <Field
                label="Weak areas"
                hint="Tap chips or add your own — we'll spend extra time here"
              >
                <div className="flex flex-wrap gap-2">
                  {WEAK_AREA_SUGGESTIONS.map((tag) => {
                    const on = weakAreas.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleWeak(tag)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          on
                            ? "border-purple-400/50 bg-purple-500/20 text-purple-100"
                            : "border-white/10 bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white/80"
                        }`}
                      >
                        {on ? "✓ " : "+ "}
                        {tag}
                      </button>
                    );
                  })}
                  {weakAreas
                    .filter((t) => !WEAK_AREA_SUGGESTIONS.includes(t))
                    .map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleWeak(tag)}
                        className="rounded-full border border-purple-400/50 bg-purple-500/20 px-3 py-1.5 text-xs font-medium text-purple-100"
                      >
                        ✓ {tag}
                      </button>
                    ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <Input
                    placeholder="Add your own weak topic..."
                    value={customWeak}
                    onChange={(e) => setCustomWeak(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomWeak();
                      }
                    }}
                    className={`${inputCls} h-9 text-xs`}
                  />
                  <Button
                    type="button"
                    onClick={addCustomWeak}
                    variant="outline"
                    className="h-9 border-white/10 bg-white/5 text-xs hover:bg-white/10"
                  >
                    Add
                  </Button>
                </div>
              </Field>
            </div>
          </Section>

          {/* CARD 4 — Syllabus */}
          <Section
            icon={<ListChecks className="h-4 w-4" />}
            title="Your syllabus"
            subtitle="The single most important input — upload or paste"
            highlight
          >
            <PdfDropzone
              onText={(t, name) => {
                setUploadedSyllabus(t);
                setUploadedName(name);
                if (t) setPastedSyllabus("");
              }}
            />
            {hasUpload ? (
              <p className="mt-3 text-center text-xs text-white/60">
                ✅ Using <span className="font-medium text-white">{uploadedName}</span> (
                {uploadedSyllabus.length.toLocaleString()} chars)
              </p>
            ) : (
              <>
                <div className="my-3 flex items-center gap-3 text-[11px] uppercase tracking-wider text-white/40">
                  <span className="h-px flex-1 bg-white/10" /> or paste below{" "}
                  <span className="h-px flex-1 bg-white/10" />
                </div>
                <Textarea
                  placeholder="Paste your syllabus, topic list, or chapter outline..."
                  value={pastedSyllabus}
                  onChange={(e) => setPastedSyllabus(e.target.value)}
                  className={`${inputCls} min-h-32`}
                />
              </>
            )}
          </Section>

          {/* Survival-only inputs */}
          <AnimatePresence>
            {isSurvival && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <Section
                  icon={<Flame className="h-4 w-4" />}
                  title="Survival details"
                  subtitle="Help us cut the fat"
                >
                  <div className="grid gap-5 md:grid-cols-2">
                    <Field label="Exam type">
                      <Select value={examType} onValueChange={setExamType}>
                        <SelectTrigger className={inputCls}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="University Exam">University Exam</SelectItem>
                          <SelectItem value="Board Exam">Board Exam</SelectItem>
                          <SelectItem value="Competitive Exam">Competitive Exam</SelectItem>
                          <SelectItem value="Class Test">Class Test</SelectItem>
                          <SelectItem value="Viva">Viva</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Marks distribution" hint="Optional">
                      <Input
                        placeholder="e.g. 5×10 marks, 2 essays"
                        value={marksDistribution}
                        onChange={(e) => setMarksDistribution(e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <div className="mt-5">
                    <Field label="Already studied" hint="List completed syllabus topics, separated by commas">
                      <Textarea
                        placeholder="Mechanics, Thermodynamics"
                        value={alreadyStudied}
                        onChange={(e) => setAlreadyStudied(e.target.value)}
                        className={`${inputCls} min-h-20`}
                      />
                    </Field>
                  </div>
                </Section>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Advanced (collapsible) */}
          <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02] backdrop-blur-xl">
            <button
              type="button"
              onClick={() => setAdvancedOpen((o) => !o)}
              className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left transition hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-purple-500/30 to-blue-500/30 text-purple-200">
                  <Wand2 className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">Advanced (optional)</div>
                  <div className="text-xs text-white/50">
                    Important topics & personal constraints — boosts plan quality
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
                      label="Important topics / chapters to focus"
                      hint="Anything you absolutely want covered well"
                    >
                      <Textarea
                        placeholder="e.g. Rotational Motion, Electrochemistry, Coordination Compounds..."
                        value={importantTopics}
                        onChange={(e) => setImportantTopics(e.target.value)}
                        className={`${inputCls} min-h-20`}
                      />
                    </Field>
                    <Field label="Specific constraints" hint="Anything we should plan around">
                      <Textarea
                        placeholder='e.g. "School till 3 PM", "Need weekly mock tests", "I hate morning study"'
                        value={constraints}
                        onChange={(e) => setConstraints(e.target.value)}
                        className={`${inputCls} min-h-20`}
                      />
                    </Field>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <RoadmapConnection/><label className="mt-4 flex items-center gap-3 text-sm"><input type="checkbox" checked={trackExam} onChange={e=>setTrackExam(e.target.checked)}/>Also track this exam under Upcoming exams</label>
          <ResourceSetup/><div className="sticky bottom-4 z-10 mt-8">
            <div className="rounded-2xl border border-white/10 bg-[#0B0D17]/80 p-3 backdrop-blur-xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.6)]">
              <Button
                onClick={() => submitPlan()}
                disabled={!provider || !subject || !rawSyllabus || mut.isPending}
                className="group relative h-14 w-full overflow-hidden rounded-xl bg-gradient-to-r from-blue-500 via-purple-500 to-teal-400 text-base font-semibold text-white shadow-[0_0_40px_-10px_rgba(99,102,241,0.8)] transition hover:shadow-[0_0_60px_-10px_rgba(45,212,191,0.9)]"
              >
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition group-hover:translate-x-full" />
                {isSurvival ? <Flame className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
                {isSurvival
                  ? "Generate My Survival Guide"
                  : "Generate My Personalized Study Plan"}{" "}
                ✨
                <ArrowRight className="h-5 w-5" />
              </Button>
              {(!subject || !rawSyllabus) && (
                <p className="mt-2 text-center text-[11px] text-white/50">
                  {!subject ? "Add a subject" : "Upload or paste your syllabus"} to continue
                </p>
              )}
            </div>
          </div>
        </motion.div>

        {/* RIGHT — illustration / motivation (desktop only) */}
        <motion.aside
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="hidden lg:block"
        >
          <div className="sticky top-6 space-y-5">
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-blue-500/15 via-purple-500/10 to-teal-400/15 p-6 backdrop-blur-xl">
              <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-purple-500/30 blur-3xl" />
              <div className="absolute -bottom-12 -left-8 h-44 w-44 rounded-full bg-teal-400/20 blur-3xl" />
              <img
                src={examIllustration}
                alt="Student with AI roadmap"
                width={768}
                height={768}
                loading="lazy"
                className="relative mx-auto h-auto w-full max-w-[260px] drop-shadow-[0_10px_40px_rgba(99,102,241,0.4)]"
              />
              <div className="relative mt-4 text-center">
                <h3 className="font-display text-lg font-bold text-white">Atlas is listening 👂</h3>
                <p className="mt-1.5 text-sm text-white/60">
                  Every detail you share helps build a sharper, more personal plan.
                </p>
              </div>
            </div>

            <TipCard
              icon={<Lightbulb className="h-4 w-4" />}
              title="Pro tip"
              body="Upload your official syllabus PDF — Atlas will map every topic to the best free resource."
              gradient="from-yellow-400/20 to-orange-500/10"
              iconBg="bg-yellow-400/20 text-yellow-200"
            />
            <TipCard
              icon={<Target className="h-4 w-4" />}
              title="Be specific"
              body="The more weak areas & constraints you list, the smarter the plan adapts to you."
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
  "h-11 rounded-xl border-white/10 bg-white/[0.03] text-white placeholder:text-white/30 backdrop-blur transition focus-visible:border-teal-400/50 focus-visible:ring-2 focus-visible:ring-teal-400/30";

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
          ? "border-teal-400/30 bg-gradient-to-br from-teal-400/[0.06] via-blue-500/[0.04] to-purple-500/[0.06] shadow-[0_0_40px_-20px_rgba(45,212,191,0.5)]"
          : "border-white/10 bg-white/[0.02]"
      }`}
    >
      <div className="mb-5 flex items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-blue-500/30 via-purple-500/30 to-teal-400/30 text-white">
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
