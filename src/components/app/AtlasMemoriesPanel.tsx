import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listAtlasMemories,
  deleteAtlasMemory,
  clearAllAtlasMemories,
} from "@/lib/atlas-memory.functions";
import { Brain, Trash2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const KIND_LABEL: Record<string, string> = {
  goal: "Goal",
  preference: "Preference",
  style: "Style",
  struggle: "Struggle",
  strength: "Strength",
  schedule: "Schedule",
  fact: "Fact",
};

const KIND_COLOR: Record<string, string> = {
  goal: "bg-primary/15 text-primary border-primary/30",
  preference: "bg-accent/15 text-accent-foreground border-accent/30",
  style: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  struggle: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  strength: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  schedule: "bg-violet-500/15 text-violet-400 border-violet-500/30",
  fact: "bg-muted text-muted-foreground border-border",
};

export function AtlasMemoriesPanel() {
  const fetchMemories = useServerFn(listAtlasMemories);
  const deleteOne = useServerFn(deleteAtlasMemory);
  const clearAll = useServerFn(clearAllAtlasMemories);
  const qc = useQueryClient();

  const { data, error, isError, isFetching, isLoading, refetch } = useQuery({
    queryKey: ["atlas-memories"],
    queryFn: () => fetchMemories(),
    retry: false,
  });

  const del = useMutation({
    mutationFn: (id: string) => deleteOne({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["atlas-memories"] }),
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed to delete"),
  });

  const clear = useMutation({
    mutationFn: () => clearAll(),
    onSuccess: () => {
      toast.success("Atlas memory cleared");
      qc.invalidateQueries({ queryKey: ["atlas-memories"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed to clear"),
  });

  const memories = data?.memories ?? [];

  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
            <Brain className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold">What Atlas remembers about you</h3>
            <p className="text-xs text-muted-foreground">
              Atlas learns from your chats to personalize future tutoring.
            </p>
          </div>
        </div>
        {memories.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground hover:text-destructive"
            disabled={clear.isPending}
            onClick={() => {
              if (window.confirm("Clear everything Atlas has learned about you?")) clear.mutate();
            }}
          >
            {clear.isPending ? "Clearing…" : "Clear all"}
          </Button>
        )}
      </div>

      <div className="mt-4">
        {isError && (
          <div role="alert" className="mb-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
            <p>{error instanceof Error ? error.message : "Could not load Atlas memories."}</p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-2"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              {isFetching ? "Retrying…" : "Retry"}
            </Button>
          </div>
        )}
        {isLoading ? (
          <div role="status" className="text-sm text-muted-foreground">Loading…</div>
        ) : isError && !data ? null : memories.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center">
            <Sparkles className="mx-auto h-5 w-5 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">
              Nothing yet. Chat with Atlas and it will start learning your goals, style, and struggles.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {memories.map((m) => (
              <li
                key={m.id}
                className="group flex items-start gap-3 rounded-xl border bg-background/40 p-3"
              >
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    KIND_COLOR[m.kind] ?? KIND_COLOR.fact
                  }`}
                >
                  {KIND_LABEL[m.kind] ?? m.kind}
                </span>
                <p className="flex-1 text-sm leading-relaxed">{m.content}</p>
                <button
                  aria-label={`Forget memory: ${m.content}`}
                  title="Forget this memory"
                  disabled={del.isPending && del.variables === m.id}
                  className="opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary text-muted-foreground hover:text-destructive disabled:opacity-50"
                  onClick={() => del.mutate(m.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
