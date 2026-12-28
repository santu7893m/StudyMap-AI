import {ResourceSetup} from "./Sources"
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, RefreshCw, ArrowLeft } from "lucide-react";

export type LoadingError = {
  message: string;
  onRetry?: () => void;
  onBack?: () => void;
};

type Props = {
  paused?:boolean;toggleSearch?:()=>void;examWaiting?:boolean; progress?: number; resourceStatus?:string;
  onComplete?: () => void;
  /** When set, the screen shows a persistent failure state instead of progress. */
  error?: LoadingError | null;
};

const QUOTES: { text: string; author: string }[] = [
  { text: "The expert was once a beginner.", author: "Helen Hayes" },
  { text: "Direction matters more than speed.", author: "Richard L. Evans" },
  { text: "Every master was once a disaster.", author: "T. Harv Eker" },
  { text: "Small steps every day beat giant leaps once a year.", author: "Anonymous" },
  { text: "You don't need to be perfect. Just consistent.", author: "James Clear" },
];

// Phases: clear, exciting, changing every few seconds
const PHASES=[{upTo:95,text:"Building your study plan…",sub:"Organising your schedule"},{upTo:100,text:"Saving your roadmap…",sub:"Almost there"}];

// Total target: ~28s feels fast
const TOTAL_DURATION_S = 28;
const WAITING_PROGRESS_CAP = 94;
const CENTER = { x: 240, y: 240 };

const NODES = [
  { id: "goal", x: 240, y: 116, r: 8, trigger: 8, label: "Goal" },
  { id: "base", x: 150, y: 180, r: 7, trigger: 18, label: "Base" },
  { id: "practice", x: 330, y: 182, r: 7, trigger: 30, label: "Practice" },
  { id: "week1", x: 134, y: 294, r: 7, trigger: 44, label: "Week 1" },
  { id: "week2", x: 248, y: 336, r: 8, trigger: 58, label: "Week 2" },
  { id: "review", x: 355, y: 288, r: 7, trigger: 70, label: "Review" },
  { id: "finish", x: 240, y: 214, r: 10, trigger: 84, label: "Mastery" },
];

const EDGES = [
  { from: "goal", to: "base", trigger: 12 },
  { from: "goal", to: "practice", trigger: 24 },
  { from: "base", to: "week1", trigger: 40 },
  { from: "practice", to: "review", trigger: 52 },
  { from: "week1", to: "week2", trigger: 62 },
  { from: "week2", to: "review", trigger: 72 },
  { from: "base", to: "finish", trigger: 80 },
  { from: "practice", to: "finish", trigger: 82 },
  { from: "review", to: "finish", trigger: 88 },
];


const getNode = (id: string) => NODES.find((node) => node.id === id)!;
const edgePath = (from: (typeof NODES)[number], to: (typeof NODES)[number]) => {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const curve = from.y < to.y ? -28 : 24;
  return `M ${from.x} ${from.y} Q ${mx} ${my + curve} ${to.x} ${to.y}`;
};

