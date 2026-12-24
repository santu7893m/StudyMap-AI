import { useState, useSyncExternalStore } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  engines,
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
          Save multiple search keys and use one web service at a time. The last
          one saved becomes active. Add YouTube Data API for priority video
          searches. Your AI key is separate.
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
              const key = field.value.trim();
              field.value = "";
              const result = await test({
                data: { source },
                headers: { "x-study-key": key },
              });
              if (result.token) {
                saveSource(source, result.token);
                field.value = "";
                setMessage("Connected. Lessons will update automatically.");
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
                  ? id === webSource(state) || id === "youtube"
                    ? " · Active"
                    : " · Saved"
                  : ""}
              </option>
            ))}
          </select>
          {state.includes(source) &&
            source !== "youtube" &&
            source !== webSource(state) && (
              <button
                type="button"
                disabled={busy}
                className="text-teal-300 underline"
                onClick={() => {
                  activateSource(source);
                  setMessage("Active for web searches.");
                }}
              >
                Use saved {provider.name} key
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
            Testing and searches use your quota and may cost money. Search sends
            course and topic names as lessons appear, plus the subject for
            textbook lookup. Your encrypted key is saved for this account on
            this browser.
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
            ? engines[web].name +
              " searches for readings, open textbooks and videos."
            : "Free lookup uses course and topic names to find MIT Learn videos, Wikipedia readings and open textbooks. Add a search key for wider coverage."}{" "}
          {video ? "YouTube is connected for video search." : ""}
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
