import { generateTextWithFallback } from "./ai-gateway.server";

/**
 * Extract a JSON value out of raw model output, tolerating code fences,
 * commentary, and — critically — truncated responses (token-limit cutoffs),
 * which are repaired by closing dangling strings/brackets.
 */
export function extractJson(text: string, allowRepair = true): unknown {
  let raw = text.replace(/^\s*<think>[\s\S]*?<\/think>/i, "").trim();
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) raw = fence[1];

  const objStart = raw.indexOf("{");
  const arrStart = raw.indexOf("[");
  const isArray = arrStart !== -1 && (objStart === -1 || arrStart < objStart);
  const start = isArray ? arrStart : objStart;
  if (start === -1) throw new Error("AI did not return JSON");
  const closeChar = isArray ? "]" : "}";

  const tryParse = (s: string): unknown | null => {
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  };

  const lastClose = raw.lastIndexOf(closeChar);
  if (lastClose > start) {
    const parsed = tryParse(raw.slice(start, lastClose + 1));
    if (parsed !== null) return parsed;
  }

  // Bracket-balance walk (string-aware). Tracks the real open-bracket stack so
  // truncated output can be repaired in the right order.
  const stack: string[] = [];
  let inStr = false;
  let esc = false;
  let lastSafe = -1; // index (exclusive) of last complete value boundary
  for (let i = start; i < raw.length; i++) {
    const ch = raw[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") stack.push(ch === "{" ? "}" : "]");
    else if (ch === "}" || ch === "]") {
      stack.pop();
      lastSafe = i + 1;
      if (stack.length === 0) {
        const parsed = tryParse(raw.slice(start, i + 1));
        if (parsed !== null) return parsed;
      }
    }
  }

  // Last-resort: repair truncated JSON.
  if (allowRepair && stack.length > 0) {
    const candidates: string[] = [];
    let body = raw.slice(start);
    // 1) close a dangling string, then close all open brackets
    candidates.push(body + (inStr ? '"' : "") + [...stack].reverse().join(""));
    // 2) cut back to the last completed value, drop trailing comma, then close
    if (lastSafe > start) {
      const trimmed = raw.slice(start, lastSafe).replace(/,\s*$/, "");
      const open: string[] = [];
      let s = false;
      let e = false;
      for (const ch of trimmed) {
        if (s) {
          if (e) e = false;
          else if (ch === "\\") e = true;
          else if (ch === '"') s = false;
          continue;
        }
        if (ch === '"') s = true;
        else if (ch === "{") open.push("}");
        else if (ch === "[") open.push("]");
        else if (ch === "}" || ch === "]") open.pop();
      }
      candidates.push(trimmed + [...open].reverse().join(""));
    }
    // 3) drop a trailing incomplete key/property then close
    body = body.replace(/,\s*"[^"]*"?\s*:?\s*[^,{}[\]]*$/, "");
    candidates.push(body + [...stack].reverse().join(""));

    for (const candidate of candidates) {
      const parsed = tryParse(candidate);
      if (parsed !== null) return parsed;
    }
  }

  throw new Error("AI did not return valid JSON");
}

/** Generate a plan and parse it; retries once with a hard "JSON only" system prompt. */
export async function generatePlanJson(prompt: string, options?: {strictRoadmap?: boolean; deadline?: AbortSignal}): Promise<Record<string, unknown>> {
  const first = await generateTextWithFallback({ prompt, roadmap: options?.strictRoadmap, deadline:options?.deadline });
  const text = first?.text ?? "";
  // Roadmap validation owns the single retry, including structural errors.
  if (options?.strictRoadmap) return extractJson(text, false) as Record<string, unknown>;
  if (text.trim()) {
    try {
      return extractJson(text) as Record<string, unknown>;
    } catch {
      console.warn("[plan-json] first parse failed, retrying with strict JSON prompt");
    }
  }

  const retry = await generateTextWithFallback({
    system:
      "You output raw JSON only. No markdown, no code fences, no commentary. The response MUST be a single complete, valid JSON object. Keep string values concise so the JSON is never truncated.",
    prompt,
  });
  const retryText = retry?.text ?? "";
  if (!retryText.trim()) throw new Error("AI returned an empty response. Please try again.");
  return extractJson(retryText) as Record<string, unknown>;
}
