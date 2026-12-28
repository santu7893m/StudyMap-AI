import { useEffect, useState } from "react";
import { useRouteContext } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { outline } from "@/lib/release-tools";
import { toast } from "sonner";
function download(data: unknown, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function StudyExport({
  plans,
}: {
  plans: (Parameters<typeof outline>[0] & { id: string })[];
}) {
  const user = useRouteContext({ from: "/_authenticated" }).user.id;
  const [busy, set] = useState(false);
  const [paused, pause] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      pause(localStorage.getItem("studymap:pause-learning") === "yes");
    } catch {}
  }, []);
  async function backup() {
    set(true);
    try {
      const records: Record<string, unknown[]> = {};
      for (const table of [
        "profiles",
        "roadmaps",
        "study_sessions",
        "daily_tasks",
        "exam_targets",
        "review_items",
        "chat_messages",
        "xp_events",
        "user_stats",
        "learning_events",
        "study_items",
        "quiz_attempts",
        "atlas_memories",
        "roadmap_documents",
        "roadmap_resources",
        "generation_jobs",
        "resource_clicks",
      ]) {
        const rows = (records[table] = [] as unknown[]);
        for (;;) {
          const { data, error } = await (supabase as any)
            .from(table)
            .select("*")
            .eq(table === "profiles" ? "id" : "user_id", user)
            .order(table === "user_stats" ? "user_id" : "id")
            .range(rows.length, rows.length + 199);
          if (error) throw Error(table);
          if (!data.length) break;
          rows.push(...data);
        }
      }
      download(
        { exported: new Date().toISOString(), records },
        "studymap-private",
      );
    } catch {
      toast.error(
        "Could not complete your backup. Check your connection and database migrations.",
      );
    } finally {
      set(false);
    }
  }
  return (
    <details className="mb-5 rounded-2xl border border-slate-700 bg-slate-900 p-5">
      <summary className="cursor-pointer font-semibold text-teal-200">
        Offline planner & private backup
      </summary>
      <label className="block mt-4">
        <input
          type="checkbox"
          checked={paused === true}
          disabled={paused === null}
          onChange={(e) => {
            try {
              localStorage.setItem(
                "studymap:pause-learning",
                e.target.checked ? "yes" : "no",
              );
              pause(e.target.checked);
            } catch {
              toast.error("Browser storage unavailable");
            }
          }}
        />{" "}
        Pause lesson activity logging on this browser for all accounts
      </label>
      <p className="text-sm">
        Stops new lesson timing and playback reports. Manual progress and quiz
        results still save. Close open lessons before resuming.
      </p>
      <p className="my-3">
        Save an outline and open it in the{" "}
        <a
          href="/demo.html"
          target="_blank"
          rel="noopener"
          className="underline"
        >
          offline studio
        </a>{" "}
        to move topics, reschedule, print or export CSV. Local changes stay
        separate from your saved plan.
      </p>
      {plans.map((p) => (
        <button
          key={p.id}
          className="block py-2 text-left text-teal-300"
          onClick={() => {
            const copy = outline(p);
            if (copy.topics.length) download(copy, "study-outline");
            else toast.error("This plan has no exportable topics.");
          }}
        >
          ↓ {p.title}
        </button>
      ))}
      <p className="my-3 text-sm">
        The unencrypted JSON backup includes private chats, documents, memories
        and progress. Keep it private. PDF files and browser key storage are
        excluded.
      </p>
      <button
        disabled={busy}
        onClick={backup}
        className="rounded-xl border px-4 py-2"
      >
        {busy ? "Preparing…" : "Download private study data"}
      </button>
    </details>
  );
}
