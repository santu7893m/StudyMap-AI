import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { searchTopicResources, searchTextbookDocs, buildFallbackLinks } from "./resources.server";
import type { DocsResource, YoutubeResource } from "./url-validation";

const TopicInput = z.object({
  topic: z.string().min(1).max(300),
  courseContext: z.string().min(1).max(300),
  force: z.boolean().optional().default(false),
  roadmapId: z.string().uuid().optional(),
  topicId: z.string().min(1).max(120).regex(/^[a-zA-Z0-9._-]+$/).optional(),
}).refine((value) => Boolean(value.roadmapId) === Boolean(value.topicId));

const TextbookInput = z.object({
  courseName: z.string().min(1).max(300),
  force: z.boolean().optional().default(false),
});

const CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
/** Bump when ranking/allowlist logic changes so previously cached picks
 *  (which may contain paid or non-free hosts, or overlong videos) are ignored. */
// v7 — reject search-result pages as direct educational resources.
const CACHE_VERSION = "v7";

export type TopicResourcesResult = {
  youtube: YoutubeResource | null;
  docs: DocsResource | null;
  source: "cache" | "live" | "stale" | "fallback";
  fallbackLinks?: { youtubeSearchUrl: string; googleSearchUrl: string };
};

export type TextbookResourceResult = {
  docs: DocsResource | null;
  source: "cache" | "live" | "stale" | "fallback";
  fallbackLinks?: { youtubeSearchUrl: string; googleSearchUrl: string };
};

function isFresh(fetchedAt: string | null | undefined): boolean {
  if (!fetchedAt) return false;
  return Date.now() - new Date(fetchedAt).getTime() < CACHE_MAX_AGE_MS;
}

async function saveRoadmapResources(
  supabase: SupabaseClient<Database>,
  userId: string,
  roadmapId: string | undefined,
  topicId: string | undefined,
  result: TopicResourcesResult,
): Promise<void> {
  if (!roadmapId || !topicId) return;
  const rows = [
    result.youtube && {
      user_id: userId,
      roadmap_id: roadmapId,
      topic_id: topicId,
      resource_type: "video" as const,
      title: result.youtube.title,
      url: result.youtube.url,
      source: "YouTube",
      description: null,
      duration: result.youtube.duration ?? null,
      language: null,
      verification_status: "unverified" as const,
    },
    result.docs && {
      user_id: userId,
      roadmap_id: roadmapId,
      topic_id: topicId,
      resource_type: "reading" as const,
      title: result.docs.title,
      url: result.docs.url,
      source: result.docs.source,
      description: null,
      duration: null,
      language: null,
      verification_status: "unverified" as const,
    },
  ].filter((row): row is NonNullable<typeof row> => !!row);
  if (!rows.length) return;
  const { error } = await supabase
    .from("roadmap_resources")
    .upsert(rows, {
      onConflict: "roadmap_id,topic_id,resource_type,url",
      ignoreDuplicates: true,
    });
  if (error && !["PGRST205","42P01"].includes(error.code)) throw new Error("Discovered resources could not be saved to this roadmap.");
}

