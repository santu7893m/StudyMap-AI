export type StudySessionRow = {
  startedAt: string;
  durationSeconds: number;
};

export type StudyDay = {
  date: string;
  minutes: number;
};

export function summarizeStudySessions(
  sessions: readonly StudySessionRow[],
  now: Date,
  dateKey: (value: string | Date) => string,
) {
  const today = dateKey(now);
  const days90: StudyDay[] = [];
  for (let i = 89; i >= 0; i -= 1) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    days90.push({ date: dateKey(date), minutes: 0 });
  }

  const bucket = new Map(days90.map((day, index) => [day.date, index]));
  for (const session of sessions) {
    if (!Number.isFinite(Date.parse(session.startedAt))) continue;
    if (!Number.isFinite(session.durationSeconds) || session.durationSeconds <= 0) continue;
    const key = dateKey(session.startedAt);
    if (key > today) continue;
    const index = bucket.get(key);
    if (index !== undefined) {
      days90[index].minutes += Math.max(0, Math.round(session.durationSeconds / 60));
    }
  }

  const days30 = days90.slice(-30);
  const week = days90.slice(-7);
  const weekTotal = week.reduce((sum, day) => sum + day.minutes, 0);
  const monthTotal = days30.reduce((sum, day) => sum + day.minutes, 0);
  const quarterTotal = days90.reduce((sum, day) => sum + day.minutes, 0);
  const activeDays30 = days30.filter((day) => day.minutes > 0).length;
  const activeDays90 = days90.filter((day) => day.minutes > 0).length;
  const consistency = Math.round((activeDays30 / 30) * 100);
  const bestDay = days90.reduce(
    (best, day) => (day.minutes > best.minutes ? day : best),
    { date: "", minutes: 0 } as StudyDay,
  );

  return {
    days90,
    days30,
    week,
    weekTotal,
    monthTotal,
    quarterTotal,
    activeDays30,
    activeDays90,
    consistency,
    bestDay,
    avgPerActiveDay:
      activeDays90 > 0 ? Math.round(quarterTotal / activeDays90) : 0,
  };
}
