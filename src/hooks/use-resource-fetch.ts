import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { fetchTopicResources, fetchTextbookResource } from "@/lib/resources.functions";
import { isPaidOrUpsellHost, type DocsResource, type YoutubeResource } from "@/lib/url-validation";
import { readingUrl } from "@/lib/resource-ready";

/** Strip any prefetched pick that points at a paid / upsell host. Old
 *  roadmaps generated before the Resource Curation Directive landed may have
 *  baked such URLs into their plan JSON — drop them so the reader falls through
 *  to a fresh live/cached fetch (which now enforces strict free verification). */
function sanitizeDocs(d: DocsResource | null | undefined): DocsResource | null {
  if (!d?.url) return null;
  const url = readingUrl(d.url);
  if (!url || isPaidOrUpsellHost(url)) return null;
  return { ...d, url };
}

export type FallbackLinks = { youtubeSearchUrl: string; googleSearchUrl: string };

export type TopicResources = {
  youtube: YoutubeResource | null;
  docs: DocsResource | null;
  source?: "cache" | "live" | "stale" | "fallback";
  fallbackLinks?: FallbackLinks;
  /** True when the plan already carries these links (frozen at generation time). */
  prefetched?: boolean;
};

export type TextbookResources = {
  docs: DocsResource | null;
  source?: "cache" | "live" | "stale" | "fallback";
  fallbackLinks?: FallbackLinks;
  prefetched?: boolean;
};

export type FetchState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; error: string };

/* Module-scoped concurrency limiter (max 3 in flight) + dedupe cache. */

const MAX_CONCURRENT = 3;
let active = 0;
const queue: Array<() => void> = [];

function acquire(): Promise<void> {
  return new Promise((resolve) => {
    if (active < MAX_CONCURRENT) {
      active += 1;
      resolve();
    } else {
      queue.push(() => {
        active += 1;
        resolve();
      });
    }
  });
}

function release() {
  active -= 1;
  const next = queue.shift();
  if (next) next();
}

const topicCache = new Map<string, Promise<TopicResources>>();
const textbookCache = new Map<string, Promise<TextbookResources>>();

