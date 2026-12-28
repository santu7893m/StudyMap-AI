import {Popover as ModeMenu,PopoverContent as ModePanel,PopoverTrigger as ModeTrigger} from "@/components/ui/popover"
import {ApiKey} from "@/components/app/ApiKey"
import {aiHeaders,tutorHeaders} from "@/lib/personal-ai"
import {languages,drills,type Language} from "@/lib/month-two";
import { applyAtlasPlanProposal, getAtlasStatus } from "@/lib/roadmaps.functions";
import { summarizeAtlasPlan } from "@/lib/atlas-plan-preview";
import {
  readAtlasPlanProposal,
  writeAtlasPlanProposal,
  type AtlasPlanProposal,
} from "@/lib/atlas-plan-proposal-storage";
import { useEffect, useId, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { Mermaid } from "./Mermaid";
import { QuizCard, type QuizPayload } from "./QuizCard";
import {
  Send,
  Loader2,
  Sparkles,
  Pencil,
  Trash2,
  Copy,
  Check,
  X,
  RotateCw,
  Maximize2,
  Minimize2,
  Baby,
  Target,
  BookOpen,
  GraduationCap,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  sendChatMessage,
  deleteChatMessages,
  editAndResendChatMessage,
} from "@/lib/roadmaps.functions";
import { toast } from "sonner";

export type TutorMode = "default" | "explain_simply" | "exam_focused" | "detailed" | "quiz" | "professor" | "socratic" | "interview" | "mentor" | "derive" | "debug" | "check" | "examples";

const MODE_OPTIONS: Array<{
  id: TutorMode;
  label: string;
  hint: string;
  icon: typeof Baby;
  promptPrefix?: string;
}> = [
  {
    id: "explain_simply",
    label: "Explain Simply",
    hint: "Use an everyday analogy and a short example.",
    icon: Baby,
    promptPrefix: "Explain simply: ",
  },
  {
    id: "exam_focused",
    label: "Exam Focused",
    hint: "High-yield",
    icon: Target,
    promptPrefix: "Exam-focused summary: ",
  },
  {
    id: "detailed",
    label: "Detailed",
    hint: "Deep dive",
    icon: BookOpen,
    promptPrefix: "Give a detailed explanation of: ",
  },
{...{"id":"professor","label":"Professor","hint":"Build a rigorous university lesson with definitions, assumptions and a worked example."},icon:BookOpen},
{...{"id":"socratic","label":"Socratic","hint":"Use one guiding question at a time and wait for a response."},icon:BookOpen},
{...{"id":"interview","label":"Interview","hint":"Conduct a mock interview one question at a time. Evaluate the response with a concrete rubric."},icon:BookOpen},
{...{"id":"mentor","label":"Mentor","hint":"Propose a hands-on task, clear milestones and a way to test the result."},icon:BookOpen},
{...{"id":"derive","label":"Derivation","hint":"Derive the result step by step, defining variables and checking assumptions and units."},icon:BookOpen},
{...{"id":"debug","label":"Debug code","hint":"Identify the smallest reproducible problem, explain the cause and suggest a minimal change with tests. Never claim to execute code."},icon:BookOpen},
{...{"id":"check","label":"Check understanding","hint":"Ask the learner to explain the idea and diagnose misconceptions before offering corrections."},icon:BookOpen},
{...{"id":"examples","label":"Examples","hint":"Teach through two contrasting concrete examples and one independent exercise."},icon:BookOpen},
  {
    id: "quiz",
    label: "Generate Quiz",
    hint: "Enter a topic to start a multiple-choice quiz.",
    icon: GraduationCap,
    promptPrefix: "Generate a quiz on: ",
  },
];

export type ChatMessage = { id: string; role: "user" | "assistant"; content: string };

function isPlanRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// --- Tutor-output detection helpers --------------------------------------
// Models often return ```json or a bare JSON object instead of the required
// ```flashcards / ```quiz fence. Detect by shape so the interactive cards
// still render.
function detectPayloadKind(value: unknown): "quiz" | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (Array.isArray(v.questions) && v.questions.length > 0) {
    const q = v.questions[0] as Record<string, unknown> | undefined;
    if (q && typeof q.q === "string" && Array.isArray(q.choices)) return "quiz";
  }
  return null;
}

function tryParseJson(text: string): unknown | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Find a top-level balanced {...} JSON object in raw text.
function extractFirstJsonObject(text: string): { start: number; end: number; raw: string } | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) {
        esc = false;
        continue;
      }
      if (ch === "\\") {
        esc = true;
        continue;
      }
      if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return { start, end: i + 1, raw: text.slice(start, i + 1) };
    }
  }
  return null;
}

