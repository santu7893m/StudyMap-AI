export type LearningTab = "video" | "notes";

export function nextLearningTab(current: LearningTab, key: string): LearningTab | null {
  if (key === "Home") return "video";
  if (key === "End") return "notes";
  if (key === "ArrowRight") return current === "video" ? "notes" : "video";
  if (key === "ArrowLeft") return current === "notes" ? "video" : "notes";
  return null;
}