export function useTopicResources(
  topic: string,
  courseContext: string,
  cached?: TopicResources | null,
  deferUntilRequested = false,
  roadmapId?: string | null,
  topicId?: string | null,
) {
  const callFn = useServerFn(fetchTopicResources);
  // If the plan itself carries resources (frozen at generation time), we treat
  // them as authoritative and NEVER call the live-search providers on open —
  // UNLESS every baked-in pick is a paid/upsell host, in which case we let
  // the roadmap self-heal via a fresh cached fetch.
  // NOTE: The generation-time resources now follow the Resource Curation Directive,
  // so they should already be 100% free and from trusted sources.
  const sanitizedDocs = sanitizeDocs(cached?.docs ?? null);
  const sanitizedYoutube = cached?.youtube ?? null;
  const hasAnyClean = !!sanitizedDocs || !!sanitizedYoutube;
  const isPrefetched = !!cached && cached.prefetched === true;
  const hasCached = isPrefetched || (!!cached && hasAnyClean);
  const [state, setState] = useState<FetchState<TopicResources>>(
    hasCached
      ? {
          status: "success",
          data: {
            youtube: sanitizedYoutube,
            docs: sanitizedDocs,
            fallbackLinks: cached?.fallbackLinks,
            source: "cache",
          },
        }
      : deferUntilRequested
        ? { status: "success", data: { youtube: null, docs: null } }
        : { status: "idle" },
  );
  const reqIdRef = useRef(0);

  const run = (force = false) => {
    if (!topic || !courseContext) return;
    const key = `${topic.toLowerCase()}::${courseContext.toLowerCase()}`;
    const myId = ++reqIdRef.current;
    setState({ status: "loading" });

    const exec = async () => {
      await acquire();
      try {
        const res = await callFn({
          data: {
            topic,
            courseContext,
            force,
            roadmapId: roadmapId ?? undefined,
            topicId: topicId ?? undefined,
          },
        });
        return res as TopicResources;
      } finally {
        release();
      }
    };

    let promise = topicCache.get(key);
    if (force || !promise) {
      promise = exec();
      topicCache.set(key, promise);
    }

    promise
      .then((data) => {
        if (reqIdRef.current !== myId) return;
        setState({ status: "success", data });
      })
      .catch((err) => {
        topicCache.delete(key);
        if (reqIdRef.current !== myId) return;
        setState({
          status: "error",
          error: err instanceof Error ? err.message : "Failed to fetch resources",
        });
      });
  };

  useEffect(() => {
    if (isPrefetched) return; // authoritative, no fetch
    if (hasCached) {
      setState({
        status: "success",
        data: {
          youtube: sanitizedYoutube,
          docs: sanitizedDocs,
          fallbackLinks: cached?.fallbackLinks,
          source: "cache",
        },
      });
      return;
    }
    if (deferUntilRequested) {
      setState({ status: "success", data: { youtube: null, docs: null } });
      return;
    }
    run(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic, courseContext, hasCached, isPrefetched, deferUntilRequested]);

  return {
    state,
    retry: () => run(true),
    prefetched: isPrefetched,
  };
}

export function useTextbookResource(
  courseName: string | undefined,
  cached?: TextbookResources | DocsResource | null,
  deferUntilRequested = false,
) {
  const callFn = useServerFn(fetchTextbookResource);
  // Support both shapes:
  //   - Legacy: cached is a DocsResource directly.
  //   - New:    cached is { docs, fallbackLinks?, prefetched? }.
  const asWrapped =
    cached && typeof cached === "object" && "docs" in cached
      ? (cached as TextbookResources)
      : cached
        ? ({ docs: cached as DocsResource } as TextbookResources)
        : null;

  const sanitizedTbDocs = sanitizeDocs(asWrapped?.docs ?? null);
  const isPrefetched = !!asWrapped && asWrapped.prefetched === true;
  const hasCached = isPrefetched || !!sanitizedTbDocs;
  const [state, setState] = useState<FetchState<TextbookResources>>(
    hasCached
      ? {
          status: "success",
          data: {
            docs: sanitizedTbDocs,
            fallbackLinks: asWrapped?.fallbackLinks,
            source: "cache",
          },
        }
      : deferUntilRequested
        ? { status: "success", data: { docs: null } }
        : { status: "idle" },
  );

  const reqIdRef = useRef(0);

  const run = (force = false) => {
    if (isPrefetched) return;
    if (!courseName) return;
    const key = courseName.toLowerCase();
    const myId = ++reqIdRef.current;
    setState({ status: "loading" });

    const exec = async () => {
      await acquire();
      try {
        const res = await callFn({ data: { courseName, force } });
        return res as TextbookResources;
      } finally {
        release();
      }
    };

    let promise = textbookCache.get(key);
    if (force || !promise) {
      promise = exec();
      textbookCache.set(key, promise);
    }

    promise
      .then((data) => {
        if (reqIdRef.current !== myId) return;
        setState({ status: "success", data });
      })
      .catch((err) => {
        textbookCache.delete(key);
        if (reqIdRef.current !== myId) return;
        setState({
          status: "error",
          error: err instanceof Error ? err.message : "Failed to fetch resource",
        });
      });
  };

  useEffect(() => {
    if (isPrefetched) return;
    if (hasCached) {
      setState({
        status: "success",
        data: {
          docs: sanitizedTbDocs,
          fallbackLinks: asWrapped?.fallbackLinks,
          source: "cache",
        },
      });
      return;
    }
    if (deferUntilRequested) {
      setState({ status: "success", data: { docs: null } });
      return;
    }
    run(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseName, hasCached, isPrefetched, deferUntilRequested]);

  return { state,   retry: () => run(true), prefetched: isPrefetched };
}
