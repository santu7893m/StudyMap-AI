import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  aiHeaders,
  modelFor,
  setModel,
  providers,
  type Provider,
} from "@/lib/personal-ai";
import { availableModels } from "@/lib/roadmaps.functions";
export function ModelPicker({ provider }: { provider: Provider }) {
  const fetchModels = useServerFn(availableModels);
  const [models, set] = useState<string[]>([]);
  const [status, tell] = useState("");
  return (
    <details className="text-sm space-y-2">
      <summary className="cursor-pointer text-teal-200">
        Choose models for {providers[provider].label}
      </summary>
      <p>
        Model changes apply on this device. Provider billing and model
        capabilities vary. Only choose models that support chat and your budget.
      </p>
      <button
        type="button"
        disabled={status === "Checking…"}
        onClick={async () => {
          tell("Checking…");
          try {
            const names = await fetchModels({ headers: aiHeaders() });
            set(names);
            tell(
              names.length
                ? "Choose a model for each task."
                : "Model discovery unavailable. The default remains available.",
            );
          } catch {
            tell("Unable to list models. Your settings are unchanged.");
          }
        }}
        className="underline"
      >
        List provider models
      </button>
      <p role="status">{status}</p>
      {["roadmap", "atlas", "quiz", "document"].map((task) => (
        <label className="block capitalize" key={task}>
          {task}
          <select
            className="w-full p-2 bg-slate-950"
            value={modelFor(task)}
            onChange={(e) => {
              try {
                setModel(task, e.target.value);
                tell("Saved for " + task);
              } catch {
                tell("Could not save model preference.");
              }
            }}
          >
            <option value="">Default · {providers[provider].model}</option>
            {[...new Set([...models, modelFor(task)])]
              .filter(Boolean)
              .map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
          </select>
        </label>
      ))}
    </details>
  );
}
