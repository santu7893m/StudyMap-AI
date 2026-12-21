// Server functions run against Supabase/PostgREST, whose error messages expose
// schema, constraint and RLS details. Those errors surface to the client (see
// __root.tsx, which renders `error.message`), so we must never rethrow the raw
// message. `dbError` logs the real error server-side for debugging and returns
// a generic Error safe to send to the browser.

type PostgrestErrorLike = {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
};

/**
 * Log a database/PostgREST error with context and return a client-safe Error.
 *
 * Usage: `if (error) throw dbError(error, "listTodayTasks");`
 */
export function dbError(
  error: PostgrestErrorLike | unknown,
  context: string,
  clientMessage = "Something went wrong. Please try again.",
): Error {
  // Server-side only — never reaches the client.
  console.error(`[db:${context}]`, error);
  return new Error(clientMessage);
}
