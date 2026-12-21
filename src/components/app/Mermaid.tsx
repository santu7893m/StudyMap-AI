import { useEffect, useRef, useState } from "react";

let mermaidInitialized = false;
let mermaidPromise: Promise<typeof import("mermaid").default> | null = null;

async function getMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid").then((m) => {
      const mermaid = m.default;
      if (!mermaidInitialized) {
        mermaid.initialize({
          startOnLoad: false,
          theme: "base",
          securityLevel: "strict",
          fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif',
          themeVariables: {
            // Vibrant palette on a dark surface — matches the colorful
            // HOT/COLD-style diagrams (red hot node, blue cold node, amber
            // arrows) instead of a flat black diagram.
            background: "transparent",
            primaryColor: "#1e293b",
            primaryTextColor: "#f1f5f9",
            primaryBorderColor: "#38bdf8",
            secondaryColor: "#312e81",
            secondaryTextColor: "#f1f5f9",
            secondaryBorderColor: "#a78bfa",
            tertiaryColor: "#064e3b",
            tertiaryTextColor: "#f1f5f9",
            tertiaryBorderColor: "#34d399",
            lineColor: "#fbbf24",
            mainBkg: "#1e293b",
            nodeBorder: "#38bdf8",
            clusterBkg: "#0f172a",
            clusterBorder: "#334155",
            edgeLabelBackground: "#0f172a",
            titleColor: "#f8fafc",
            noteBkgColor: "#78350f",
            noteTextColor: "#fef3c7",
            noteBorderColor: "#f59e0b",
          },
          flowchart: {
            useMaxWidth: true,
            htmlLabels: true,
            padding: 16,
            nodeSpacing: 60,
            rankSpacing: 70,
            curve: "basis",
            wrappingWidth: 220,
          },
          sequence: { useMaxWidth: true, wrap: true, width: 200 },
          class: { useMaxWidth: true },
          gantt: { useMaxWidth: true },
          er: { useMaxWidth: true },
          journey: { useMaxWidth: true },
          mindmap: { useMaxWidth: true, padding: 16 },
        });
        mermaidInitialized = true;
      }
      return mermaid;
    });
  }
  return mermaidPromise;
}

let idCounter = 0;

export function Mermaid({ chart }: { chart: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const id = `mmd-${Date.now()}-${++idCounter}`;
    getMermaid()
      .then(async (mermaid) => {
        try {
          // Wait for web fonts so mermaid measures label width with the
          // final font metrics (otherwise boxes get sized too narrow and
          // labels visibly clip — "Pick up the ne…" / "End Loo…").
          if (typeof document !== "undefined" && (document as any).fonts?.ready) {
            try { await (document as any).fonts.ready; } catch { /* noop */ }
          }
          const { svg } = await mermaid.render(id, chart);
          if (!cancelled && ref.current) {
            ref.current.innerHTML = svg;
            // Make SVG responsive: drop fixed width/height so the viewBox drives scaling
            // and labels never get clipped inside the chat column.
            const svgEl = ref.current.querySelector("svg");
            if (svgEl) {
              svgEl.removeAttribute("width");
              svgEl.removeAttribute("height");
              svgEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
              (svgEl as SVGElement).style.width = "100%";
              (svgEl as SVGElement).style.height = "auto";
              (svgEl as SVGElement).style.maxWidth = "100%";
              (svgEl as SVGElement).style.display = "block";
            }
            setError(null);
          }
        } catch (e) {
          if (!cancelled) setError(e instanceof Error ? e.message : "Diagram error");
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Diagram error");
      });
    return () => {
      cancelled = true;
    };
  }, [chart]);

  if (error) {
    return (
      <pre className="overflow-x-auto rounded-lg bg-surface border border-border p-3 text-xs">
        <code>{chart}</code>
      </pre>
    );
  }

  return (
    <div
      ref={ref}
      className="my-3 w-full overflow-x-auto rounded-lg bg-surface/40 border border-border p-3"
    />
  );
}
