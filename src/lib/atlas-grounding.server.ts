import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { dbError } from "@/lib/db-errors";

/**
 * Atlas grounding: find topics in the user's roadmap that match the current
 * question, pull cached resource text for those topics, and format a citation
 * block. This makes Atlas answer from THIS student's own roadmap + verified
 * resources instead of generic web knowledge.
 */

type PlanTopic = {
  title?: string;
  description?: string;
  resources?: Array<{ title?: string; url?: string; type?: string }>;
};

const STOP = new Set([
  "the","a","an","and","or","but","of","in","on","for","to","is","are","was","were",
  "what","how","why","when","where","which","who","whom","this","that","these","those",
  "explain","tell","me","about","please","can","you","i","my","do","does","with","from",
  "as","at","by","be","been","being","have","has","had","it","its","if","so","not","no",
  "up","down","out","into","over","under","than","then","them","they","we","us","our",
  "your","yours","mine","topic","topics","chapter","concept","concepts","help","need",
]);

function keywords(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s+#.-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !STOP.has(w)),
    ),
  );
}

function scoreTopic(topic: PlanTopic, kws: string[]): number {
  const hay = `${topic.title ?? ""} ${topic.description ?? ""}`.toLowerCase();
  if (!hay.trim()) return 0;
  let s = 0;
  for (const k of kws) if (hay.includes(k)) s += hay.includes(` ${k} `) ? 3 : 2;
  // small boost if title itself contains a keyword
  const title = (topic.title ?? "").toLowerCase();
  for (const k of kws) if (title.includes(k)) s += 2;
  return s;
}

export async function buildGroundingBlock(args: {
  supabase: SupabaseClient<Database>;
  plan: Record<string, unknown>;
  userMessage: string;
}): Promise<string> {
  const { supabase, plan, userMessage } = args;
  const kws = keywords(userMessage);
  if (kws.length === 0) return "";

  const phases = Array.isArray(plan.phases) ? (plan.phases as Array<Record<string, unknown>>) : [];
  const scored: Array<{ topic: PlanTopic; phase: string; score: number }> = [];
  for (const ph of phases) {
    const phaseTitle = (ph.title as string) ?? "";
    const days = Array.isArray(ph.days) ? (ph.days as Array<Record<string, unknown>>) : [];
    for (const d of days) {
      const topics = Array.isArray(d.topics) ? (d.topics as PlanTopic[]) : [];
      for (const t of topics) {
        const score = scoreTopic(t, kws);
        if (score >= 3) scored.push({ topic: t, phase: phaseTitle, score });
      }
    }
  }
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 3);
  if (top.length === 0) return "";

  // Collect resource URLs across the top topics (cap to 4).
  const urls: string[] = [];
  const urlMeta = new Map<string, { title: string; topicTitle: string }>();
  for (const { topic } of top) {
    for (const r of topic.resources ?? []) {
      if (r?.url && !urlMeta.has(r.url)) {
        urls.push(r.url);
        urlMeta.set(r.url, { title: r.title ?? r.url, topicTitle: topic.title ?? "" });
      }
      if (urls.length >= 4) break;
    }
    if (urls.length >= 4) break;
  }

  let cached: Array<{ url: string; title: string | null; content: string }> = [];
  if (urls.length > 0) {
    const { data, error } = await supabase
      .from("resource_cache")
      .select("url, title, content")
      .in("url", urls);
    if (error) throw dbError(error, "buildAtlasGroundingBlock");
    cached = data ?? [];
  }

  const lines: string[] = ["GROUNDED CONTEXT (use these facts from the student's own roadmap; cite as [1], [2] with URLs when you quote):"];
  const citations: Array<{ n: number; url: string; title: string }> = [];

  lines.push("\nRELEVANT TOPICS FROM THIS ROADMAP:");
  top.forEach((t, i) => {
    lines.push(`- (Phase: ${t.phase}) ${t.topic.title ?? "(untitled)"}${t.topic.description ? ` — ${t.topic.description.slice(0, 240)}` : ""}`);
    void i;
  });

  if (cached.length > 0) {
    lines.push("\nRESOURCE EXCERPTS (verified links; prefer these over generic web knowledge):");
    cached.slice(0, 3).forEach((c, i) => {
      const n = i + 1;
      const meta = urlMeta.get(c.url);
      const title = c.title ?? meta?.title ?? c.url;
      citations.push({ n, url: c.url, title });
      const excerpt = c.content.replace(/\s+/g, " ").slice(0, 900);
      lines.push(`\n[${n}] ${title} — ${c.url}\n${excerpt}`);
    });
  }

  if (citations.length > 0) {
    lines.push(
      `\nWhen you use a fact from an excerpt, append the [n] marker and end your reply with a "Sources" section listing each cited link.`,
    );
  } else {
    lines.push(
      `\n(No cached resource content matched — answer from the roadmap topic descriptions above and general knowledge, but do not invent URLs.)`,
    );
  }

  return lines.join("\n");
}
