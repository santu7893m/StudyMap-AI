import { useState } from "react";
import { Check, RotateCcw } from "lucide-react";

const plans = [
  {
    label: "Exam prep",
    title: "Physics revision",
    tasks: [
      ["Review Newton’s laws", "15 min"],
      ["Draw free-body diagrams", "10 min"],
      ["Solve three friction problems", "20 min"],
      ["Take a five-question quiz", "10 min"],
    ],
  },
  {
    label: "Learn a skill",
    title: "Python basics",
    tasks: [
      ["Explore variables and types", "10 min"],
      ["Write a temperature converter", "20 min"],
      ["Test three inputs", "10 min"],
      ["Review your mistakes", "5 min"],
    ],
  },
];
export function SamplePlan() {
  const [mode, setMode] = useState(0);
  const [done, setDone] = useState([true, true, false, false]);
  const plan = plans[mode];
  const count = done.filter(Boolean).length;
  return (
    <section
      id="sample"
      aria-label="Interactive sample plan"
      className="min-w-0 scroll-mt-24 rounded-3xl border border-slate-700 bg-[#101c2b] p-4 shadow-2xl sm:p-7"
    >
      <div className="flex items-center justify-between text-sm text-slate-300">
        <span>Sample plan · Day 1</span>
        <button
          className="flex items-center gap-2 py-3 hover:text-white"
          onClick={() => setDone(done.map(() => false))}
        >
          <RotateCcw size={15} /> Reset
        </button>
      </div>
      <div className="my-3 flex rounded-xl bg-[#07111e] p-1">
        {plans.map(({ label }, i) => (
          <button
            key={label}
            aria-pressed={mode === i}
            className="flex-1 rounded-lg py-3 text-sm font-semibold text-slate-300 aria-pressed:bg-slate-700 aria-pressed:text-white"
            onClick={() => {
              if (mode !== i) {
                setMode(i);
                setDone(done.map(() => false));
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold">{plan.title}</h2>
        <span aria-live="polite" className="text-sm text-teal-300">
          {count} of {done.length} done
        </span>
      </div>
      <div className="mt-3 mb-5 h-1.5 rounded-full bg-slate-700">
        <div
          className="h-full rounded-full bg-teal-300 motion-safe:transition-all"
          style={{ width: (count / done.length) * 100 + "%" }}
        />
      </div>
      {plan.tasks.map(([task, time], i) => (
        <label
          key={task}
          className="flex cursor-pointer items-center gap-3 border-b border-slate-700/60 py-4 text-sm hover:text-teal-200"
        >
          <input
            type="checkbox"
            className="peer sr-only"
            checked={done[i]}
            onChange={() => setDone(done.map((v, j) => (i === j ? !v : v)))}
          />
          <span className="grid size-5 shrink-0 place-items-center rounded-md border border-slate-500 peer-checked:border-teal-300 peer-checked:bg-teal-300 peer-focus-visible:ring-2 peer-focus-visible:ring-white">
            {done[i] && <Check size={16} color="#07111e" />}
          </span>
          <span className="flex-1 peer-checked:text-slate-400 peer-checked:line-through">
            {task}
          </span>
          <span className="text-xs text-slate-300">{time}</span>
        </label>
      ))}
      <p className="mt-4 text-sm text-teal-200">
        {count === done.length
          ? "Day 1 complete! Try another plan."
          : "Tick a task to update your progress."}
      </p>
    </section>
  );
}
