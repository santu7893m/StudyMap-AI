import {ApiKey} from "@/components/app/ApiKey"
import {aiHeaders} from "@/lib/personal-ai"
import {languages,drills,type Language} from "@/lib/month-two";
import {getAtlasStatus} from "@/lib/roadmaps.functions";
import { useEffect, useRef, useState } from "react";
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

export type TutorMode = "default" | "explain_simply" | "exam_focused" | "detailed" | "quiz";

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
    hint: "ELI12",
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
  {
    id: "quiz",
    label: "Generate Quiz",
    hint: "MCQs",
    icon: GraduationCap,
    promptPrefix: "Generate a quiz on: ",
  },
];

export type ChatMessage = { id: string; role: "user" | "assistant"; content: string };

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
  const [mode, setMode] = useState<TutorMode>("default");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastFailed, setLastFailed] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const deletedMessageIdsRef = useRef<Set<string>>(new Set());
  const pendingDeletedLocalMessagesRef = useRef<Map<string, string>>(new Map());

  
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
  }, [messages]);
  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus();
      editRef.current.setSelectionRange(editDraft.length, editDraft.length);
    }
  }, [editingId]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendMut = useMutation({
    mutationFn: async (vars: { text: string; mode: TutorMode; localId: string }) =>
      send({headers:aiHeaders(), data: { roadmapId, language,message: vars.text, mode: vars.mode } }),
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
      if (res.updatedPlan) {
        onPlanUpdate();
        toast.success("Roadmap updated");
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
      editResend({headers:aiHeaders(), data: { roadmapId, messageId: vars.messageId, language,newContent: vars.newContent } }),
    onSuccess: (res) => {
      setMessages((prev) => [
        ...prev,
        {
          id: res.assistantMessageId ?? crypto.randomUUID(),
          role: "assistant",
          content: res.reply || "Done.",
        },
      ]);
      if (res.updatedPlan) {
        onPlanUpdate();
        toast.success("Roadmap updated");
      }
      setTimeout(() => inputRef.current?.focus(), 50);
    },
    onError: () => {setOutage(true);toast.error("Atlas could not update that message.")},
  });

  const isBusy = sendMut.isPending || editMut.isPending;

  const handleSend = (overrideText?: string, overrideMode?: TutorMode) => {
    const useMode = overrideMode ?? mode;
    const opt = MODE_OPTIONS.find((o) => o.id === useMode);
    const rawText = (overrideText ?? input).trim();
    if (!available || !rawText || isBusy) return;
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
    if (useMode !== "default") setMode("default");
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
                            {normalizeAssistantContent(m.content)}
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
        <div className="flex flex-wrap gap-1.5">
          {MODE_OPTIONS.map((opt) => {
            const active = mode === opt.id;
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(active ? "default" : opt.id)}
                title={opt.hint}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? "border-primary/60 bg-primary/15 text-primary"
                    : "border-border bg-surface/40 text-muted-foreground hover:text-foreground hover:border-primary/40"
                }`}
              >
                <Icon className="h-3 w-3" />
                {opt.label}
              </button>
            );
          })}
        </div>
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
            disabled={isBusy}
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
            disabled={!input.trim() || isBusy}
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