export const fetchTopicResources = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => TopicInput.parse(d))
  .handler(async ({ data, context }): Promise<TopicResourcesResult> => {
    const topic = data.topic.trim();
    const courseContext = data.courseContext.trim();
    const cacheKey = `${CACHE_VERSION}::${topic.toLowerCase()}::${courseContext.toLowerCase()}`;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Step 1 — cache lookup
    const { data: existing, error: cacheReadError } = await supabaseAdmin
      .from("topic_resource_cache")
      .select("youtube,docs,fetched_at")
      .eq("cache_key", cacheKey)
      .maybeSingle();
    if (cacheReadError) throw new Error("Saved resource metadata could not be loaded.");

    if (!data.force && existing && isFresh(existing.fetched_at)) {
      const result: TopicResourcesResult = {
        youtube: (existing.youtube as YoutubeResource | null) ?? null,
        docs: (existing.docs as DocsResource | null) ?? null,
        source: "cache",
      };
      await saveRoadmapResources(
        context.supabase,
        context.userId,
        data.roadmapId,
        data.topicId,
        result,
      );
      return result;
    }

    // Step 2 — live fetch. Provider outages can use stale verified metadata.
    let res: Awaited<ReturnType<typeof searchTopicResources>>;
    try {
      res = await searchTopicResources(topic, courseContext);
    } catch (err) {
      console.warn("[fetchTopicResources] live fetch failed:", err);
      if (existing) {
        const result: TopicResourcesResult = {
          youtube: (existing.youtube as YoutubeResource | null) ?? null,
          docs: (existing.docs as DocsResource | null) ?? null,
          source: "stale",
        };
        await saveRoadmapResources(
          context.supabase,
          context.userId,
          data.roadmapId,
          data.topicId,
          result,
        );
        return result;
      }
      return {
        youtube: null,
        docs: null,
        source: "fallback",
        fallbackLinks: buildFallbackLinks(topic, courseContext),
      };
    }

    const { error: cacheWriteError } = await supabaseAdmin.from("topic_resource_cache").upsert(
      {
        cache_key: cacheKey,
        youtube: res.youtube ?? null,
        docs: res.docs ?? null,
        fetched_at: new Date().toISOString(),
      },
      { onConflict: "cache_key" },
    );
    if (cacheWriteError) throw new Error("Discovered resources could not be saved to the shared cache.");
    const result: TopicResourcesResult = {
      youtube: res.youtube,
      docs: res.docs,
      source: "live",
      ...(!res.youtube || !res.docs
        ? { fallbackLinks: buildFallbackLinks(topic, courseContext) }
        : {}),
    };
    await saveRoadmapResources(
      context.supabase,
      context.userId,
      data.roadmapId,
      data.topicId,
      result,
    );
    if (!res.youtube && !res.docs) {
      return {
        youtube: null,
        docs: null,
        source: "fallback",
        fallbackLinks: buildFallbackLinks(topic, courseContext),
      };
    }
    return result;
  });

export const fetchTextbookResource = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => TextbookInput.parse(d))
  .handler(async ({ data }): Promise<TextbookResourceResult> => {
    const courseName = data.courseName.trim();
    const cacheKey = `${CACHE_VERSION}::${courseName.toLowerCase()}`;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing } = await supabaseAdmin
      .from("textbook_resource_cache")
      .select("docs,fetched_at")
      .eq("cache_key", cacheKey)
      .maybeSingle();

    if (!data.force && existing && isFresh(existing.fetched_at)) {
      return {
        docs: (existing.docs as DocsResource | null) ?? null,
        source: "cache",
      };
    }

    try {
      const res = await searchTextbookDocs(courseName);
      await supabaseAdmin.from("textbook_resource_cache").upsert(
        {
          cache_key: cacheKey,
          docs: res.docs ?? null,
          fetched_at: new Date().toISOString(),
        },
        { onConflict: "cache_key" },
      );
      if (!res.docs) {
        return {
          docs: null,
          source: "fallback",
          fallbackLinks: buildFallbackLinks(courseName),
        };
      }
      return { docs: res.docs, source: "live" };
    } catch (err) {
      console.warn("[fetchTextbookResource] live fetch failed:", err);
      if (existing) {
        return {
          docs: (existing.docs as DocsResource | null) ?? null,
          source: "stale",
        };
      }
      return {
        docs: null,
        source: "fallback",
        fallbackLinks: buildFallbackLinks(courseName),
      };
    }
  });

const ReportInput = z.object({
  url: z.string().url().max(2048),
  kind: z.enum(["topic", "textbook"]),
  topic: z.string().max(300).optional(),
  courseContext: z.string().max(300).optional(),
  courseName: z.string().max(300).optional(),
});

/** User-reported broken/paid/wrong resource. Marks the URL as bad in
 *  link_verifications and evicts the enclosing cache row so the next
 *  open re-runs the picker (which will now skip the reported URL). */
export const reportBrokenResource = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => ReportInput.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("link_verifications").upsert(
      {
        url: data.url,
        ok: false,
        final_url: null,
        reason: "user_reported",
        checked_at: new Date().toISOString(),
      },
      { onConflict: "url" },
    );
    if (data.kind === "topic" && data.topic && data.courseContext) {
      const key = `${CACHE_VERSION}::${data.topic.toLowerCase()}::${data.courseContext.toLowerCase()}`;
      await supabaseAdmin.from("topic_resource_cache").delete().eq("cache_key", key);
    }
    if (data.kind === "textbook" && data.courseName) {
      const key = `${CACHE_VERSION}::${data.courseName.toLowerCase()}`;
      await supabaseAdmin.from("textbook_resource_cache").delete().eq("cache_key", key);
    }
    return { ok: true };
  });
