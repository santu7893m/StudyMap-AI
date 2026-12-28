import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouteContext, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  checkpoint,
  clearCheckpoint,
  listCheckpoints,
} from "@/lib/checkpoints";
import { fillResources, topics } from "@/lib/resource-ready";
import { sourceHeaders } from "@/lib/discovery";
import { aiHeaders, currentProvider } from "@/lib/personal-ai";
import {
  prefetchRoadmapResourcesStaged,
  saveRoadmapStaged,
} from "@/lib/roadmaps.functions";
import { ApiKey } from "./ApiKey";
export function Resume() {
  const user = useRouteContext({ from: "/_authenticated" }).user.id;
  const drafts = useQuery({
    queryKey: ["drafts", user],
    queryFn: () => listCheckpoints(user),
    retry: false,
  });
  const search = useServerFn(prefetchRoadmapResourcesStaged);
  const save = useServerFn(saveRoadmapStaged);
  const navigate = useNavigate(),
    qc = useQueryClient();
  const [status, set] = useState(""),
    [busy, working] = useState(false);
  const lock = useRef(false);
  async function resume(
    row: Awaited<ReturnType<typeof listCheckpoints>>[number],
  ) {
    if (lock.current) return;
    if (!currentProvider())
      return set("Connect your AI provider to finish saving.");
    lock.current = true;
    working(true);
    try {
      const { id } = row,
        payload = structuredClone(row.payload);
      const { result: r, input, trackDate } = payload;
      await fillResources(
        r.plan,
        async (batch) => {
          const response = await search({
            headers: sourceHeaders(),
            data: {
              title: r.title,
              mode: r.mode,
              courseContext: r.courseContext,
              language: String(input.resourceLanguage || "English"),
              plan: {
                phases: [
                  {
                    days: [
                      {
                        topics: batch.map((t) => ({
                          ...t,
                          title: t.title || t.topic,
                        })),
                      },
                    ],
                  },
                ],
              },
            },
          });
          return topics(response.plan);
        },
        (n, total) => set(n + " of " + total + " topic matches"),
        r.courseContext,
        () => checkpoint(id, payload),
      );
      const saved = await save({
        headers: aiHeaders(),
        data: {
          requestId: id,
          trackDate,
          plan: r.plan,
          input,
          title: r.title,
          mode: r.mode,
        },
      });
      if (!saved.id) throw Error("Could not save this plan.");
      await clearCheckpoint(id);
      await qc.invalidateQueries();
      await navigate({ to: "/roadmap/$id", params: { id: saved.id } });
    } catch (e) {
      set(e instanceof Error ? e.message : "Unable to resume.");
    } finally {
      working(false);
      lock.current = false;
    }
  }
  if (!drafts.data?.length) return null;
  return (
    <section className="mb-5 rounded-2xl border border-teal-300/30 p-5 space-y-3">
      <h2 className="font-bold">Continue an unfinished roadmap</h2>
      <p>
        Reuse your outline and saved matches. Searching for remaining links can
        use search quota.
      </p>
      <ApiKey />
      {drafts.data.map((row) => (
        <button
          key={row.id}
          className="block text-teal-200"
          disabled={busy}
          onClick={() => resume(row)}
        >
          Resume {row.topic} · {new Date(row.updated_at).toLocaleString()}
        </button>
      ))}
      <p role="status">{status}</p>
    </section>
  );
}
