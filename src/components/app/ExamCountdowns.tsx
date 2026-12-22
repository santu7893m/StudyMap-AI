import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion, AnimatePresence } from "framer-motion";
import { CalendarClock, Plus, Trash2, Target, X } from "lucide-react";
import { upsertExamTarget, deleteExamTarget } from "@/lib/study.functions";
import { invalidateStudyData } from "@/lib/study-queries";
import { toast } from "sonner";

type Exam = {
  id: string;
  name: string;
  exam_date: string;
  target_score: number | null;
  roadmap_id: string | null;
};

type Roadmap = { id: string; title: string; progress: unknown };

function daysUntil(date: string): number {
  const d = new Date(date+"T00:00:00");
  d.setHours(0, 0, 0, 0);
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}

function readiness(exam: Exam, roadmaps: Roadmap[]): number {
  if (!exam.roadmap_id) return 0;
  const r = roadmaps.find((x) => x.id === exam.roadmap_id);
  if (!r) return 0;
  const p = (r.progress && typeof r.progress === "object" ? r.progress : {}) as Record<
    string,
    boolean
  >;
  const keys = Object.keys(p);
  if (!keys.length) return 0;
  const done = Object.values(p).filter(Boolean).length;
  return Math.round((done / keys.length) * 100);
}

export function ExamCountdowns({ exams, roadmaps }: { exams: Exam[]; roadmaps: Roadmap[] }) {
  const qc = useQueryClient();
  const upsertFn = useServerFn(upsertExamTarget);
  const delFn = useServerFn(deleteExamTarget);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [roadmapId, setRoadmapId] = useState<string>("");

  const refresh = () => invalidateStudyData(qc);
  const addMut = useMutation({
    mutationFn: (d: { name: string; exam_date: string; roadmap_id?: string | null }) =>
      upsertFn({ data: d }),
    onSuccess: () => {
      setOpen(false);
      setName("");
      setDate("");
      setRoadmapId("");
      refresh();
      toast.success("Exam added");
    },
    onError: (e) => toast.error((e as Error).message),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: refresh,
  });

  return (
    <div
      className="rounded-2xl border p-5"
      style={{
        borderColor: "rgba(255,217,61,0.2)",
        background: "linear-gradient(180deg, rgba(255,217,61,0.04), transparent), #0B0F1C",
      }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="grid h-9 w-9 place-items-center rounded-xl"
            style={{ background: "linear-gradient(135deg,#FFD93D,#FF6B6B)" }}
          >
            <CalendarClock className="h-4 w-4 text-[#06121A]" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold">Upcoming exams</h3>
            <p className="text-[11px] text-muted-foreground">Countdown · readiness</p>
          </div>
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:bg-white/[0.04]"
          style={{ borderColor: "rgba(255,217,61,0.3)", color: "#FFD93D" }}
        >
          {open ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {open ? "Close" : "Add exam"}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.form
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!name || !date) return;
              addMut.mutate({ name, exam_date: date, roadmap_id: roadmapId || null });
            }}
            className="mt-4 grid gap-2 overflow-hidden"
          >
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Exam name (e.g. JEE Main)"
              className="rounded-lg border bg-transparent px-3 py-2 text-sm outline-none"
              style={{ borderColor: "rgba(255,217,61,0.25)" }}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-lg border bg-[#0B0F1C] px-3 py-2 text-sm outline-none"
                style={{ borderColor: "rgba(255,217,61,0.25)" }}
              />
              <select
                value={roadmapId}
                onChange={(e) => setRoadmapId(e.target.value)}
                className="rounded-lg border bg-[#0B0F1C] px-3 py-2 text-sm"
                style={{ borderColor: "rgba(255,217,61,0.25)" }}
              >
                <option value="">Link roadmap (optional)</option>
                {roadmaps.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={addMut.isPending}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-[#06121A] transition hover:opacity-90 disabled:opacity-40"
              style={{ background: "linear-gradient(135deg,#FFD93D,#FF6B6B)" }}
            >
              Save exam
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="mt-4 space-y-2">
        {exams.length === 0 && !open && (
          <div
            className="rounded-xl border border-dashed p-5 text-center"
            style={{ borderColor: "rgba(255,217,61,0.2)" }}
          >
            <Target className="mx-auto h-5 w-5" style={{ color: "#FFD93D" }} />
            <p className="mt-2 text-xs text-muted-foreground">
              Add your first exam to track countdown and readiness.
            </p>
          </div>
        )}
        {exams.map((e) => {
          const days = daysUntil(e.exam_date);
          const ready = readiness(e, roadmaps);
          const urgent = days <= 7;
          return (
            <div
              key={e.id}
              className="group rounded-xl border p-3"
              style={{
                borderColor: urgent ? "rgba(255,107,107,0.35)" : "rgba(255,217,61,0.18)",
                background: urgent ? "rgba(255,107,107,0.05)" : "rgba(255,255,255,0.02)",
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="truncate font-semibold text-sm">{e.name}</h4>
                    {urgent && (
                      <span
                        className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase"
                        style={{ background: "rgba(255,107,107,0.2)", color: "#FF6B6B" }}
                      >
                        Urgent
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    {new Date(e.exam_date+"T12:00:00").toLocaleDateString(undefined, {
                      weekday: "long",
                      month: "short",
                      day: "numeric",
                    })}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className="font-display text-xl font-extrabold leading-none"
                    style={{ color: urgent ? "#FF6B6B" : "#FFD93D" }}
                  >
                    {days < 0 ? "—" : days}
                  </div>
                  <div className="text-[9px] uppercase tracking-wider text-muted-foreground">
                    {days === 1 ? "day" : "days"} left
                  </div>
                </div>
                <button
                  onClick={() => delMut.mutate(e.id)}
                  className="opacity-0 group-hover:opacity-100 rounded p-1 text-muted-foreground hover:text-destructive transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              {e.roadmap_id && (
                <div className="mt-2">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>Readiness</span>
                    <span className="font-bold" style={{ color: "#5EEAD4" }}>
                      {ready}%
                    </span>
                  </div>
                  <div
                    className="mt-1 h-1.5 rounded-full overflow-hidden"
                    style={{ background: "rgba(255,255,255,0.06)" }}
                  >
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${ready}%`,
                        background: "linear-gradient(90deg,#00C9A7,#0099FF)",
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
