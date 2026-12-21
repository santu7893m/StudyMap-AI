import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BookOpen, GraduationCap } from "lucide-react";
import { Logo } from "@/components/app/Logo";
import { PdfDropzone } from "@/components/app/PdfDropzone";
import { saveDraft, daysUntil, type Draft } from "@/lib/plan-draft";

export const Route = createFileRoute("/plan")({
  component: Planner,
  head: () => ({ meta: [{ title: "Plan your study time | StudyMap AI" }] }),
});
const primary =
  "rounded-xl bg-teal-300 px-5 py-3 font-bold text-slate-950 hover:bg-teal-200";
const field =
  "mt-2 block w-full rounded-xl border border-slate-600 bg-slate-950 p-3 font-normal text-white focus:border-teal-300";
function Planner() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<Draft>({
    kind: "exam",
    topic: "",
    detail: "",
    duration: 4,
    hours: 2,
    date: "",
  });
  const [error, setError] = useState("");
  const exam = draft.kind === "exam";
  const days = exam ? daysUntil(draft.date) : draft.duration * 7;
  function update(changes: Partial<Draft>) {
    setDraft((old) => ({ ...old, ...changes }));
    setError("");
  }
  function go(n: number) {
    setStep(n);
    setError("");
    window.scrollTo(0, 0);
  }
  function proceed(signup: boolean) {
    try {
      saveDraft({ ...draft, duration: exam ? days : draft.duration });
    } catch {
      setError("Allow browser storage to carry your plan into sign-in.");
      return;
    }
    navigate({ to: "/auth", search: signup ? { mode: "signup" } : {} });
  }
  return (
    <div className="min-h-screen bg-[#080f1b] px-4 py-6 text-slate-50 [color-scheme:dark]">
      <header className="mx-auto flex max-w-5xl items-center justify-between">
        <Logo size="sm" />
        <Link to="/" className="text-sm text-slate-300">
          Back home
        </Link>
      </header>
      <main className="mx-auto mt-10 max-w-2xl rounded-3xl border border-slate-700 bg-[#101c2b] p-5 sm:p-9">
        <div className="mb-6 flex items-center gap-3 text-sm font-bold text-teal-300">
          Step {step} of 3
          <div className="h-1.5 flex-1 rounded-full bg-slate-700">
            <div
              className="h-full rounded-full bg-teal-300"
              style={{ width: (step / 3) * 100 + "%" }}
            />
          </div>
        </div>
        <h1 aria-live="polite" className="mb-6 font-display text-3xl font-bold">
          {step === 1
            ? "What are you working towards?"
            : step === 2
              ? exam
                ? "Plan your exam prep"
                : "Set your learning goal"
              : "Your study preview"}
        </h1>
        {step === 1 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {(["exam", "skill"] as const).map((kind) => {
              const Icon = kind === "exam" ? GraduationCap : BookOpen;
              return (
                <button
                  key={kind}
                  onClick={() => {
                    if (kind !== draft.kind)
                      update({
                        kind,
                        topic: "",
                        detail: "",
                        date: "",
                        duration: 4,
                      });
                    go(2);
                  }}
                  className="rounded-2xl border border-slate-600 p-6 text-left hover:border-teal-300 hover:bg-teal-300/5"
                >
                  <Icon size={30} className="mb-5 text-teal-300" />
                  <strong className="text-lg">
                    {kind === "exam" ? "Prepare for an exam" : "Learn a skill"}
                  </strong>
                  <span className="mt-2 block text-slate-300">
                    {kind === "exam"
                      ? "Work backwards from your exam date using your syllabus."
                      : "Build towards a project at your own pace."}
                  </span>
                </button>
              );
            })}
          </div>
        ) : step === 2 ? (
          <form
            className="grid gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.topic.trim() || !draft.detail.trim())
                return setError("Enter both your topic and study details.");
              if (exam && !(days >= 1 && days <= 365))
                return setError(
                  "Choose an exam date between tomorrow and 365 days from today.",
                );
              update({
                topic: draft.topic.trim(),
                detail: draft.detail.trim(),
              });
              go(3);
            }}
          >
            <label>
              {exam ? "Subject or exam" : "Skill"}
              <input
                className={field}
                required
                maxLength={100}
                placeholder={exam ? "JEE Physics" : "Python"}
                value={draft.topic}
                onChange={(e) => update({ topic: e.target.value })}
              />
            </label>
            {exam && (
              <div>
                <p className="mb-2 text-sm text-slate-300">
                  Optional PDF import · First 30 pages, processed in this
                  browser
                </p>
                <PdfDropzone onText={(text) => update({ detail: text })} />
              </div>
            )}
            <label>
              {exam
                ? "Syllabus or topics"
                : "What would you like to build or achieve?"}
              <textarea
                className={field}
                required
                rows={3}
                placeholder={
                  exam
                    ? "Motion, forces, energy"
                    : "Build a personal expense tracker"
                }
                value={draft.detail}
                onChange={(e) => update({ detail: e.target.value })}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              {exam ? (
                <label>
                  Exam date
                  <input
                    type="date"
                    className={field}
                    required
                    value={draft.date}
                    onChange={(e) => update({ date: e.target.value })}
                  />
                </label>
              ) : (
                <label>
                  Weeks to study
                  <input
                    className={field}
                    type="number"
                    min={1}
                    max={104}
                    required
                    value={draft.duration || ""}
                    onChange={(e) =>
                      update({ duration: Number(e.target.value) })
                    }
                  />
                </label>
              )}
              <label>
                Hours per day
                <select
                  className={field}
                  value={draft.hours}
                  onChange={(e) => update({ hours: Number(e.target.value) })}
                >
                  {Array.from({ length: 8 }, (_, i) => (
                    <option key={i}>{i + 1}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap justify-between gap-3">
              <button type="button" onClick={() => go(1)}>
                Change goal
              </button>
              <button className={primary}>Preview my plan</button>
            </div>
          </form>
        ) : (
          <div className="space-y-5 [overflow-wrap:anywhere]">
            <h2 className="text-2xl font-semibold text-teal-200">
              {draft.topic}
            </h2>
            <p>
              {exam ? "Exam on " + draft.date : draft.duration + " weeks"} ·{" "}
              {days * draft.hours} hours total · {draft.hours * 60} min per day
            </p>
            <p className="text-sm text-slate-300">
              This starter schedule uses your inputs. After sign-in, review your
              details and generate a roadmap. If AI is unavailable, you’ll get a starter plan with tasks and reading guides.
            </p>
            {Array.from({ length: Math.min(3, days) }, (_, i) => {
              const topics = draft.detail
                .split(/[,;\n]+/)
                .map((t) => t.trim())
                .filter(Boolean);
              const topic = (topics[i % topics.length] || draft.topic).slice(
                0,
                100,
              );
              const task = exam
                ? (i === days - 1
                    ? "Test yourself on "
                    : i >= topics.length
                      ? "Practise questions on "
                      : "Study ") + topic
                : [
                    `Learn the basics of ${draft.topic} with a short exercise`,
                    `Outline the steps for your goal — ${draft.detail}`,
                    `Apply ${draft.topic} to the first step and check the result`,
                  ][i];
              return (
                <div
                  key={i}
                  className="rounded-xl border border-slate-700 bg-slate-950/50 p-4"
                >
                  <strong className="text-teal-300">Day {i + 1}</strong>
                  <p className="my-2">{task}</p>
                  <p className="text-sm text-slate-300">
                    {draft.hours * 40} min focused work · {draft.hours * 15} min
                    practice · {draft.hours * 5} min recall
                  </p>
                </div>
              );
            })}
            {days > 3 && (
              <p className="text-sm text-slate-300">
                {days - 3} more days in your study window
              </p>
            )}
            <button onClick={() => go(2)} className="underline">
              Edit details
            </button>
            <p className="text-sm text-slate-300">
              Continue in this tab to keep your draft. Your PDF file stays on
              this device.
            </p>
            <div className="flex flex-wrap gap-5">
              <button className={primary} onClick={() => proceed(true)}>
                Sign up to continue
              </button>
              <button onClick={() => proceed(false)}>Sign in</button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-4 text-rose-300">
            {error}
          </p>
        )}
      </main>
    </div>
  );
}