// If the message contains a bare JSON object matching flashcards/quiz shape,
// re-wrap it in the proper fenced block so the markdown `code` renderer
// swaps in the interactive component.
// Recognized fenced-code languages we don't want to unwrap.
const KNOWN_CODE_LANGS = new Set([
  "mermaid",
  "quiz",
  "js",
  "jsx",
  "ts",
  "tsx",
  "json",
  "python",
  "py",
  "sh",
  "bash",
  "zsh",
  "sql",
  "html",
  "css",
  "scss",
  "yaml",
  "yml",
  "toml",
  "go",
  "rust",
  "rs",
  "java",
  "kotlin",
  "swift",
  "c",
  "cpp",
  "h",
  "rb",
  "php",
  "diff",
]);

// If the entire assistant message is wrapped in a single plain/markdown
// code fence (```, ```text, ```markdown, etc.), unwrap it so headings,
// bullets and bold render properly instead of showing raw `##` etc.
function unwrapWrappingPlainFence(s: string): string {
  const trimmed = s.trim();
  const m = trimmed.match(/^```([A-Za-z0-9_-]*)\s*\n([\s\S]*?)\n?```$/);
  if (!m) return s;
  const tag = (m[1] || "").toLowerCase();
  if (KNOWN_CODE_LANGS.has(tag)) return s;
  return m[2];
}

