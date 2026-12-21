export type Draft = {
  kind: "exam" | "skill";
  topic: string;
  detail: string;
  duration: number;
  hours: number;
  date: string;
};
const key = "studymap:preview:v1";
export function saveDraft(value: Draft) {
  sessionStorage.setItem(key, JSON.stringify(value));
}
export function readDraft() {
  try {
    const value = JSON.parse(
      sessionStorage.getItem(key) || "null",
    ) as Draft | null;
    return value &&
      ["exam", "skill"].includes(value.kind) &&
      typeof value.topic === "string" &&
      typeof value.detail === "string"
      ? value
      : null;
  } catch {
    return null;
  }
}
export function clearDraft() {
  sessionStorage.removeItem(key);
}
export function daysUntil(date: string) {
  const now = new Date();
  return (
    (Date.parse(date) -
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) /
    86400000
  );
}
