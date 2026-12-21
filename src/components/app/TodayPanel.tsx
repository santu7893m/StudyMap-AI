import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Brain, Calendar, CheckCircle2, Flame } from "lucide-react";

type Roadmap = {
  id: string;
  mode: string;
  title: string;
  created_at: string;
  // progress comes from Supabase Json — accept anything and coerce.
  progress: unknown;
};

export function TodayPanel({ roadmaps, side }: { roadmaps: Roadmap[]; side?: ReactNode }) {
  // Pick up to 3 roadmaps to continue: in-progress first, then never-started, exclude completed.
  const ranked = roadmaps
    .map((r) => {
      const p = (r.progress && typeof r.progress === "object" ? r.progress : {}) as Record<
        string,
        boolean
      >;
      const keys = Object.keys(p);
      const done = Object.values(p).filter(Boolean).length;
      const total = keys.length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      const started = done > 0;
      return { r, done, total, pct, started, complete: total > 0 && done === total };
    })
    .filter((x) => !x.complete)
    .sort((a, b) => {
      // started > not started, then newest first
      if (a.started !== b.started) return a.started ? -1 : 1;
      return new Date(b.r.created_at).getTime() - new Date(a.r.created_at).getTime();
    })
    .slice(0, 3);

  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <section className="mt-10">
      <div className="flex items-end justify-between">
        <div>
          <div
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
            style={{
              borderColor: "rgba(0,201,167,0.3)",
              background: "rgba(0,201,167,0.08)",
              color: "#5EEAD4",
            }}
          >
            <Calendar className="h-3 w-3" /> {today}
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold md:text-3xl">Today's focus</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Small steps, big momentum. Pick one and start a 25-min focus session.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        {/* LEFT: continue cards */}
        <div className="space-y-3">
          {ranked.length === 0 ? (
            <div
              className="rounded-2xl border p-6 text-center"
              style={{
                borderColor: "rgba(139,92,246,0.16)",
                background: "linear-gradient(180deg, rgba(255,255,255,0.02), transparent), #0B0F1C",
              }}
            >
              <Flame className="mx-auto h-7 w-7" style={{ color: "#FFD93D" }} />
              <p className="mt-2 text-sm text-muted-foreground">
                {roadmaps.length === 0
                  ? "Create your first roadmap below to see today's focus here."
                  : "You've finished everything on your list. Time to start something new! 🎉"}
              </p>
            </div>
          ) : (
            ranked.map((x, i) => {
              const isExam = x.r.mode === "exam";
              const accent = isExam ? "#0099FF" : "#8B5CF6";
              const accent2 = isExam ? "#8B5CF6" : "#00C9A7";
              const remaining = x.total - x.done;
              return (
                <motion.div
                  key={x.r.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                >
                  <Link
                    to="/roadmap/$id"
                    params={{ id: x.r.id }}
                    className="group relative block overflow-hidden rounded-2xl border p-4 transition-all hover:-translate-y-0.5"
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(255,255,255,0.02), transparent), #0B0F1C",
                      borderColor: "rgba(139,92,246,0.16)",
                    }}
                  >
                    <div
                      className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full blur-3xl opacity-0 transition-opacity group-hover:opacity-60"
                      style={{ background: accent }}
                    />
                    <div className="relative flex items-center gap-4">
                      <div
                        className="grid h-12 w-12 shrink-0 place-items-center rounded-xl"
                        style={{ background: `linear-gradient(135deg, ${accent}, ${accent2})` }}
                      >
                        {isExam ? (
                          <BookOpen className="h-5 w-5 text-white" />
                        ) : (
                          <Brain className="h-5 w-5 text-white" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                            style={{
                              background: x.started
                                ? "rgba(0,201,167,0.14)"
                                : "rgba(255,217,61,0.14)",
                              color: x.started ? "#5EEAD4" : "#FFD93D",
                            }}
                          >
                            {x.started ? "Resume" : "Start"}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {x.total
                              ? `${remaining} ${remaining === 1 ? "topic" : "topics"} left`
                              : "Open to begin"}
                          </span>
                        </div>
                        <h3 className="mt-1 truncate font-semibold">{x.r.title}</h3>
                        <div
                          className="mt-2 h-1.5 rounded-full overflow-hidden"
                          style={{ background: "rgba(255,255,255,0.06)" }}
                        >
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${x.pct}%`,
                              background: `linear-gradient(90deg, ${accent}, ${accent2})`,
                            }}
                          />
                        </div>
                      </div>
                      <div
                        className="hidden shrink-0 items-center gap-1 text-xs font-semibold sm:inline-flex"
                        style={{ color: accent2 }}
                      >
                        Continue{" "}
                        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })
          )}

          {ranked.length > 0 && ranked.length < 3 && (
            <div
              className="rounded-2xl border border-dashed p-4 text-center text-xs text-muted-foreground"
              style={{ borderColor: "rgba(139,92,246,0.2)" }}
            >
              <CheckCircle2 className="mx-auto mb-1 h-4 w-4" style={{ color: "#00C9A7" }} />
              You're on top of things. Add a new plan to fill today's slots.
            </div>
          )}
        </div>

        {/* RIGHT: pomodoro slot */}
        <div>{side}</div>
      </div>
    </section>
  );
}