function normalizeAssistantContent(content: string): string {
  if (!content) return content;
  const text = unwrapWrappingPlainFence(content);

  // Already contains a tagged fence we recognize — leave alone.
  if (/```(?:flashcards|quiz|mermaid)\b/i.test(text)) return text;

  // Case A: a ```json (or untagged) fence wrapping the payload.
  const fenceRe = /```(\w*)\s*\n([\s\S]*?)```/g;
  let out = text;
  let m: RegExpExecArray | null;
  const replacements: Array<{ from: string; to: string }> = [];
  while ((m = fenceRe.exec(text)) !== null) {
    const tag = (m[1] || "").toLowerCase();
    if (tag === "flashcards" || tag === "quiz" || tag === "mermaid") continue;
    const body = m[2].trim();
    const parsed = tryParseJson(body);
    const kind = detectPayloadKind(parsed);
    if (kind) {
      replacements.push({ from: m[0], to: "```" + kind + "\n" + body + "\n```" });
    }
  }
  for (const r of replacements) out = out.replace(r.from, r.to);
  if (replacements.length) return out;

  // Case B: bare JSON object with no fence.
  const obj = extractFirstJsonObject(out);
  if (obj) {
    const parsed = tryParseJson(obj.raw);
    const kind = detectPayloadKind(parsed);
    if (kind) {
      return out.slice(0, obj.start) + "```" + kind + "\n" + obj.raw + "\n```" + out.slice(obj.end);
    }
  }
  return out;
}

export function AtlasChat({
  roadmapId,
  initialMessages,
  onPlanUpdate,
  introMessage,
  isFullscreen,
  onToggleFullscreen,
  onClose,
}: {
  roadmapId: string;
  initialMessages: ChatMessage[];
  onPlanUpdate: () => void;
  introMessage?: string;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onClose?: () => void;
}) {
  const [language,setLanguage]=useState<Language>("English")
  useEffect(()=>{try{const saved=localStorage.getItem("atlas-language") as Language;if(languages.includes(saved))setLanguage(saved)}catch{}},[])
  const drill=drills[language]
  const check=useServerFn(getAtlasStatus)
const status=useQuery({queryKey:["atlas-status"],queryFn:()=>check({headers:aiHeaders()}),staleTime:60000,retry:false})
const [outage,setOutage]=useState(false)
const available=status.data?.configured&&!outage
const [practice,setPractice]=useState(false)
  const applyPlan = useServerFn(applyAtlasPlanProposal);
const send = useServerFn(sendChatMessage);
  const del = useServerFn(deleteChatMessages);
  const editResend = useServerFn(editAndResendChatMessage);
  const queryClient = useQueryClient();

  const defaultIntro =
    'Hi! I\'m **Atlas**, your study assistant 🦉\n\nAsk me anything about your plan, get explanations on any topic, or tell me to adjust your roadmap — e.g. *"I lost 3 days"* or *"add more Python projects"*.';

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    initialMessages.length
      ? initialMessages
      : [{ id: "intro", role: "assistant", content: introMessage ?? defaultIntro }],
  );
  const [input, setInput] = useState("");
  const [modeOpen,showModes]=useState(false)
  const [mode, setMode] = useState<TutorMode>("default");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastFailed, setLastFailed] = useState<string | null>(null);
  const [planProposal, setPlanProposal] = useState<AtlasPlanProposal | null>(null);
  const [proposalStorageReadyKey, setProposalStorageReadyKey] = useState<string | null>(null);
  const [proposalStorageError, setProposalStorageError] = useState(false);
  const revision=useRef(0)
  function syncProposal(value:AtlasPlanProposal|null){
    revision.current++
    setPlanProposal(value)
    void import("@/lib/studio-store").then(m=>m.proposal(roadmapId,value)).catch(()=>toast.error("Cloud sync failed. This change is only available in this tab."))
  }
  const proposalHeadingId = useId();
  const proposalStorageKey = `studymap:atlas-plan-proposal:${roadmapId}`;

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const proposalHeadingRef = useRef<HTMLHeadingElement>(null);
  const deletedMessageIdsRef = useRef<Set<string>>(new Set());
  const pendingDeletedLocalMessagesRef = useRef<Map<string, string>>(new Map());

  const applyProposalMut = useMutation({
    mutationFn: (proposal: AtlasPlanProposal) =>
      applyPlan({
        headers: aiHeaders(),
        data: {
          roadmapId: proposal.roadmapId,
          basePlan: proposal.basePlan,
          proposedPlan: proposal.proposedPlan,
        },
      }),
      onSuccess: () => {
      syncProposal(null);
      onPlanUpdate();
      toast.success("Roadmap updated");
        setTimeout(() => inputRef.current?.focus(), 50);
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Could not apply the roadmap proposal."),
  });

  
  useEffect(() => {
    const freshMessages = initialMessages.length
      ? initialMessages
      : [{ id: "intro", role: "assistant" as const, content: introMessage ?? defaultIntro }];

    setMessages((prev) => {
      const prevKey = prev.map((m) => `${m.id}:${m.role}:${m.content}`).join("\u001f");
      const nextKey = freshMessages.map((m) => `${m.id}:${m.role}:${m.content}`).join("\u001f");
      return prevKey === nextKey ? prev : freshMessages;
    });
    setConfirmDeleteId(null);
  }, [defaultIntro, initialMessages, introMessage]);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, planProposal]);
  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus();
      editRef.current.setSelectionRange(editDraft.length, editDraft.length);
    }
  }, [editingId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (planProposal) proposalHeadingRef.current?.focus();
  }, [planProposal]);
  useEffect(() => {
    setProposalStorageReadyKey(null);
    setPlanProposal(null);
    try {
      const proposal = readAtlasPlanProposal(window.sessionStorage, proposalStorageKey, roadmapId);
      setPlanProposal(proposal);
      setProposalStorageError(false);
    } catch {
      setProposalStorageError(true);
      toast.error("A pending Atlas proposal couldn't be restored. It was not applied.");
    }
    setProposalStorageReadyKey(proposalStorageKey);
    const version=++revision.current
    let cancelled=false
    void import("@/lib/studio-store").then(m=>m.proposal(roadmapId)).then(remote=>{
      if(!cancelled&&revision.current===version&&remote?.roadmapId===roadmapId&&isPlanRecord(remote.basePlan)&&isPlanRecord(remote.proposedPlan))setPlanProposal(remote)
    }).catch(()=>{if(!cancelled)setProposalStorageError(true)})
    return ()=>{cancelled=true}
  }, [proposalStorageKey, roadmapId]);
  useEffect(() => {
    if (proposalStorageReadyKey !== proposalStorageKey) return;
    const currentProposal =
      planProposal?.roadmapId === roadmapId ? planProposal : null;
    try {
      writeAtlasPlanProposal(window.sessionStorage, proposalStorageKey, currentProposal);
      if (currentProposal) setProposalStorageError(false);
    } catch {
      setProposalStorageError(true);
      toast.error(
        currentProposal
          ? "This proposal couldn't be saved for this tab. Apply or discard it before leaving."
          : "The saved Atlas proposal couldn't be cleared from this tab.",
      );
    }
  }, [planProposal, proposalStorageKey, proposalStorageReadyKey, roadmapId]);

  const sendMut = useMutation({
    mutationFn: async (vars: { text: string; mode: TutorMode; localId: string }) =>
      send({headers:tutorHeaders(vars.text,vars.mode), data: { roadmapId, language,message: vars.text, mode: vars.mode } }),
    onSuccess: async (res, vars) => {
      if (
        deletedMessageIdsRef.current.has(vars.localId) ||
        pendingDeletedLocalMessagesRef.current.get(vars.localId) === vars.text
      ) {
        const staleDbIds = [res.userMessageId, res.assistantMessageId].filter(
          (id): id is string => Boolean(id),
        );
        if (staleDbIds.length) {
          try {
            await del({ data: { roadmapId, messageIds: staleDbIds } });
            await queryClient.invalidateQueries({ queryKey: ["roadmap", roadmapId] });
          } catch {
            // If cleanup fails, avoid resurrecting the locally deleted message.
          }
        }
        deletedMessageIdsRef.current.delete(vars.localId);
        pendingDeletedLocalMessagesRef.current.delete(vars.localId);
        return;
      }

      const userMessageId = res.userMessageId ?? vars.localId;
      const assistantMessageId = res.assistantMessageId ?? crypto.randomUUID();
      const assistantContent = res.reply || "Done.";

      setMessages((prev) => {
        const next = [...prev];
        // Patch the optimistic user message ID with the real one (last user msg without DB id)
        for (let i = next.length - 1; i >= 0; i--) {
          if (next[i].id === vars.localId) {
            next[i] = { ...next[i], id: userMessageId };
            break;
          }
        }
        next.push({
          id: assistantMessageId,
          role: "assistant",
          content: assistantContent,
        });
        return next;
      });
      queryClient.setQueryData(["roadmap", roadmapId], (old: unknown) => {
        if (!old || typeof old !== "object") return old;
        const current = old as { messages?: ChatMessage[] };
        const currentMessages = Array.isArray(current.messages) ? current.messages : [];
        const withoutOptimistic = currentMessages.filter((msg) => msg.id !== vars.localId);
        const nextMessages = [
          ...withoutOptimistic,
          { id: userMessageId, role: "user" as const, content: vars.text },
          { id: assistantMessageId, role: "assistant" as const, content: assistantContent },
        ];
        return { ...current, messages: nextMessages };
      });
      setLastFailed(null);
      if (isPlanRecord(res.updatedPlan) && isPlanRecord(res.basePlan)) {
        syncProposal({
          roadmapId,
          basePlan: res.basePlan,
          proposedPlan: res.updatedPlan,
        });
        toast.info("Review Atlas's proposed roadmap changes before applying them.");
      }
      setTimeout(() => inputRef.current?.focus(), 50);
    },
    onError: (e, vars) => {
      setLastFailed(vars.text);
      setOutage(true);setInput(vars.text);toast.error("Atlas could not reply. Your roadmap is still available.");
    },
  });

  const editMut = useMutation({
    mutationFn: async (vars: { messageId: string; newContent: string }) =>
      editResend({headers:aiHeaders("atlas"), data: { roadmapId, messageId: vars.messageId, language,newContent: vars.newContent } }),
    onSuccess: (res) => {
      setMessages((prev) => [
        ...prev,
        {
          id: res.assistantMessageId ?? crypto.randomUUID(),
          role: "assistant",
          content: res.reply || "Done.",
        },
      ]);
      if (isPlanRecord(res.updatedPlan) && isPlanRecord(res.basePlan)) {
        syncProposal({
          roadmapId,
          basePlan: res.basePlan,
          proposedPlan: res.updatedPlan,
        });
        toast.info("Review Atlas's proposed roadmap changes before applying them.");
      }
      setTimeout(() => inputRef.current?.focus(), 50);
    },
    onError: () => {setOutage(true);toast.error("Atlas could not update that message.")},
  });

  const isBusy = sendMut.isPending || editMut.isPending;
  const isProposalStorageReady = proposalStorageReadyKey === proposalStorageKey;
  const activePlanProposal =
    planProposal?.roadmapId === roadmapId ? planProposal : null;
  const hasPendingPlanProposal =
    activePlanProposal !== null || applyProposalMut.isPending || !isProposalStorageReady;
  const currentPlanPreview = activePlanProposal
    ? summarizeAtlasPlan(activePlanProposal.basePlan)
    : null;
  const proposedPlanPreview = activePlanProposal
    ? summarizeAtlasPlan(activePlanProposal.proposedPlan)
    : null;

  const handleSend = (overrideText?: string, overrideMode?: TutorMode) => {
    const useMode = overrideMode ?? mode;
    const opt = MODE_OPTIONS.find((o) => o.id === useMode);
    const rawText = (overrideText ?? input).trim();
    if (!available || !rawText || isBusy || hasPendingPlanProposal) return;
    const text =
      overrideText ||
      !opt?.promptPrefix ||
      rawText.toLowerCase().startsWith(opt.label.toLowerCase())
        ? rawText
        : `${opt.promptPrefix}${rawText}`;
    const localId = `local-${crypto.randomUUID()}`;
    setMessages((p) => [...p, { id: localId, role: "user", content: text }]);
    if (!overrideText) setInput("");
    sendMut.mutate({ text, mode: useMode, localId });
    // Reset to default mode after a one-shot tutor action
    if (!["interview","socratic","mentor","check"].includes(useMode)) setMode("default");
  };

  const handleCopy = async (m: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(m.content);
      setCopiedId(m.id);
      setTimeout(() => setCopiedId((id) => (id === m.id ? null : id)), 1200);
    } catch {
      toast.error("Couldn't copy");
    }
  };

  const startEdit = (m: ChatMessage) => {
    setEditingId(m.id);
    setEditDraft(m.content);
    setConfirmDeleteId(null);
  };
  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft("");
  };
  const saveEdit = (m: ChatMessage) => {
    const text = editDraft.trim();
    if (!text || isBusy) return;
    // Find index; truncate everything after this message locally.
    const idx = messages.findIndex((x) => x.id === m.id);
    if (idx === -1) return;
    setMessages((prev) => prev.slice(0, idx).concat([{ ...prev[idx], content: text }]));
    setEditingId(null);
    setEditDraft("");
    // Persist if message has a DB id (UUID, not "local-"/"intro")
    if (m.id.startsWith("local-") || m.id === "intro") {
      // Optimistic local-only edit can't hit the edit-and-resend endpoint;
      // fall back to a normal send of the new text.
      handleSend(text);
      return;
    }
    editMut.mutate({ messageId: m.id, newContent: text });
  };

  const confirmAndDelete = async (m: ChatMessage) => {
    if (deletingIds.has(m.id)) return;
    const idx = messages.findIndex((x) => x.id === m.id);
    if (idx === -1) return;
    const toDelete: ChatMessage[] = [m];
    // For user messages, also delete the immediately-following assistant reply
    if (m.role === "user" && messages[idx + 1]?.role === "assistant") {
      toDelete.push(messages[idx + 1]);
    }
    const deletedIds = new Set(toDelete.map((t) => t.id));
    deletedIds.forEach((id) => deletedMessageIdsRef.current.add(id));
    toDelete.forEach((item) => {
      if (item.id.startsWith("local-")) {
        pendingDeletedLocalMessagesRef.current.set(item.id, item.content);
      }
    });
    const queryKey = ["roadmap", roadmapId] as const;
    const previousRoadmapData = queryClient.getQueryData(queryKey);

    const removeDeletedFromCache = () => {
      queryClient.setQueryData(queryKey, (old: unknown) => {
        if (!old || typeof old !== "object") return old;
        const current = old as { messages?: Array<{ id?: unknown }> };
        if (!Array.isArray(current.messages)) return old;
        return {
          ...current,
          messages: current.messages.filter((msg) => !deletedIds.has(String(msg.id ?? ""))),
        };
      });
    };

    setDeletingIds((prev) => new Set(prev).add(m.id));
    setMessages((prev) => prev.filter((x) => !deletedIds.has(x.id)));
    removeDeletedFromCache();
    setConfirmDeleteId(null);
    const dbIds = toDelete
      .map((t) => t.id)
      .filter((id) => !id.startsWith("local-") && id !== "intro");
    try {
      if (dbIds.length) {
        await del({ data: { roadmapId, messageIds: dbIds } });
        await queryClient.invalidateQueries({ queryKey });
      }
    } catch (e) {
        setMessages(messages);
        deletedIds.forEach((id) => deletedMessageIdsRef.current.delete(id));
        toDelete.forEach((item) => pendingDeletedLocalMessagesRef.current.delete(item.id));
        queryClient.setQueryData(queryKey, previousRoadmapData);
        toast.error(e instanceof Error ? e.message : "Couldn't delete");
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(m.id);
        return next;
      });
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border/60 p-4">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-primary shadow-glow">
          <span className="text-lg">🦉</span>
        </div>
        <div>
          <h3 className="font-semibold leading-tight">Atlas</h3>
          <p className="text-xs text-muted-foreground">Your study assistant</p>
        </div>
        <span role="status" className="ml-auto text-sm text-muted-foreground">{status.isFetching?"Checking…":available?"AI enabled":"Unavailable"}</span>
        {onToggleFullscreen && (
          <button
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            className="inline-grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:text-foreground hover:bg-surface/70 transition"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        )}
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close Atlas"
            title="Close"
            className="inline-grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:text-foreground hover:bg-surface/70 transition"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 justify-between px-4 py-3 border-b border-border"><ApiKey onChange={()=>setOutage(false)}/><label className="flex items-center gap-2 text-sm"><span className="sr-only">Tutor language</span>
        <select className="rounded-lg bg-surface p-2" value={language} onChange={e=>{setLanguage(e.target.value as Language);try{localStorage.setItem("atlas-language",e.target.value)}catch{}}}>
         {languages.map(l=><option key={l} value={l}>{l}</option>)}
        </select>
      </label></div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {!available&&!messages.some(m=>m.id!=="intro")&&<div className="rounded-2xl bg-teal-300/5 border border-teal-300/15 p-4 text-sm leading-relaxed text-slate-300">
          <h3 className="font-semibold text-teal-200 mb-2">Getting started with Atlas</h3>
          <p>Choose Connect AI above to find a provider and test your key. Then ask Atlas to explain a topic or quiz you in your chosen language.</p>
        </div>}
        <AnimatePresence initial={false}>
          {messages.filter(m=>available||m.id!=="intro").map((m) => {
            const isUser = m.role === "user";
            const isEditing = editingId === m.id;
            const isConfirming = confirmDeleteId === m.id;
            const isDeleting = deletingIds.has(m.id);

            return (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`group/msg flex flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}
              >
                {isEditing && isUser ? (
                  <div className="w-full max-w-[85%]">
                    <textarea
                      ref={editRef}
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      rows={3}
                      className="w-full resize-none rounded-2xl border border-primary/40 bg-surface/40 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    <div className="mt-1.5 flex justify-end gap-2">
                      <button
                        onClick={cancelEdit}
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-surface"
                      >
                        <X className="h-3 w-3" /> Cancel
                      </button>
                      <button
                        onClick={() => saveEdit(m)}
                        disabled={!editDraft.trim() || isBusy}
                        className="inline-flex items-center gap-1 rounded-md bg-gradient-primary px-2 py-1 text-xs text-primary-foreground disabled:opacity-40"
                      >
                        <Check className="h-3 w-3" /> Save & Resend
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}>
                      {isUser ? (
                        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-gradient-primary text-primary-foreground px-3.5 py-2 text-sm whitespace-pre-wrap">
                          {m.content}
                        </div>
                      ) : (
                        <div className="max-w-[85%] text-sm markdown-content">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm, remarkMath]}
                            rehypePlugins={[rehypeKatex]}
                            components={{
                              code({
                                className,
                                children,
                                ...props
                              }: React.HTMLAttributes<HTMLElement> & {
                                children?: React.ReactNode;
                              }) {
                                const match = /language-(\w+)/.exec(className || "");
                                const lang = match?.[1]?.toLowerCase();
                                const text = String(children ?? "").replace(/\n$/, "");
                                if (lang === "mermaid") {
                                  return <Mermaid chart={text} />;
                                }
                                // Tag-based fast paths
                                if (lang === "quiz") {
                                  const data = tryParseJson(text);
                                  if (detectPayloadKind(data) === "quiz") {
                                    return <QuizCard roadmapId={roadmapId} data={data as QuizPayload} />;
                                  }
                                }
                                // Shape-driven fallback: ```json / untagged fences
                                if (lang !== "mermaid") {
                                  const data = tryParseJson(text);
                                  const kind = detectPayloadKind(data);
                                  if (kind === "quiz")
                                    return <QuizCard roadmapId={roadmapId} data={data as QuizPayload} />;
                                }
                                if (!match) {
                                  return (
                                    <code
                                      className="rounded bg-surface px-1 py-0.5 text-[0.85em]"
                                      {...props}
                                    >
                                      {children}
                                    </code>
                                  );
                                }
                                return (
                                  <pre className="my-2 overflow-x-auto rounded-lg bg-surface border border-border p-3 text-xs">
                                    <code className={className} {...props}>
                                      {children}
                                    </code>
                                  </pre>
                                );
                              },
                            }}
                          >
                            {normalizeAssistantContent(m.content.replace(/<\/?center>/gi,""))}
                          </ReactMarkdown>
                        </div>
                      )}
                    </div>

                    {/* Message actions */}
                    {m.id !== "intro" && (
                      <div
                        className={`flex items-center gap-1 opacity-60 group-hover/msg:opacity-100 focus-within:opacity-100 transition-opacity duration-150 ${
                          isUser ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isUser && (
                          <IconBtn
                            onClick={() => handleCopy(m)}
                            label={copiedId === m.id ? "Copied" : "Copy"}
                            tone="default"
                          >
                            {copiedId === m.id ? (
                              <Check className="h-3.5 w-3.5 text-success" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </IconBtn>
                        )}
                        {available && isUser && (
                          <IconBtn onClick={() => startEdit(m)} label="Edit & resend" tone="default">
                            <Pencil className="h-3.5 w-3.5" />
                          </IconBtn>
                        )}
                        <IconBtn
                          onClick={() => setConfirmDeleteId(isConfirming ? null : m.id)}
                          label="Delete"
                          tone="danger"
                          active={isConfirming}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </IconBtn>
                      </div>
                    )}

                    {isConfirming && (
                      <div
                        className={`flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-xs shadow-sm ${
                          isUser ? "self-end" : "self-start"
                        }`}
                      >
                        <span className="text-foreground/80">
                          {isUser ? "Delete this message and its reply?" : "Delete this message?"}
                        </span>
                        <button
                          type="button"
                          aria-label={`Confirm delete message ${m.id}`}
                          onClick={() => confirmAndDelete(m)}
                          disabled={isDeleting}
                          className="inline-flex items-center gap-1 rounded-md bg-destructive px-2 py-1 text-[11px] font-semibold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-60 transition"
                        >
                          {isDeleting ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Trash2 className="h-3 w-3" />
                          )}
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-surface/80 transition"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {!isProposalStorageReady && (
          <div role="status" className="text-xs text-muted-foreground">
            Checking for a saved Atlas proposal…
          </div>
        )}

        {activePlanProposal && currentPlanPreview && proposedPlanPreview && (
          <section
            role="region"
            aria-labelledby={proposalHeadingId}
            className="rounded-xl border border-primary/30 bg-primary/5 p-4"
          >
            <h4
              ref={proposalHeadingRef}
              id={proposalHeadingId}
              tabIndex={-1}
              className="font-semibold focus:outline-none"
            >
              Review proposed roadmap changes
            </h4>
            <p aria-live="polite" className="mt-1 text-xs text-muted-foreground">
              Your roadmap has not changed. Review this proposal and choose whether to apply it.
            </p>
            {proposalStorageError && (
              <p role="status" className="mt-2 text-xs text-destructive">
                This proposal could not be saved in this tab. Apply or discard it before navigating away.
              </p>
            )}
            <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <p className="rounded-lg bg-background/50 p-2">
                Current: {currentPlanPreview.dayCount} days, {currentPlanPreview.topicCount} topics
              </p>
              <p className="rounded-lg bg-background/50 p-2">
                Proposed: {proposedPlanPreview.dayCount} days, {proposedPlanPreview.topicCount} topics
              </p>
            </div>
            <div className="mt-3 max-h-56 space-y-2 overflow-y-auto rounded-lg border border-border/70 bg-background/40 p-3 text-xs">
              <p className="font-medium">{proposedPlanPreview.title}</p>
              {proposedPlanPreview.phases.map((phase, phaseIndex) => (
                <div key={`${phase.title}-${phaseIndex}`}>
                  <p className="font-semibold">{phase.title}</p>
                  {phase.days.map((day, dayIndex) => (
                    <div key={`${day.label}-${dayIndex}`} className="ml-3 mt-1">
                      <p className="text-muted-foreground">{day.label}</p>
                      {day.topics.length > 0 && (
                        <ul className="ml-4 list-disc">
                          {day.topics.map((topic, topicIndex) => (
                            <li key={`${topic}-${topicIndex}`}>{topic}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              ))}
              {proposedPlanPreview.highPriorityTopics.length > 0 && (
                <div>
                  <p className="font-semibold">High-priority topics</p>
                  <ul className="ml-4 list-disc">
                    {proposedPlanPreview.highPriorityTopics.map((topic, index) => (
                      <li key={`${topic}-${index}`}>{topic}</li>
                    ))}
                  </ul>
                </div>
              )}
              <details className="border-t border-border/70 pt-2">
                <summary className="cursor-pointer font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  View complete proposal
                </summary>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[10px]">
                  {JSON.stringify(activePlanProposal.proposedPlan, null, 2)}
                </pre>
              </details>
              <details className="border-t border-border/70 pt-2">
                <summary className="cursor-pointer font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  View current roadmap
                </summary>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[10px]">
                  {JSON.stringify(activePlanProposal.basePlan, null, 2)}
                </pre>
              </details>
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={applyProposalMut.isPending}
                onClick={() => applyProposalMut.mutate(activePlanProposal)}
                className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
              >
                {applyProposalMut.isPending ? "Applying…" : "Apply proposal"}
              </button>
              <button
                type="button"
                disabled={applyProposalMut.isPending}
                onClick={() => {
                  syncProposal(null);
                  setTimeout(() => inputRef.current?.focus(), 0);
                }}
                className="rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
              >
                Discard
              </button>
            </div>
          </section>
        )}

        {isBusy && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary animate-pulse" />
            <span className="inline-flex gap-0.5">
              Atlas is thinking
              <span className="animate-pulse">.</span>
              <span className="animate-pulse [animation-delay:120ms]">.</span>
              <span className="animate-pulse [animation-delay:240ms]">.</span>
            </span>
          </div>
        )}

        {available && lastFailed && !isBusy && (
          <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
            Atlas could not reply.
            <button
              onClick={() => {
                const t = lastFailed;
                setLastFailed(null);
                if (t) handleSend(t, "default");
              }}
              className="inline-flex items-center gap-1 rounded bg-destructive/20 px-1.5 py-0.5 hover:bg-destructive/30"
            >
              <RotateCw className="h-3 w-3" /> Retry
            </button>
          </div>
        )}
      </div>

      {!available&&<section className="p-4 border-t space-y-3 text-sm overflow-y-auto">
<p>{status.isFetching?"Checking tutor availability…":"Connect AI to ask questions and generate quizzes, or practice without a key."}</p>
<button className="rounded-lg bg-teal-300 px-3 py-2 font-semibold text-slate-950" onClick={()=>setPractice(!practice)}>{practice?drill[1]:drill[0]}</button>
{practice&&<p>{drill[2]}</p>}
<button className="ml-3 underline" disabled={status.isFetching} onClick={async()=>{await status.refetch();setOutage(false)}}>Check again</button>
</section>}
<div hidden={!available} className="border-t border-border/60 p-3 space-y-2">
        <div className="flex items-center gap-2">
          <ModeMenu open={modeOpen} onOpenChange={showModes}>
          <ModeTrigger disabled={hasPendingPlanProposal} className="flex flex-1 items-center justify-between gap-2 rounded-xl border bg-surface px-3 py-2 text-sm hover:border-teal-300" aria-label={"Tutor mode · "+(MODE_OPTIONS.find(o=>o.id===mode)?.label??"Ask Atlas")}>{MODE_OPTIONS.find(o=>o.id===mode)?.label??"Ask Atlas"} <span aria-hidden>⌃</span></ModeTrigger>
          <ModePanel container={inputRef.current?.closest("dialog")} onEscapeKeyDown={event=>{event.preventDefault();showModes(false)}} side="top" align="start" onCloseAutoFocus={e=>{e.preventDefault();inputRef.current?.focus()}} className="w-[min(24rem,92vw)] max-h-[55dvh] overflow-auto rounded-2xl bg-slate-950 p-2">
          <button type="button" className="w-full rounded-lg p-2 text-left text-sm text-teal-200 hover:bg-white/10" onClick={()=>{setMode("default");showModes(false)}}>Ask Atlas · Standard chat</button>
          {MODE_OPTIONS.map(o=><button key={o.id} type="button" aria-pressed={mode===o.id} className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left hover:bg-white/10 aria-pressed:bg-teal-300/15" onClick={()=>{setMode(o.id);showModes(false)}}><o.icon className="mt-1 size-4 shrink-0 text-teal-300"/><span><b className="block text-sm">{o.label}</b><span className="block text-xs text-slate-300">{o.hint}</span></span></button>)}
          </ModePanel></ModeMenu>
          <button type="button" aria-pressed={mode==="quiz"} disabled={hasPendingPlanProposal} onClick={()=>{setMode(mode==="quiz"?"default":"quiz");inputRef.current?.focus()}} className="rounded-lg border border-teal-300/30 px-3 py-1.5 text-sm text-teal-200 aria-pressed:bg-teal-400/20">Quiz</button>
        </div>
        {mode!=="default"&&<div className="flex items-start gap-2 text-xs text-teal-100"><span className="flex-1">{MODE_OPTIONS.find(o=>o.id===mode)?.hint}</span><button type="button" className="underline" onClick={()=>setMode("default")}>Exit mode</button></div>}
        <div className="relative">
          <textarea
            ref={inputRef} aria-label="Message Atlas"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            disabled={isBusy || hasPendingPlanProposal}
            placeholder={
              mode === "default"
                ? "Ask Atlas anything..."
                : `${MODE_OPTIONS.find((o) => o.id === mode)?.label}: type a topic...`
            }
            rows={2}
            className="w-full resize-none rounded-xl border border-border bg-surface/40 px-3 py-2.5 pr-12 text-sm focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
          />
          <button
            aria-label="Send message" onClick={() => handleSend()}
            disabled={!input.trim() || isBusy || hasPendingPlanProposal}
            className="absolute bottom-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-lg bg-gradient-primary text-primary-foreground disabled:opacity-40 transition"
          >
            {isBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
        <p className="text-[10px] text-muted-foreground text-center">
          Shift+Enter for newline • Enter to send
        </p>
      </div>
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  label,
  tone = "default",
  active = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  tone?: "default" | "danger";
  active?: boolean;
}) {
  const base =
    "inline-grid h-7 w-7 place-items-center rounded-md border transition-colors";
  const styles =
    tone === "danger"
      ? active
        ? "border-destructive/50 bg-destructive/15 text-destructive"
        : "border-transparent text-muted-foreground hover:text-destructive hover:bg-destructive/10 hover:border-destructive/30"
      : "border-transparent text-muted-foreground hover:text-foreground hover:bg-surface/70 hover:border-border";
  return (
    <button onClick={onClick} aria-label={label} title={label} className={`${base} ${styles}`}>
      {children}
    </button>
  );
}
