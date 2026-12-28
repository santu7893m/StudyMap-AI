import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Lightbulb, ArrowRight, AlertCircle, BookOpen } from "lucide-react";

type Roadmap = { id: string; title: string; mode: string; progress: unknown; plan?: unknown };

type Rec = {
  kind: "weak" | "revise" | "start";
  title: string;
  subtitle: string;
  roadmapId: string;
};

function recsFor(roadmaps: Roadmap[]): Rec[] {
  const out: Rec[] = [];
  for (const r of roadmaps) {
    const p = (r.progress && typeof r.progress === "object" ? r.progress : {}) as Record<
      string,
      boolean
    >;
    const plan=r.plan as {phases?:{days?:{topics?:{title?:string}[]}[]}[],highPriorityTopics?:{topic?:string}[]}|null
    const topics=plan?.phases?.flatMap((phase,i)=>phase.days?.flatMap((day,j)=>day.topics?.map((t,k)=>({key:[i,j,k].join("-"),title:t.title}))??[])??[])??[]
    if(!topics.length)plan?.highPriorityTopics?.forEach((t,i)=>topics.push({key:"p-"+i,title:t.topic}))
    const next=topics.find(t=>!p[t.key])
    const done=topics.filter(t=>p[t.key]).length
    out.push({kind:!topics.length||!next?"revise":done?"weak":"start",title:r.title,roadmapId:r.id,
      subtitle:!topics.length?"Open your roadmap to review its study material.":next?
        [done+" of "+topics.length+" complete",next.title||"Continue your next topic"].join(" · "):
        "All topics complete · Test your recall of "+(topics[0].title||r.title)+"."})
  }
  return out.slice(0, 4);
}

export function AIRecommendations({ roadmaps }: { roadmaps: Roadmap[] }) {
  const recs = useMemo(() => recsFor(roadmaps), [roadmaps]);

  return (
    <div
      className="rounded-2xl border p-5"
      style={{
        borderColor: "rgba(0,201,167,0.2)",
        background: "linear-gradient(180deg, rgba(0,201,167,0.04), transparent), #0B0F1C",
      }}
    >
      <div className="flex items-center gap-2">
        <div
          className="grid h-9 w-9 place-items-center rounded-xl"
          style={{ background: "linear-gradient(135deg,#00C9A7,#0099FF)" }}
        >
          <Lightbulb className="h-4 w-4 text-white" />
        </div>
        <div>
          <h3 className="font-display text-lg font-bold">Atlas recommendations</h3>
          <p className="text-[11px] text-muted-foreground">Based on your saved topic progress</p>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {recs.length === 0 && (
          <div
            className="rounded-xl border border-dashed p-5 text-center"
            style={{ borderColor: "rgba(0,201,167,0.2)" }}
          >
            <BookOpen className="mx-auto h-5 w-5" style={{ color: "#5EEAD4" }} />
            <p className="mt-2 text-xs text-muted-foreground">
              Create a roadmap to get personalized recommendations.
            </p>
          </div>
        )}
        {recs.map((rec, i) => {
          const icon =
            rec.kind === "weak" ? (
              <AlertCircle className="h-3.5 w-3.5" />
            ) : rec.kind === "revise" ? (
              <Lightbulb className="h-3.5 w-3.5" />
            ) : (
              <BookOpen className="h-3.5 w-3.5" />
            );
          const tint =
            rec.kind === "weak" ? "#5EEAD4" : rec.kind === "revise" ? "#FFD93D" : "#5EEAD4";
          const label =
            rec.kind === "weak" ? "Continue" : rec.kind === "revise" ? "Revise" : "Get started";
          return (
            <Link
              key={i}
              to="/roadmap/$id"
              params={{ id: rec.roadmapId }}
              className="group flex items-start gap-3 rounded-xl border p-3 transition hover:-translate-y-0.5"
              style={{
                borderColor: "rgba(255,255,255,0.06)",
                background: "rgba(255,255,255,0.02)",
              }}
            >
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                style={{ background: `${tint}22`, color: tint }}
              >
                {icon}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                    style={{ background: `${tint}22`, color: tint }}
                  >
                    {label}
                  </span>
                </div>
                <h4 className="mt-1 truncate text-sm font-semibold">{rec.title}</h4>
                <p className="text-[11px] text-muted-foreground">{rec.subtitle}</p>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
