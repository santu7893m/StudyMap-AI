import { formats, score } from "@/lib/release-tools";
import { useEffect, useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchItems, saveItems } from "@/lib/studio-store";
import {
  grade,
  rankEntries,
  evidence,
  markdown,
  prerequisite,
  type Entry,
} from "@/lib/studio";
type Plan = { id: string; title: string };
const box =
  "rounded-2xl border border-slate-700 bg-slate-900/80 p-5 space-y-4 min-w-0";
const field =
  "block mt-1 w-full rounded-xl border border-slate-600 bg-slate-950 p-3 text-white";
const action =
  "rounded-xl bg-teal-300 text-slate-950 font-semibold px-4 py-2 disabled:opacity-50";
const rubrics = {
  Creative: [
    "Audience and intent",
    "Narrative or composition",
    "Revision after feedback",
    "Portfolio presentation",
  ],
  Technical: [
    "Working prototype",
    "Automated checks",
    "Trade-offs documented",
    "Reproducible demo",
  ],
};
export function Studio({ plans }: { plans: Plan[] }) {
  const user = useRouteContext({ from: "/_authenticated" }).user.id;
  const qc = useQueryClient();
  const key = ["study-library", user];
  const {
    data: rows = [],
    isLoading,
    error,
    refetch,
  } = useQuery({ queryKey: key, queryFn: () => fetchItems(user) });
  const [course, select] = useState("");
  const [q, search] = useState("");
  const [kind, setKind] = useState("note");
  const [track, choose] = useState<keyof typeof rubrics>("Creative");
  const [busy, setBusy] = useState(false);
  const [exam, start] = useState<Entry[]>([]);
  const [answers, answer] = useState<Record<string, string>>({});
  const [deadline, end] = useState(0);
  const [now, tick] = useState(Date.now);
  const [result, show] = useState<Entry[]>([]);
  const lock = useRef(false);
  const [attempt, setAttempt] = useState("");
  const messages = useQuery({
    queryKey: ["studio-messages", user],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("id,content,role,created_at,roadmap_id")
        .eq("user_id", user)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data.map(
        (m) =>
          ({
            id: m.id,
            kind: "chat",
            topic: "Atlas · " + m.role,
            updated_at: m.created_at,
            roadmap_id: m.roadmap_id,
            payload: { body: m.content },
          }) as Entry,
      );
    },
  });
  const saved = useQuery({
    queryKey: ["studio-saved", user],
    queryFn: async () => {
      const [docs, links] = await Promise.all([
        supabase
          .from("roadmap_documents")
          .select("id,roadmap_id,title,document_content,updated_at")
          .eq("user_id", user)
          .order("updated_at", { ascending: false })
          .limit(100),
        supabase
          .from("roadmap_resources")
          .select("id,roadmap_id,title,url,created_at")
          .eq("user_id", user)
          .order("created_at", { ascending: false })
          .limit(500),
      ]);
      if (docs.error || links.error) throw Error("Saved resources unavailable");
      return [
        ...docs.data.map((d) => ({
          id: d.id,
          roadmap_id: d.roadmap_id,
          topic: d.title,
          kind: "document",
          payload: { body: d.document_content },
          updated_at: d.updated_at,
        })),
        ...links.data.map((d) => ({
          id: d.id,
          roadmap_id: d.roadmap_id,
          topic: d.title,
          kind: "resource",
          payload: { body: d.url },
          updated_at: d.created_at,
        })),
      ] as Entry[];
    },
  });
  const scoped = rows.filter((r) => !course || r.roadmap_id === course);
  const [format, selectFormat] = useState<keyof typeof formats>("Standard");
  const [retry, repeat] = useState(false);
  const missed = new Set(
    scoped
      .filter((r) => r.kind === "exam" && r.payload.correct === false)
      .map((r) => JSON.stringify([r.roadmap_id, r.topic, r.payload.body])),
  );
  const cards = scoped
    .filter(
      (r) =>
        !retry ||
        missed.has(JSON.stringify([r.roadmap_id, r.topic, r.payload.body])),
    )
    .filter((r) => r.kind === "card" && !!r.payload.answer);
  const [filter, setFilter] = useState("");
  const library = rankEntries(
    [
      ...scoped,
      ...(saved.data ?? []).filter((m) => !course || m.roadmap_id === course),
      ...(messages.data ?? []).filter(
        (m) => !course || m.roadmap_id === course,
      ),
    ].filter((r) => !filter || r.kind === filter),
    q,
  );
  const planName = (id: string | null) =>
    plans.find((p) => p.id === id)?.title ?? "Personal";
  async function store(entries: Entry[]) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      await saveItems(entries);
      await qc.invalidateQueries({ queryKey: key });
      return true;
    } catch {
      toast.error(
        "Save failed. Your entries are still here. Retry when connected.",
      );
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function finish() {
    const entries = exam.map((r, i) => ({
      ...r,
      id: attempt.split(",")[i],
      kind: "exam",
      updated_at: new Date().toISOString(),
      payload: {
        body: r.payload.body,
        answer: r.payload.answer,
        source:
          "Your answer · " +
          (answers[r.id]?.trim() || "Unanswered") +
          " · " +
          format +
          " · " +
          score(
            format,
            grade(r.payload.answer!, answers[r.id] ?? ""),
            !answers[r.id]?.trim(),
          ).toFixed(2) +
          " pts",
        points: score(
          format,
          grade(r.payload.answer!, answers[r.id] ?? ""),
          !answers[r.id]?.trim(),
        ),
        correct: grade(r.payload.answer!, answers[r.id] ?? ""),
      },
    }));
    if (await store(entries)) {
      start([]);
      show(entries);
    }
  }
  useEffect(() => {
    if (!exam.length) return;
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, [exam]);
  useEffect(() => {
    if (exam.length && now >= deadline) void finish();
  }, [deadline, now >= deadline, exam]);
  if (isLoading) return <p role="status">Loading your library…</p>;
  if (error)
    return (
      <div role="alert">
        {error.message} <button onClick={() => refetch()}>Retry</button>
      </div>
    );
  if (exam.length)
    return (
      <section className={box}>
        <h2 className="text-xl font-bold">
          Practice exam · {Math.max(0, Math.ceil((deadline - now) / 1000))}{" "}
          seconds left
        </h2>
        <p>
          Short answers ignore case. Numbers must match exactly. Unanswered
          items count as incorrect.
        </p>
        {exam.map((r, i) => (
          <label className="block" key={r.id}>
            {i + 1}. {r.payload.body}
            <input
              className={field}
              disabled={busy || now >= deadline}
              value={answers[r.id] ?? ""}
              onChange={(e) => answer({ ...answers, [r.id]: e.target.value })}
            />
          </label>
        ))}
        <button className={action} disabled={busy} onClick={finish}>
          Submit answers
        </button>
      </section>
    );
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(290px,1fr)_2fr]">
      <aside className="space-y-5">
        <div className={box}>
          <h2 className="text-xl font-semibold">Study library</h2>
          <label className="block">
            Course
            <select
              className={field}
              value={course}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">All courses · save to Personal</option>
              {plans.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          <form
            className="space-y-3"
            key={kind + course}
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget,
                f = new FormData(form),
                get = (k: string) => String(f.get(k) ?? "").trim();
              if (
                !get("topic") ||
                !get("body") ||
                (kind === "card" && !get("answer"))
              )
                return toast.error(
                  "Enter a topic and complete the required fields.",
                );
              const id = crypto.randomUUID();
              if (!prerequisite(rows, id, get("depends")))
                return toast.error("Select an existing prerequisite.");
              if (
                await store([
                  {
                    id,
                    topic: get("topic"),
                    kind,
                    roadmap_id: course || null,
                    updated_at: new Date().toISOString(),
                    payload: {
                      body: get("body"),
                      answer: get("answer"),
                      source: get("source"),
                      tag: get("tag"),
                      depends: get("depends"),
                      ...(kind === "project"
                        ? { tag: track, criteria: [] }
                        : {}),
                    },
                  },
                ])
              ) {
                form.reset();
                search("");
                setFilter("");
                toast.success("Saved to your library");
              }
            }}
          >
            <label className="block">
              Create
              <select
                className={field}
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="note">Note</option>
                <option value="annotation">Annotation</option>
                <option value="card">Flashcard</option>
                <option value="project">Portfolio project</option>
              </select>
            </label>
            <label className="block">
              Topic
              <input className={field} name="topic" maxLength={300} required />
            </label>
            {kind === "project" ? (
              <label className="block">
                Track
                <select
                  className={field}
                  value={track}
                  onChange={(e) => choose(e.target.value as typeof track)}
                >
                  <option>Creative</option>
                  <option>Technical</option>
                </select>
              </label>
            ) : (
              <label className="block">
                Tag
                <input name="tag" className={field} />
              </label>
            )}
            {["annotation", "project"].includes(kind) && (
              <label className="block">
                {kind === "annotation"
                  ? "Source and passage"
                  : "Portfolio link or evidence"}
                <input className={field} name="source" required />
              </label>
            )}
            <label className="block">
              {kind === "card"
                ? "Question"
                : kind === "project"
                  ? "Target role, brief and outcome"
                  : "Your notes"}
              <textarea
                className={field}
                name="body"
                required
                maxLength={20000}
              />
            </label>
            {kind === "card" && (
              <label className="block">
                Expected answer
                <input
                  className={field}
                  name="answer"
                  required
                  maxLength={500}
                />
              </label>
            )}
            <label className="block">
              Prerequisite
              <select className={field} name="depends">
                <option value="">None</option>
                {scoped
                  .filter((r) => r.kind !== "exam")
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.topic} · {r.kind}
                    </option>
                  ))}
              </select>
            </label>
            <button className={action} disabled={busy}>
              Save to library
            </button>
          </form>
        </div>
        <section className={box}>
          <h2 className="font-bold">Timed practice</h2>
          <label>
            Practice preset
            <select
              className={field}
              value={format}
              onChange={(e) => {
                selectFormat(e.target.value as keyof typeof formats);
                show([]);
              }}
            >
              {Object.keys(formats).map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <p className="text-sm">
            Your flashcards · simulated scoring · +{formats[format][1]} correct
            / −{Number(formats[format][2].toFixed(3))} wrong / 0 skipped
          </p>
          <label className="block">
            <input
              type="checkbox"
              checked={retry}
              onChange={(e) => repeat(e.target.checked)}
            />{" "}
            Retry previously missed cards only
          </label>
          <p>
            {cards.length} cards · {formats[format][0]} seconds per question ·
            up to 20
          </p>
          <button
            disabled={busy || !cards.length}
            className={action}
            onClick={() => {
              const pool = cards.slice();
              for (let i = pool.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [pool[i], pool[j]] = [pool[j], pool[i]];
              }
              const selected = pool.slice(0, 20);
              start(selected);
              answer({});
              show([]);
              tick(Date.now());
              end(Date.now() + formats[format][0] * 1000 * selected.length);
              setAttempt(selected.map(() => crypto.randomUUID()).join(","));
            }}
          >
            Start practice exam
          </button>
          {result.length > 0 && (
            <p role="status">
              {result.filter((r) => r.payload.correct).length} of{" "}
              {result.length} correct.{" "}
              {result
                .reduce((sum, r) => sum + (r.payload.points ?? 0), 0)
                .toFixed(2)}{" "}
              points. Review answers in Exam history.
            </p>
          )}
          {evidence(scoped).map((s) => (
            <p key={s.key}>
              {s.topic} · {s.correct}/{s.total} correct ·{" "}
              {s.estimate === null
                ? "More attempts needed"
                : s.estimate + "% estimated accuracy"}
            </p>
          ))}
        </section>
      </aside>
      <section className="min-w-0 space-y-4">
        <div className={box}>
          <label className="block">
            Search notes, related terms and recent conversations
            <input
              type="search"
              className={field}
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <select
              aria-label="Filter library"
              className="rounded-xl bg-slate-950 p-2"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All types</option>
              {[
                "note",
                "card",
                "annotation",
                "project",
                "chat",
                "exam",
                "resource",
                "document",
              ].map((k) => (
                <option key={k} value={k}>
                  {k === "exam" ? "Exam history" : k}
                </option>
              ))}
            </select>
            <button
              disabled={!library.length}
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob([markdown(library)], { type: "text/markdown" }),
                );
                a.download = "StudyMap-library.md";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 2000);
              }}
            >
              Export {library.length} as Markdown
            </button>
          </div>
          {saved.error && <p role="status">Saved resources unavailable.</p>}
          {messages.error && (
            <p role="status">Conversation history unavailable.</p>
          )}
        </div>
        {!library.length && (
          <p>
            Nothing here yet. Save a note or flashcard, or change your search.
          </p>
        )}
        {library.map((r) => {
          const p = r.payload;
          return (
            <article key={r.id} className={box + " break-words"}>
              <p className="text-sm text-teal-200">
                {planName(r.roadmap_id)} · {r.kind} · {p.tag}{" "}
                {new Date(r.updated_at).toLocaleDateString()}
              </p>
              <h3 className="text-lg font-semibold">{r.topic}</h3>
              {p.depends && (
                <p>
                  First study ·{" "}
                  {rows.find((x) => x.id === p.depends)?.topic ?? "Unavailable"}
                </p>
              )}
              {p.source && (
                <blockquote className="border-l-2 border-teal-400 pl-3">
                  {p.source}
                </blockquote>
              )}
              {r.kind === "document" ? (
                <details>
                  <summary>Read document text</summary>
                  <p className="whitespace-pre-wrap">{p.body}</p>
                </details>
              ) : r.kind === "resource" && p.body.startsWith("https://") ? (
                <a
                  className="underline"
                  href={p.body}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Open source
                </a>
              ) : (
                <p className="whitespace-pre-wrap">{p.body}</p>
              )}
              {r.kind === "card" && (
                <details>
                  <summary className="cursor-pointer text-teal-200">
                    Reveal answer
                  </summary>
                  <p>{p.answer}</p>
                </details>
              )}
              {r.kind === "exam" && (
                <p>
                  {p.correct ? "Correct" : "Review"} · Expected {p.answer}
                </p>
              )}
              {r.kind === "project" && (
                <fieldset>
                  <legend>Self-assessment · {p.criteria?.length ?? 0}/4</legend>
                  {(p.tag === "Technical"
                    ? rubrics.Technical
                    : rubrics.Creative
                  ).map((c) => (
                    <label className="block py-2" key={c}>
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={p.criteria?.includes(c) ?? false}
                        onChange={(e) =>
                          store([
                            {
                              ...r,
                              payload: {
                                ...p,
                                criteria: e.target.checked
                                  ? [...(p.criteria ?? []), c]
                                  : p.criteria?.filter((x) => x !== c),
                              },
                            },
                          ])
                        }
                      />{" "}
                      {c}
                    </label>
                  ))}
                </fieldset>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