export function LoadingScreen({ paused,toggleSearch,examWaiting, resourceStatus, progress, onComplete, error }: Props) {
  const [seconds,setSeconds]=useState(0)
  useEffect(()=>{
    if(!examWaiting){setSeconds(0);return}
    const start=Date.now()
    const timer=setInterval(()=>setSeconds(Math.floor((Date.now()-start)/1000)),1000)
    return ()=>clearInterval(timer)
  },[examWaiting])
  const [internalPct, setInternalPct] = useState(0);
  const startRef = useRef(performance.now());
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (progress !== undefined) return;
    let raf = 0;
    const tick = () => {
      const elapsed = (performance.now() - startRef.current) / 1000;
      const linearTarget = (elapsed / TOTAL_DURATION_S) * 100;
      const searchTarget = 22 + (1 - Math.exp(-elapsed / 7)) * 72;
      const target = Math.min(WAITING_PROGRESS_CAP, Math.max(linearTarget, searchTarget));
      setInternalPct(target);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress]);

  const pct = Math.max(0, Math.min(100, progress ?? internalPct));
  const phase = useMemo(() => {
    for (const p of PHASES) if (pct <= p.upTo) return p;
    return PHASES[PHASES.length - 1];
  }, [pct]);

  const [quoteIdx, setQuoteIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setQuoteIdx((i) => (i + 1) % QUOTES.length), 5000);
    return () => clearInterval(t);
  }, []);
  const quote = QUOTES[quoteIdx];

  const isComplete = pct >= 100;
  const calledRef = useRef(false);
  useEffect(() => {
    if (isComplete && !calledRef.current) {
      calledRef.current = true;
      // Slight delay so the success burst is felt
      const t = setTimeout(() => onComplete?.(), 1800);
      return () => clearTimeout(t);
    }
  }, [isComplete, onComplete]);

  const activeNodeCount = NODES.filter((node) => pct >= node.trigger).length;
  const activeSearchCount = EDGES.filter((edge) => pct >= edge.trigger).length;
  const [pulseKey, setPulseKey] = useState(0);
  const lastActiveNodeCount = useRef(0);
  useEffect(() => {
    if (activeNodeCount !== lastActiveNodeCount.current) {
      lastActiveNodeCount.current = activeNodeCount;
      setPulseKey((key) => key + 1);
    }
  }, [activeNodeCount]);

  const dashPct = `${Math.max(0.1, pct)} 100`;
  const isIntense = pct >= 78;

  // Real-feeling counters

  // Persistent failure state — shown instead of the progress animation so the
  // user sees exactly what went wrong and can retry, rather than a toast that
  // disappears and drops them back to the form.
  if (error) {
    return (
      <div
        className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto px-6"
        style={{
          background: "#07090E",
          color: "#F8FAFC",
          fontFamily: "Inter, -apple-system, sans-serif",
        }}
        role="alert"
        aria-live="assertive"
      >
        <div aria-hidden className="ls-ambient" />
        <div className="relative z-10 w-full max-w-md text-center">
          <div
            className="mx-auto grid h-16 w-16 place-items-center rounded-2xl"
            style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.4)" }}
          >
            <AlertTriangle className="h-8 w-8" style={{ color: "#F87171" }} aria-hidden />
          </div>
          <h2 className="mt-6 text-2xl font-bold">{resourceStatus ? "Finish finding resources" : "Roadmap generation failed"}</h2>
          <p className="mt-3 text-sm leading-relaxed" style={{ color: "rgba(148,163,184,0.92)" }}>
            {error.message ||
              "Something went wrong while building your roadmap. Your inputs are safe — you can try again."}
          </p>
          {resourceStatus && <ResourceSetup/>}
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {error.onRetry && (
              <button
                type="button"
                onClick={error.onRetry}
                className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
                style={{
                  background: "linear-gradient(90deg, #FDE68A 0%, #A78BFA 55%, #22D3EE 100%)",
                  color: "#07090E",
                }}
              >
                <RefreshCw className="h-4 w-4" aria-hidden /> Try again
              </button>
            )}
            {error.onBack && (
              <button
                type="button"
                onClick={error.onBack}
                className="inline-flex items-center justify-center gap-2 rounded-xl border px-6 py-3 text-sm font-semibold transition hover:bg-white/[0.04]"
                style={{ borderColor: "rgba(148,163,184,0.3)", color: "#E2E8F0" }}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden /> Back to form
              </button>
            )}
          </div>
        </div>
        <style>{`
          .ls-ambient {
            position: absolute; inset: 0;
            background:
              radial-gradient(ellipse 70% 55% at 50% 35%, rgba(239, 68, 68, 0.10), transparent 58%),
              linear-gradient(180deg, #080B12 0%, #090B0F 48%, #050608 100%);
          }
        `}</style>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-[100] overflow-hidden ls-root ${isComplete ? "is-complete" : ""}`}
      style={{ background: "#07090E" }}
      role="status"
      aria-live="polite"
    >
      <div aria-hidden className="ls-ambient" />
      <div aria-hidden className="ls-grid" />
      <div aria-hidden className="ls-scanline" />

      <div className="relative z-10 flex h-full w-full flex-col">
        <div className="ls-stage">
          {!reducedMotion ? (
            <div
              className={`ls-map-wrap ${isComplete ? "is-complete" : ""} ${isIntense ? "is-intense" : ""}`}
            >
              <svg viewBox="0 0 480 480" className="ls-map" aria-hidden>
                <defs>
                  <linearGradient
                    id="ls-edge-gradient"
                    x1="80"
                    y1="80"
                    x2="400"
                    y2="400"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#22D3EE" />
                    <stop offset="48%" stopColor="#A78BFA" />
                    <stop offset="100%" stopColor="#FDE68A" />
                  </linearGradient>
                  <linearGradient id="ls-node-gradient" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FDE68A" />
                    <stop offset="55%" stopColor="#A78BFA" />
                    <stop offset="100%" stopColor="#22D3EE" />
                  </linearGradient>
                  <radialGradient id="ls-burst" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.95" />
                    <stop offset="60%" stopColor="#A78BFA" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
                  </radialGradient>
                  <filter id="ls-glow" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="6" result="blur" />
                    <feColorMatrix
                      in="blur"
                      type="matrix"
                      values="1 0 0 0 0.9  0 1 0 0 0.55  0 0 1 0 0.18  0 0 0 0.8 0"
                    />
                    <feMerge>
                      <feMergeNode />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter id="ls-soft-glow" x="-35%" y="-35%" width="170%" height="170%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                <circle cx={CENTER.x} cy={CENTER.y} r="178" className="ls-orbit ls-orbit-outer" />
                <circle cx={CENTER.x} cy={CENTER.y} r="126" className="ls-orbit ls-orbit-mid" />
                <circle cx={CENTER.x} cy={CENTER.y} r="78" className="ls-orbit ls-orbit-inner" />
                <path
                  d="M 76 240 C 138 126 340 122 404 240 C 340 358 138 354 76 240 Z"
                  className="ls-contour"
                />
                <path
                  d="M 108 150 C 220 88 318 112 384 198"
                  className="ls-contour ls-contour-faint"
                />
                <path
                  d="M 98 318 C 198 388 326 356 392 276"
                  className="ls-contour ls-contour-faint"
                />

                <circle
                  cx={CENTER.x}
                  cy={CENTER.y}
                  r="194"
                  className="ls-progress-ring"
                  pathLength="100"
                  strokeDasharray={dashPct}
                />
                <g className="ls-sweeper">
                  <line x1={CENTER.x} y1={CENTER.y} x2="240" y2="34" className="ls-sweeper-line" />
                  <circle cx="240" cy="34" r="4" className="ls-sweeper-tip" />
                </g>

                {EDGES.map((edge) => {
                  const from = getNode(edge.from);
                  const to = getNode(edge.to);
                  const active = pct >= edge.trigger;
                  return (
                    <g key={`${edge.from}-${edge.to}`} className={active ? "is-active" : ""}>
                      <path d={edgePath(from, to)} className="ls-edge-base" />
                      <path d={edgePath(from, to)} className="ls-edge-live" pathLength={1} />
                    </g>
                  );
                })}

                <g className="ls-core" filter="url(#ls-glow)">
                  <circle cx={CENTER.x} cy={CENTER.y} r="38" className="ls-core-shell" />
                  <circle cx={CENTER.x} cy={CENTER.y} r="24" className="ls-core-mid" />
                  <circle cx={CENTER.x} cy={CENTER.y} r="10" className="ls-core-dot" />
                </g>

                {NODES.map((node) => {
                  const active = pct >= node.trigger;
                  return (
                    <g
                      key={node.id}
                      className={`ls-node-group ${active ? "is-visible" : ""}`}
                      style={{ transitionDelay: `${Math.max(0, node.trigger - 6) * 8}ms` }}
                    >
                      <circle cx={node.x} cy={node.y} r={node.r + 12} className="ls-node-halo" />
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={node.r}
                        className="ls-node"
                        filter="url(#ls-soft-glow)"
                      />
                      <text x={node.x} y={node.y + 28} className="ls-node-label">
                        {node.label}
                      </text>
                    </g>
                  );
                })}

                {/* Success burst */}
                {isComplete && (
                  <g className="ls-burst-group">
                    <circle
                      cx={CENTER.x}
                      cy={CENTER.y}
                      r="200"
                      fill="url(#ls-burst)"
                      className="ls-burst"
                    />
                    {Array.from({ length: 12 }).map((_, i) => {
                      const angle = (i / 12) * Math.PI * 2;
                      const x2 = CENTER.x + Math.cos(angle) * 210;
                      const y2 = CENTER.y + Math.sin(angle) * 210;
                      return (
                        <line
                          key={i}
                          x1={CENTER.x}
                          y1={CENTER.y}
                          x2={x2}
                          y2={y2}
                          className="ls-burst-ray"
                          style={{ animationDelay: `${i * 30}ms` }}
                        />
                      );
                    })}
                  </g>
                )}
              </svg>

              <div className="ls-float ls-float-three">
                <span>Plan status</span>
                <strong>
                  {isComplete
                    ? "Ready ✓"
                    : pct > 88
                      ? "Polishing"
                      : pct > 45
                        ? "Structuring"
                        : "Preparing"}
                </strong>
              </div>
            </div>
          ) : (
            <div className="ls-reduced">Generating your roadmap</div>
          )}
        </div>

        <div className="ls-copy">
          <div className="mx-auto w-full max-w-xl">
            <div className="ls-eyebrow">{isComplete ? "Complete" : "Generating your roadmap"}</div>
            <div
              key={`${phase.text}-${pulseKey}`}
              className={`ls-status ${isComplete ? "is-success" : ""}`}
            >
              {isComplete ? "Your Roadmap is Ready! ✨" : examWaiting ? "Preparing your exam schedule…" : paused ? "Resource search paused" : resourceStatus ? "Finding videos and readings…" : phase.text}
            </div>

            <div className="mt-6 flex items-center justify-between text-[13px]">
              <span className="ls-muted">
                {isComplete ? "Saved and ready to explore" : examWaiting ? "Waiting for your AI provider · 90s limit" : resourceStatus || phase.sub}
              </span>
              <span className="ls-percent">{examWaiting?seconds+"s":Math.round(pct)+"%"}</span>
            </div>
            {toggleSearch&&<div className="my-3"><button className="rounded-full border border-teal-300/40 px-4 py-2 text-sm text-teal-200" onClick={toggleSearch}>{paused?"Resume search":"Pause search"}</button>{paused&&<p role="status" className="mt-2 text-sm">Current requests will finish. Keep this tab open to resume.</p>}</div>}
            {isComplete && resourceStatus && (
              <p className="mt-3 text-sm text-amber-200" role="status">
                {resourceStatus}
              </p>
            )}
            <div className="ls-progress-track" hidden={examWaiting}>
              <div className="ls-progress-fill" style={{ width: `${pct}%` }} />
            </div>

            {!isComplete ? (
              <>
                <div className="ls-quote" key={quoteIdx}>
                  <div className="ls-quote-line">"{quote.text}"</div>
                  <div className="ls-quote-author">{quote.author}</div>
                </div>
                <div className="ls-tip">This usually takes 20–40 seconds</div>
              </>
            ) : (
              <div className="ls-cta-wrap">
                <button type="button" className="ls-cta" onClick={() => onComplete?.()}>
                  View My Roadmap →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .ls-root {
          animation: ls-root-in 420ms ease-out both;
          color: #F8FAFC;
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        .ls-cta { cursor: pointer; }

        @keyframes ls-root-in { from { opacity: 0; } to { opacity: 1; } }

        .ls-ambient {
          position: absolute;
          inset: 0;
          background:
            radial-gradient(ellipse 70% 55% at 50% 35%, rgba(34, 211, 238, 0.14), transparent 58%),
            radial-gradient(ellipse 54% 44% at 50% 62%, rgba(167, 139, 250, 0.14), transparent 62%),
            linear-gradient(180deg, #080B12 0%, #090B0F 48%, #050608 100%);
          transition: background 1.2s ease;
        }
        .ls-root.is-complete .ls-ambient {
          background:
            radial-gradient(ellipse 80% 65% at 50% 40%, rgba(253, 230, 138, 0.22), transparent 60%),
            radial-gradient(ellipse 60% 50% at 50% 60%, rgba(167, 139, 250, 0.18), transparent 64%),
            linear-gradient(180deg, #080B12 0%, #0A0B14 48%, #050608 100%);
        }
        .ls-grid {
          position: absolute;
          inset: 0;
          opacity: 0.12;
          background-image:
            linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px);
          background-size: 56px 56px;
          mask-image: radial-gradient(ellipse 80% 70% at 50% 42%, black 0%, transparent 72%);
        }
        .ls-scanline {
          position: absolute;
          inset: 0;
          opacity: 0.18;
          background: linear-gradient(180deg, transparent 0%, rgba(34, 211, 238, 0.14) 50%, transparent 100%);
          height: 22%;
          animation: ls-scanline 7s ease-in-out infinite;
        }
        @keyframes ls-scanline {
          0%, 100% { transform: translateY(-30%); opacity: 0; }
          20%, 74% { opacity: 0.18; }
          86% { transform: translateY(430%); opacity: 0; }
        }

        .ls-stage {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 0;
          height: 62%;
          padding: 28px 24px 0;
        }
        .ls-map-wrap {
          position: relative;
          width: min(72vmin, 520px);
          height: min(72vmin, 520px);
          animation: ls-map-in 700ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes ls-map-in {
          from { opacity: 0; transform: translateY(16px) scale(0.96); }
          to { opacity: 1; transform: none; }
        }
        .ls-map {
          width: 100%;
          height: 100%;
          overflow: visible;
        }

        .ls-orbit {
          fill: none;
          stroke: rgba(148, 163, 184, 0.16);
          stroke-width: 1;
          transform-origin: ${CENTER.x}px ${CENTER.y}px;
        }
        .ls-orbit-outer { stroke-dasharray: 8 14; animation: ls-orbit 26s linear infinite; }
        .ls-orbit-mid { stroke-dasharray: 3 12; animation: ls-orbit-rev 20s linear infinite; }
        .ls-orbit-inner { stroke-dasharray: 2 9; animation: ls-orbit 15s linear infinite; }
        @keyframes ls-orbit { to { transform: rotate(360deg); } }
        @keyframes ls-orbit-rev { to { transform: rotate(-360deg); } }

        .ls-contour {
          fill: none;
          stroke: rgba(34, 211, 238, 0.18);
          stroke-width: 1;
          stroke-dasharray: 6 10;
        }
        .ls-contour-faint { stroke: rgba(167, 139, 250, 0.16); }

        .ls-progress-ring {
          fill: none;
          stroke: url(#ls-edge-gradient);
          stroke-width: 4;
          stroke-linecap: round;
          transform: rotate(-90deg);
          transform-origin: ${CENTER.x}px ${CENTER.y}px;
          filter: drop-shadow(0 0 12px rgba(167, 139, 250, 0.45));
          transition: stroke-dasharray 600ms cubic-bezier(0.22, 1, 0.36, 1), filter 600ms ease;
        }
        .ls-sweeper {
          transform-origin: ${CENTER.x}px ${CENTER.y}px;
          animation: ls-sweeper 5.2s linear infinite;
        }
        @keyframes ls-sweeper { to { transform: rotate(360deg); } }
        .ls-sweeper-line {
          stroke: rgba(34, 211, 238, 0.28);
          stroke-width: 1;
          stroke-linecap: round;
        }
        .ls-sweeper-tip { fill: #22D3EE; }

        .ls-edge-base {
          fill: none;
          stroke: rgba(148, 163, 184, 0.14);
          stroke-width: 1.4;
        }
        .ls-edge-live {
          fill: none;
          opacity: 0;
          stroke: url(#ls-edge-gradient);
          stroke-width: 2.2;
          stroke-linecap: round;
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
        }
        .is-active .ls-edge-live {
          animation: ls-edge-draw 600ms cubic-bezier(0.22, 1, 0.36, 1) forwards, ls-edge-breathe 2.2s ease-in-out 600ms infinite;
        }
        @keyframes ls-edge-draw {
          from { opacity: 0; stroke-dashoffset: 1; }
          to { opacity: 1; stroke-dashoffset: 0; }
        }
        @keyframes ls-edge-breathe {
          0%, 100% { filter: drop-shadow(0 0 0 rgba(167, 139, 250, 0)); }
          50% { filter: drop-shadow(0 0 9px rgba(167, 139, 250, 0.55)); }
        }

        .ls-core {
          transform-origin: ${CENTER.x}px ${CENTER.y}px;
          animation: ls-core-float 4s ease-in-out infinite;
        }
        @keyframes ls-core-float {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-3px) scale(1.03); }
        }
        .ls-core-shell {
          fill: rgba(8, 11, 18, 0.92);
          stroke: rgba(253, 230, 138, 0.56);
          stroke-width: 1.5;
        }
        .ls-core-mid {
          fill: rgba(167, 139, 250, 0.16);
          stroke: rgba(34, 211, 238, 0.65);
          stroke-width: 1.2;
          animation: ls-core-ring 2s ease-in-out infinite;
          transform-origin: ${CENTER.x}px ${CENTER.y}px;
        }
        .ls-core-dot {
          fill: #FDE68A;
          animation: ls-core-dot 1.6s ease-in-out infinite;
          transform-origin: ${CENTER.x}px ${CENTER.y}px;
        }
        @keyframes ls-core-ring {
          0%, 100% { transform: scale(1); opacity: 0.78; }
          50% { transform: scale(1.28); opacity: 0.3; }
        }
        @keyframes ls-core-dot {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.22); }
        }

        .ls-node-group {
          opacity: 0;
          transform-box: fill-box;
          transform-origin: center;
          transform: scale(0.72);
        }
        .ls-node-group.is-visible {
          animation: ls-node-in 520ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes ls-node-in {
          0% { opacity: 0; transform: scale(0.72); }
          62% { opacity: 1; transform: scale(1.18); filter: drop-shadow(0 0 12px rgba(253, 230, 138, 0.85)); }
          100% { opacity: 1; transform: scale(1); filter: drop-shadow(0 0 0 transparent); }
        }
        .ls-node-halo {
          fill: rgba(167, 139, 250, 0.14);
          stroke: rgba(34, 211, 238, 0.18);
          stroke-width: 1;
          animation: ls-halo 2.6s ease-in-out infinite;
          transform-box: fill-box;
          transform-origin: center;
        }
        @keyframes ls-halo {
          0%, 100% { transform: scale(0.92); opacity: 0.4; }
          50% { transform: scale(1.2); opacity: 0.75; }
        }
        .ls-node {
          fill: url(#ls-node-gradient);
          stroke: rgba(255, 255, 255, 0.7);
          stroke-width: 1;
        }
        .ls-node-label {
          fill: rgba(226, 232, 240, 0.72);
          font-size: 10px;
          font-weight: 600;
          text-anchor: middle;
        }

        .ls-burst {
          transform-origin: ${CENTER.x}px ${CENTER.y}px;
          animation: ls-burst-pulse 1.6s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes ls-burst-pulse {
          0% { opacity: 0; transform: scale(0.3); }
          50% { opacity: 1; transform: scale(1.1); }
          100% { opacity: 0.4; transform: scale(1.2); }
        }
        .ls-burst-ray {
          stroke: rgba(253, 230, 138, 0.85);
          stroke-width: 2;
          stroke-linecap: round;
          opacity: 0;
          transform-origin: ${CENTER.x}px ${CENTER.y}px;
          animation: ls-ray 900ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes ls-ray {
          0% { opacity: 0; stroke-dasharray: 0 220; }
          40% { opacity: 1; }
          100% { opacity: 0; stroke-dasharray: 220 0; }
        }

        .ls-float {
          position: absolute;
          display: flex;
          align-items: center;
          gap: 10px;
          height: 34px;
          padding: 0 12px;
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 8px;
          background: rgba(8, 11, 18, 0.62);
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.26);
          backdrop-filter: blur(12px);
          color: rgba(203, 213, 225, 0.8);
          font-size: 11px;
          animation: ls-float 4.8s ease-in-out infinite;
          font-variant-numeric: tabular-nums;
        }
        .ls-float strong {
          color: #FDE68A;
          font-size: 12px;
          font-weight: 700;
        }
        .ls-float-one { top: 18%; left: -2%; }
        .ls-float-two { right: -4%; top: 42%; animation-delay: -1.4s; }
        .ls-float-three { left: 6%; bottom: 17%; animation-delay: -2.5s; }
        @keyframes ls-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-7px); }
        }
        .ls-map-wrap.is-intense .ls-progress-ring {
          filter: drop-shadow(0 0 18px rgba(253, 230, 138, 0.55));
        }
        .ls-map-wrap.is-complete {
          animation: ls-complete 900ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes ls-complete {
          0% { transform: scale(1); }
          45% { transform: scale(1.06); }
          100% { transform: scale(1); }
        }
        .ls-map-wrap.is-complete .ls-progress-ring,
        .ls-map-wrap.is-complete .ls-edge-live,
        .ls-map-wrap.is-complete .ls-node {
          filter: drop-shadow(0 0 16px rgba(253, 230, 138, 0.7));
        }
        .ls-map-wrap.is-complete .ls-core-shell {
          stroke: rgba(253, 230, 138, 0.95);
        }
        .ls-map-wrap.is-complete .ls-core-dot {
          fill: #FFFFFF;
        }

        .ls-reduced {
          color: rgba(226, 232, 240, 0.72);
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
        }

        .ls-copy {
          flex: 1;
          min-height: 0;
          padding: 8px 48px 34px;
        }
        .ls-eyebrow {
          color: rgba(148, 163, 184, 0.72);
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }
        .ls-status {
          margin-top: 12px;
          color: #F8FAFC;
          font-size: 22px;
          font-weight: 500;
          line-height: 1.25;
          animation: ls-status-in 360ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .ls-status.is-success {
          background: linear-gradient(90deg, #FDE68A 0%, #A78BFA 60%, #22D3EE 100%);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          font-size: 28px;
          font-weight: 700;
        }
        @keyframes ls-status-in {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: none; }
        }
        .ls-muted {
          color: rgba(148, 163, 184, 0.76);
        }
        .ls-percent {
          color: #FDE68A;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        .ls-progress-track {
          position: relative;
          height: 5px;
          margin-top: 10px;
          overflow: hidden;
          border-radius: 999px;
          background: rgba(148, 163, 184, 0.16);
        }
        .ls-progress-fill {
          position: relative;
          height: 100%;
          border-radius: inherit;
          background: linear-gradient(90deg, #22D3EE 0%, #A78BFA 52%, #FDE68A 100%);
          transition: width 600ms cubic-bezier(0.22, 1, 0.36, 1);
          box-shadow: 0 0 12px rgba(167, 139, 250, 0.45);
        }
        .ls-progress-fill::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.55), transparent);
          transform: translateX(-100%);
          animation: ls-progress-glint 1.6s ease-in-out infinite;
        }
        @keyframes ls-progress-glint {
          to { transform: translateX(100%); }
        }
        .ls-quote {
          margin: 24px auto 0;
          max-width: 460px;
          text-align: center;
          animation: ls-quote-in 520ms ease-out both;
        }
        @keyframes ls-quote-in {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: none; }
        }
        .ls-quote-line {
          color: rgba(148, 163, 184, 0.8);
          font-size: 13px;
          font-style: italic;
          line-height: 1.55;
        }
        .ls-quote-author {
          margin-top: 8px;
          color: rgba(100, 116, 139, 0.9);
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }
        .ls-tip {
          margin: 14px auto 0;
          text-align: center;
          color: rgba(100, 116, 139, 0.85);
          font-size: 11px;
          letter-spacing: 0.03em;
        }

        .ls-cta-wrap {
          margin: 26px auto 0;
          display: flex;
          justify-content: center;
          animation: ls-cta-in 520ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes ls-cta-in {
          from { opacity: 0; transform: translateY(8px) scale(0.96); }
          to { opacity: 1; transform: none; }
        }
        .ls-cta {
          appearance: none;
          border: none;
          padding: 14px 28px;
          border-radius: 999px;
          font-size: 15px;
          font-weight: 700;
          color: #07090E;
          background: linear-gradient(90deg, #FDE68A 0%, #A78BFA 55%, #22D3EE 100%);
          box-shadow: 0 12px 36px rgba(167, 139, 250, 0.45), 0 0 0 1px rgba(253, 230, 138, 0.4) inset;
          transition: transform 200ms ease, box-shadow 200ms ease;
        }
        .ls-cta:hover {
          transform: translateY(-1px) scale(1.02);
          box-shadow: 0 18px 44px rgba(253, 230, 138, 0.5), 0 0 0 1px rgba(253, 230, 138, 0.55) inset;
        }
        .ls-cta:active { transform: translateY(0) scale(0.99); }

        @media (max-width: 700px) {
          .ls-stage {
            height: 58%;
            padding: 18px 18px 0;
          }
          .ls-map-wrap {
            width: min(88vmin, 430px);
            height: min(88vmin, 430px);
          }
          .ls-copy {
            padding: 4px 24px 28px;
          }
          .ls-status { font-size: 19px; }
          .ls-status.is-success { font-size: 24px; }
          .ls-float { display: none; }
        }

        @media (max-height: 720px) {
          .ls-stage { height: 55%; }
          .ls-quote { margin-top: 16px; }
          .ls-tip { margin-top: 10px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ls-root,
          .ls-scanline,
          .ls-map-wrap,
          .ls-orbit,
          .ls-sweeper,
          .ls-edge-live,
          .ls-core,
          .ls-core-mid,
          .ls-core-dot,
          .ls-node-group,
          .ls-node-halo,
          .ls-float,
          .ls-status,
          .ls-progress-fill,
          .ls-progress-fill::after,
          .ls-quote,
          .ls-burst,
          .ls-burst-ray,
          .ls-cta-wrap {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>
    </div>
  );
}

function usePrefersReducedMotion() {
  const [prefers, setPrefers] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefers(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefers(e.matches);
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);
  return prefers;
}
