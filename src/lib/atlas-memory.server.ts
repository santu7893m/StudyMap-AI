import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { generateTextWithFallback } from "./ai-gateway.server";
import { dbError } from "@/lib/db-errors";

export type MemoryKind = "preference" | "goal" | "struggle" | "strength" | "fact" | "schedule" | "style";

export type AtlasMemory = {
  id: string;
  kind: MemoryKind;
  content: string;
  importance: number;
  roadmap_id: string | null;
};

const MAX_MEMORIES_IN_CONTEXT = 12;

/** Fetch the top memories relevant to this session (user-wide + roadmap-specific). */
export async function loadRelevantMemories(
  supabase: SupabaseClient<Database>,
  userId: string,
  roadmapId: string | null,
): Promise<AtlasMemory[]> {
  const { data, error } = await supabase
    .from("atlas_memories")
    .select("id, kind, content, importance, roadmap_id")
    .eq("user_id", userId)
    .or(roadmapId ? `roadmap_id.is.null,roadmap_id.eq.${roadmapId}` : `roadmap_id.is.null`)
    .order("importance", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(MAX_MEMORIES_IN_CONTEXT);
  if (error) throw dbError(error, "loadRelevantAtlasMemories");
  return (data ?? []) as AtlasMemory[];
}

/** Fetch aggregate study context: last-7-days minutes, active days, top topics. */
export async function loadStudyContext(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<string> {
  const since = new Date();
  since.setDate(since.getDate() - 7);
  const { data: sessions, error: sessionsError } = await supabase
    .from("study_sessions")
    .select("duration_seconds, started_at, topic_id")
    .eq("user_id", userId)
    .gte("started_at", since.toISOString())
    .order("started_at", { ascending: false })
    .limit(200);

  if (sessionsError) {
    dbError(sessionsError, "loadAtlasStudyContext.sessions");
    return "STUDY CONTEXT (last 7 days): unavailable because study activity could not be retrieved. Do not assume there were no sessions.";
  }

  if (!sessions || sessions.length === 0) {
    return "STUDY CONTEXT (last 7 days): no study sessions recorded yet.";
  }
  const totalSec = sessions.reduce((s, r) => s + (r.duration_seconds ?? 0), 0);
  const days = new Set(sessions.map((s) => (s.started_at ?? "").slice(0, 10))).size;
  const minutes = Math.round(totalSec / 60);
  const avgPerDay = days > 0 ? Math.round(minutes / days) : 0;

  const { data: stats, error: statsError } = await supabase
    .from("user_stats")
    .select("xp_total, level, current_streak, longest_streak")
    .eq("user_id", userId)
    .maybeSingle();

  let statsContext: string;
  if (statsError) {
    dbError(statsError, "loadAtlasStudyContext.stats");
    statsContext = "- XP and streak metrics: unavailable; do not assume they are zero";
  } else if (stats) {
    statsContext = `- XP: ${stats.xp_total} · Level ${stats.level} · Streak ${stats.current_streak} (best ${stats.longest_streak})`;
  } else {
    statsContext = "- XP and streak metrics: no saved stats record";
  }

  return `STUDY CONTEXT (last 7 days):
- Total study time: ${minutes} min across ${days} active day(s) (avg ${avgPerDay} min/active day)
- Sessions logged: ${sessions.length}
${statsContext}`;
}

/** Build the memory section injected into the Atlas system prompt. */
export function formatMemoriesForPrompt(memories: AtlasMemory[]): string {
  if (memories.length === 0) {
    return "WHAT YOU KNOW ABOUT THIS STUDENT: (nothing yet — start learning about them from this conversation.)";
  }
  const grouped: Record<string, string[]> = {};
  for (const m of memories) {
    (grouped[m.kind] ||= []).push(`- ${m.content}`);
  }
  const order: MemoryKind[] = ["goal", "preference", "style", "struggle", "strength", "schedule", "fact"];
  const lines: string[] = ["WHAT YOU KNOW ABOUT THIS STUDENT (use naturally, never quote back verbatim):"];
  for (const k of order) {
    if (grouped[k]?.length) {
      lines.push(`\n${k.toUpperCase()}:\n${grouped[k].join("\n")}`);
    }
  }
  return lines.join("\n");
}

const EXTRACT_SYSTEM = `You are a memory extractor. Read the latest exchange between a student and their AI tutor. Extract at most 3 durable, useful facts about the STUDENT that would help future tutoring — their goals, preferences, learning style, struggles, strengths, exam dates, schedule, or background.

Return STRICT JSON only:
{"memories":[{"kind":"preference|goal|struggle|strength|fact|schedule|style","content":"short factual sentence, max 200 chars","importance":1-5}]}

Rules:
- Only extract STABLE facts about the student, not transient chat details.
- Do NOT extract the tutor's answers, opinions, or generic study advice.
- Do NOT extract anything if nothing durable was revealed. Return {"memories":[]}.
- content must be self-contained (a future tutor with no context should understand it).
- importance: 5 = big goal/exam, 4 = strong preference, 3 = normal, 2 = mild, 1 = trivial.`;

/** Fire-and-forget: extract memories from the last exchange and persist. */
export async function extractAndSaveMemories(args: {
  supabase: SupabaseClient<Database>;
  userId: string;
  roadmapId: string | null;
  userMessage: string;
  assistantMessage: string;
  existingMemories: AtlasMemory[];
}): Promise<void> {
  const { supabase, userId, roadmapId, userMessage, assistantMessage, existingMemories } = args;
  try {
    const existingSummary = existingMemories.length
      ? `\nAlready known (do not duplicate these):\n${existingMemories.map((m) => `- [${m.kind}] ${m.content}`).join("\n")}`
      : "";
    const { text } = await generateTextWithFallback({
      system: EXTRACT_SYSTEM,
      messages: [
        {
          role: "user",
          content: `STUDENT SAID:\n${userMessage.slice(0, 1500)}\n\nTUTOR REPLIED:\n${assistantMessage.slice(0, 1500)}${existingSummary}\n\nReturn JSON now.`,
        },
      ],
    });
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return;
    const parsed = JSON.parse(jsonMatch[0]) as {
      memories?: Array<{ kind?: string; content?: string; importance?: number }>;
    };
    const valid = (parsed.memories ?? [])
      .filter(
        (m): m is { kind: MemoryKind; content: string; importance: number } =>
          typeof m.content === "string" &&
          m.content.trim().length > 0 &&
          m.content.length <= 500 &&
          typeof m.kind === "string" &&
          ["preference", "goal", "struggle", "strength", "fact", "schedule", "style"].includes(m.kind) &&
          typeof m.importance === "number",
      )
      .slice(0, 3)
      .map((m) => ({
        user_id: userId,
        roadmap_id: roadmapId,
        kind: m.kind,
        content: m.content.trim().slice(0, 500),
        importance: Math.max(1, Math.min(5, Math.round(m.importance))),
        source: "atlas" as const,
      }));
    if (valid.length === 0) return;
    await supabase.from("atlas_memories").insert(valid);
  } catch {
    // memory extraction is best-effort; never break the reply
  }
}
