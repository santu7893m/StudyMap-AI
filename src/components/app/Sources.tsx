import { useState, useSyncExternalStore } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  engines,
  enabled,
  sourceIds,
  activateSource,
  webSource,
  subscribeSources,
  getSources,
  saveSource,
  type Source,
} from "@/lib/discovery";
import { connectSource } from "@/lib/reading.functions";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
export function Sources() {
  const [source, select] = useState<Source>("tavily");
  const state = useSyncExternalStore(subscribeSources, getSources, () => "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const test = useServerFn(connectSource);
  const provider = engines[source];
  return (
    <Dialog>
      <DialogTrigger
        className="rounded-lg border border-teal-300/30 px-3 py-2 text-sm text-teal-200"
        type="button"
      >
        Resource settings
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-auto bg-slate-950">
        <DialogTitle>Find lessons across courses</DialogTitle>
        <DialogDescription>
          Enabled web services search together. Each receives your query and
          uses its own quota. YouTube Data API gets priority for videos. Your AI
          key is separate.
        </DialogDescription>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const field = e.currentTarget.elements.namedItem(
              "sourceKey",
            ) as HTMLInputElement;
            setBusy(true);
            setMessage("");
            try {
              const cx = new FormData(e.currentTarget).get("cx");
              const key =
                field.value.trim() +
                (source === "google" ? ":" + String(cx).trim() : "");
              field.value = "";
              const result = await test({
                data: { source },
                headers: { "x-study-key": key },
              });
              if (result.token) {
                saveSource(source, result.token);
                field.value = "";
                setMessage(
                  "Connected. Choose Search or Replace on a lesson to use this key.",
                );
              } else setMessage(result.error || "Check your key.");
            } catch {
              setMessage(
                "Could not save. Check your sign-in and browser storage.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <select
            aria-label="Search service"
            disabled={busy}
            className="w-full rounded-xl bg-slate-800 p-3"
            value={source}
            onChange={(e) => {
              select(e.target.value as Source);
              setMessage("");
            }}
          >
            {Object.entries(engines).map(([id, p]) => (
              <option key={id} value={id}>
                {p.name}
                {state.includes(id)
                  ? enabled(state, id as Source)
                    ? " · Active"
                    : " · Saved"
                  : ""}
              </option>
            ))}
          </select>
          {state.includes(source) && source !== "youtube" && (
            <button
              type="button"
              disabled={busy}
              className="text-teal-300 underline"
              onClick={() => {
                activateSource(source, !enabled(state, source));
                setMessage("Search settings updated.");
              }}
            >
              {enabled(state, source) ? "Pause" : "Enable"} {provider.name}
            </button>
          )}
          <a
            className="block text-teal-300 underline"
            href={provider.url}
            target="_blank"
            rel="noreferrer"
          >
            Get a {provider.name} key
          </a>
          {source === "youtube" && (
            <p className="text-sm">
              Enable YouTube Data API v3 for your Google project first.
            </p>
          )}
          {source === "google" && (
            <label className="block text-sm">
              Search Engine ID (cx) · Required with the API key
              <input
                name="cx" placeholder="Paste the ID only, not the embed code"
                required
                maxLength={100}
                className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-900 p-3"
              />
              Existing Custom Search JSON API customers only. Find your ID in
              the{" "}
              <a
                className="text-teal-300 underline"
                href="https://programmablesearchengine.google.com/controlpanel/all"
                target="_blank"
                rel="noreferrer"
              >
                control panel
              </a>
              .
            </label>
          )}
          <label className="block text-sm">
            Search API key
            <input
              name="sourceKey"
              key={source}
              type="password"
              required
              autoComplete="off"
              className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-900 p-3"
            />
          </label>
          <p className="text-sm text-slate-300">
            Generation, testing, retries and replacements may use your provider
            quota and cost money. Opening a roadmap does not use your key.
            Searches send course and topic names. Your encrypted key is saved
            for this account on this browser.
          </p>
          <button
            disabled={busy}
            className="w-full rounded-xl bg-teal-300 p-3 font-semibold text-slate-950"
          >
            {busy ? "Checking…" : "Test and save"}
          </button>
          {state.includes(source) && (
            <button
              type="button"
              disabled={busy}
              className="text-rose-300 underline"
              onClick={() => {
                saveSource(source);
                setMessage("Removed");
              }}
            >
              Remove {provider.name} key
            </button>
          )}
          <p role="status">{message}</p>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ResourceSetup() {
  const state = useSyncExternalStore(subscribeSources, getSources, () => "");
  const web = webSource(state);
  const video = state.includes("youtube");
  return (
    <section className="my-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-300/20 bg-teal-300/5 p-5">
      <div className="min-w-0 flex-1 basis-64">
        <h3 className="font-semibold">Learning resources</h3>
        <p className="mt-1 text-sm leading-6 text-slate-300">
          {web
            ? sourceIds
                .filter((id) => id !== "youtube" && enabled(state, id))
                .map((id) => engines[id].name)
                .join(", ") +
              " will search during generation and manual retries. Opening a roadmap does not use your search quota."
            : "Free lookup uses course and topic names to find MIT Learn videos, Wikipedia readings and open textbooks. Add a search key for wider coverage."}{" "}
          {video ? "Generation can use your YouTube search quota." : ""}
        </p>
        {!web && (
          <p className="mt-1 text-sm text-teal-200">
            Optional · Curated lessons and study documents still work without a
            key.
          </p>
        )}
      </div>
      <Sources />
    </section>
  );
}
