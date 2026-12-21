// Captures the original Error out-of-band so server.ts can recover the stack
// when h3 has already swallowed the throw into a generic 500 Response.
//
// This is BEST-EFFORT SERVER-SIDE LOGGING ONLY — the recovered error is passed
// to console.error, never sent to the client (the client always gets the
// generic error page). The capture uses process-global error/unhandledrejection
// listeners that fire outside any per-request async context, so under
// concurrency a consume() can in principle pick up a different in-flight
// request's error. The consequence is a mislabeled log line, not a data leak.
// We keep the TTL short so a stale error from an earlier request is discarded
// rather than misattributed: SSR error recovery happens within the same tick as
// the throw, so anything older than ~1s is not "our" error.

let lastCapturedError: { error: unknown; at: number } | undefined;
const TTL_MS = 1_000;

function record(error: unknown) {
  lastCapturedError = { error, at: Date.now() };
}

if (typeof globalThis.addEventListener === "function") {
  globalThis.addEventListener("error", (event) => record((event as ErrorEvent).error ?? event));
  globalThis.addEventListener("unhandledrejection", (event) =>
    record((event as PromiseRejectionEvent).reason),
  );
}

export function consumeLastCapturedError(): unknown {
  if (!lastCapturedError) return undefined;
  if (Date.now() - lastCapturedError.at > TTL_MS) {
    lastCapturedError = undefined;
    return undefined;
  }
  const { error } = lastCapturedError;
  lastCapturedError = undefined;
  return error;
}
