import {dayKey} from "@/lib/review"
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Check, Clock, Trash2, Sparkles, ListTodo } from "lucide-react";
import { addTask, toggleTask, deleteTask } from "@/lib/study.functions";
import { invalidateStudyData } from "@/lib/study-queries";
import { toast } from "sonner";

type Task = {
  id: string;
  title: string;
  estimated_minutes: number;
  status: "pending" | "done" | "skipped";
  due_date: string;
};

export function TasksPanel({ tasks }: { tasks: Task[] }) {
  const qc = useQueryClient();
  const addFn = useServerFn(addTask);
  const toggleFn = useServerFn(toggleTask);
  const delFn = useServerFn(deleteTask);

  const [title, setTitle] = useState("");
  const [mins, setMins] = useState(30);

  const refresh = () => invalidateStudyData(qc);

  const addMut = useMutation({
    mutationFn: (input: { title: string; estimated_minutes: number }) =>
      addFn({ data: input }),
    onSuccess: () => {
      setTitle("");
      setMins(30);
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });
  const toggleMut = useMutation({
    mutationFn: (input: { id: string; done: boolean }) =>
      toggleFn({ data: input }),
    onSuccess: (_, vars) => {
      refresh();
      if (vars.done) toast.success("+5 XP", { duration: 1500 });
    },
  });
  const delMut = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: refresh,
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addMut.mutate({ title: title.trim(), estimated_minutes: mins });
  };

  const pending = tasks.filter((t) => t.status === "pending");
  const done = tasks.filter((t) => t.status === "done");

  return (
    <div
      className="rounded-2xl border p-5"
      style={{
        borderColor: "rgba(139,92,246,0.18)",
        background:
          "linear-gradient(180deg, rgba(255,255,255,0.02), transparent), #0B0F1C",
      }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="grid h-9 w-9 place-items-center rounded-xl"
            style={{ background: "linear-gradient(135deg,#0099FF,#8B5CF6)" }}
          >
            <ListTodo className="h-4.5 w-4.5 text-white" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold">Study tasks</h3>
            <p className="text-[11px] text-muted-foreground">
              {pending.length} open · {done.length} done
            </p>
          </div>
        </div>
        {done.length > 0 && (
          <span
            className="rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wider"
            style={{ background: "rgba(0,201,167,0.14)", color: "#5EEAD4" }}
          >
            +{done.length * 5} XP
          </span>
        )}
      </div>

      {/* Quick add */}
      <form onSubmit={submit} className="mt-4 flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a focused task for today..."
          aria-label="Task title"
          className="min-w-0 flex-1 rounded-xl border bg-transparent px-3 py-2 text-sm outline-none focus:border-[#8B5CF6]/60"
          style={{
            borderColor: "rgba(139,92,246,0.2)",
            background: "rgba(255,255,255,0.02)",
          }}
        />
        <select
          aria-label="Minutes"
          value={mins}
          onChange={(e) => setMins(Number(e.target.value))}
          className="w-20 rounded-xl border bg-[#0B0F1C] px-2 text-xs"
          style={{ borderColor: "rgba(139,92,246,0.2)" }}
        >
          {[15, 25, 30, 45, 60, 90].map((m) => (
            <option key={m} value={m}>
              {m}m
            </option>
          ))}
        </select>
        <button
          type="submit"
          aria-label="Add task"
          disabled={!title.trim() || addMut.isPending}
          className="inline-flex items-center gap-1 rounded-xl px-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
          style={{ background: "linear-gradient(135deg,#0099FF,#8B5CF6)" }}
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>

      {/* List */}
      <div className="mt-4 space-y-2 max-h-[420px] overflow-y-auto pr-1">
        <AnimatePresence initial={false}>
          {tasks.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-xl border border-dashed p-6 text-center"
              style={{ borderColor: "rgba(139,92,246,0.2)" }}
            >
              <Sparkles
                className="mx-auto h-5 w-5"
                style={{ color: "#FFD93D" }}
              />
              <p className="mt-2 text-xs text-muted-foreground">
                Nothing yet. Add your first focused task above.
              </p>
            </motion.div>
          )}
          {tasks.map((t) => {
            const isDone = t.status === "done";
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -8 }}
                className="group flex items-center gap-3 rounded-xl border px-3 py-2.5"
                style={{
                  borderColor: isDone
                    ? "rgba(0,201,167,0.2)"
                    : "rgba(139,92,246,0.14)",
                  background: isDone
                    ? "rgba(0,201,167,0.04)"
                    : "rgba(255,255,255,0.02)",
                }}
              >
                <button
                  onClick={() => toggleMut.mutate({ id: t.id, done: !isDone })}
                  className="grid h-5 w-5 shrink-0 place-items-center rounded-md border transition"
                  style={{
                    borderColor: isDone ? "#00C9A7" : "rgba(139,92,246,0.3)",
                    background: isDone
                      ? "linear-gradient(135deg,#00C9A7,#5EEAD4)"
                      : "transparent",
                  }}
                  aria-label={isDone ? "Mark pending" : "Complete"}
                >
                  {isDone && (
                    <Check
                      className="h-3.5 w-3.5 text-[#06121A]"
                      strokeWidth={3}
                    />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-sm font-medium ${isDone ? "line-through text-muted-foreground" : ""}`}
                  >
                    {t.title}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Clock className="h-3 w-3" /> {t.estimated_minutes}m ·{" "}
                    {t.due_date < dayKey()
                      ? "Overdue"
                      : "Today"}
                  </div>
                </div>
                <button
                  onClick={() => delMut.mutate(t.id)}
                  className="opacity-80 hover:opacity-100 rounded p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition"
                  aria-label="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
