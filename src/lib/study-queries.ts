import type { QueryClient } from "@tanstack/react-query";

/**
 * Central registry of every query key that derives from a user's study data
 * (roadmap progress, logged learning time, XP/level, tasks, exams).
 *
 * Because these views are all computed from the same underlying data, a change
 * to any one of them (e.g. logging watch time, completing a topic, finishing a
 * Pomodoro) can affect several screens at once. Keeping the keys in one place
 * means every mutation invalidates the SAME, COMPLETE set — no more "I have to
 * refresh to see my progress".
 */
export const studyQueryKeys = {
  roadmaps: ["roadmaps"] as const,
  dashboard: ["dashboard"] as const,
  mission: ["mission"] as const,
  roadmap: (id: string) => ["roadmap", id] as const,
};

/**
 * Invalidate every query that reflects study progress / time so all the
 * interconnected views refetch together: dashboard stats & analytics, the
 * roadmap cards, Mission Control, Predicted Score, and — when a specific
 * roadmap changed — that roadmap's page.
 *
 * Inactive (unmounted) queries are only marked stale here and refetch the next
 * time their screen mounts, so calling this on a background heartbeat is cheap.
 *
 * @param qc         the React Query client
 * @param roadmapId  pass when a specific roadmap changed, to also refresh its page
 */
export function invalidateStudyData(qc: QueryClient, roadmapId?: string | null) {
  qc.invalidateQueries({ queryKey: studyQueryKeys.roadmaps });
  qc.invalidateQueries({ queryKey: studyQueryKeys.dashboard });
  qc.invalidateQueries({ queryKey: studyQueryKeys.mission });
  if (roadmapId) qc.invalidateQueries({ queryKey: studyQueryKeys.roadmap(roadmapId) });
}

export async function refreshAfterRoadmapChange(qc: QueryClient,id:string,deleted=false){
if(deleted)qc.removeQueries({queryKey:["roadmap",id]})
const keys:string[][]=[["roadmaps"],["dashboard"],["mission"],["reviews"]]
if(!deleted)keys.push(["roadmap",id])
await Promise.all(keys.map(async queryKey=>{
await qc.cancelQueries({queryKey})
await qc.invalidateQueries({queryKey,refetchType:"all"})
}))
}
