export type AtlasPlanProposal = {
  roadmapId: string;
  basePlan: Record<string, unknown>;
  proposedPlan: Record<string, unknown>;
};

type ProposalStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function readAtlasPlanProposal(
  storage: ProposalStorage,
  key: string,
  roadmapId: string,
): AtlasPlanProposal | null {
  const serialized = storage.getItem(key);
  if (serialized === null) return null;

  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    storage.removeItem(key);
    throw new Error("The saved Atlas proposal was invalid and has been removed.");
  }

  if (
    !isRecord(value) ||
    value.roadmapId !== roadmapId ||
    !isRecord(value.basePlan) ||
    !isRecord(value.proposedPlan)
  ) {
    storage.removeItem(key);
    throw new Error("The saved Atlas proposal was invalid and has been removed.");
  }

  return {
    roadmapId,
    basePlan: value.basePlan,
    proposedPlan: value.proposedPlan,
  };
}

export function writeAtlasPlanProposal(
  storage: ProposalStorage,
  key: string,
  proposal: AtlasPlanProposal | null,
): void {
  if (proposal) {
    storage.setItem(key, JSON.stringify(proposal));
  } else {
    storage.removeItem(key);
  }
}
