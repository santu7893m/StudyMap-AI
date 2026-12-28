type AtlasPlanRecord = Record<string, unknown>;

export type AtlasPlanPreviewDay = {
  label: string;
  topics: string[];
};

export type AtlasPlanPreviewPhase = {
  title: string;
  days: AtlasPlanPreviewDay[];
};

export type AtlasPlanPreview = {
  title: string;
  phases: AtlasPlanPreviewPhase[];
  highPriorityTopics: string[];
  dayCount: number;
  topicCount: number;
};

function asRecord(value: unknown): AtlasPlanRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as AtlasPlanRecord)
    : {};
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function topicTitle(topic: unknown): string | null {
  if (typeof topic === "string") return text(topic);
  const record = asRecord(topic);
  return text(record.title) ?? text(record.name) ?? text(record.topic);
}

export function summarizeAtlasPlan(plan: AtlasPlanRecord): AtlasPlanPreview {
  const phases = Array.isArray(plan.phases) ? plan.phases : [];
  const previewPhases = phases.map((phaseValue, phaseIndex) => {
    const phase = asRecord(phaseValue);
    const title = text(phase.name) ?? text(phase.title) ?? `Phase ${phaseIndex + 1}`;
    const days = Array.isArray(phase.days) ? phase.days : [];
    const previewDays = days.map((dayValue, dayIndex) => {
      const day = asRecord(dayValue);
      const topics = Array.isArray(day.topics) ? day.topics : [];
      return {
        label: text(day.label) ?? text(day.title) ?? `Day ${dayIndex + 1}`,
        topics: topics.map(topicTitle).filter((value): value is string => value !== null),
      };
    });

    if (previewDays.length === 0 && Array.isArray(phase.topics)) {
      previewDays.push({
        label: title,
        topics: phase.topics.map(topicTitle).filter((value): value is string => value !== null),
      });
    }

    return { title, days: previewDays };
  });
  const highPriorityTopics = Array.isArray(plan.highPriorityTopics)
    ? plan.highPriorityTopics.map(topicTitle).filter((value): value is string => value !== null)
    : [];
  const dayCount = previewPhases.reduce((count, phase) => count + phase.days.length, 0);
  const topicCount =
    previewPhases.reduce(
      (count, phase) =>
        count + phase.days.reduce((dayTotal, day) => dayTotal + day.topics.length, 0),
      0,
    ) + highPriorityTopics.length;

  return {
    title: text(plan.title) ?? text(plan.subject) ?? "Untitled roadmap",
    phases: previewPhases,
    highPriorityTopics,
    dayCount,
    topicCount,
  };
}
