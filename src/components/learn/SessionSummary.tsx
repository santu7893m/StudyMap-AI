import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Trophy, Clock, Play, FileText, MessageCircle, ArrowRight } from "lucide-react";

export function SessionSummary({
  open,
  onOpenChange,
  totalSeconds,
  videoPct,
  docPct,
  atlasQuestions,
  onNext,
  onBack,
  hasNext,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  totalSeconds: number;
  videoPct: number | null;
  docPct: number | null;
  atlasQuestions: number;
  onNext: () => void;
  onBack: () => void;
  hasNext: boolean;
}) {
  const mm = Math.floor(totalSeconds / 60);
  const ss = totalSeconds % 60;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-primary shadow-glow">
            <Trophy className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <DialogTitle className="text-xl">Nice work!</DialogTitle>
            <DialogDescription>Here's what you did this session.</DialogDescription>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Stat icon={<Clock className="h-4 w-4" />} label="Time studied" value={`${mm}m ${ss}s`} />
          <Stat
            icon={<MessageCircle className="h-4 w-4" />}
            label="Atlas questions"
            value={String(atlasQuestions)}
          />
          {videoPct !== null && (
            <Stat
              icon={<Play className="h-4 w-4" />}
              label="Video watched"
              value={`${Math.round(videoPct)}%`}
            />
          )}
          {docPct !== null && (
            <Stat
              icon={<FileText className="h-4 w-4" />}
              label="Doc read"
              value={`${Math.round(docPct)}%`}
            />
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-2">
          <Button variant="ghost" onClick={onBack}>
            Back to roadmap
          </Button>
          {hasNext && (
            <Button onClick={onNext}>
              Next topic <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface/40 px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
        {icon} {label}
      </div>
      <div className="mt-0.5 font-display text-xl font-bold">{value}</div>
    </div>
  );
}
