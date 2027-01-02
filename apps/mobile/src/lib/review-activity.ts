import { addDays, setHours, startOfWeek, subWeeks } from "date-fns";

import type { reviewLog } from "@/db/schema";
import { currentStudyDay } from "@/domain/study";

export type ActivityLog = Pick<
  typeof reviewLog.$inferSelect,
  "reviewedAt" | "cardId" | "dailyQueueSize"
>;

type ActivityDay = {
  count: number;
  cards: Set<number>;
  total: number | null;
};

export function reviewActivity(logs: ActivityLog[]) {
  const days = new Map<string, ActivityDay>();
  for (const log of logs) {
    const key = currentStudyDay(new Date(log.reviewedAt));
    const day = days.get(key) ?? {
      count: 0,
      cards: new Set<number>(),
      total: log.dailyQueueSize,
    };
    day.count++;
    day.cards.add(log.cardId);
    days.set(key, day);
  }
  return days;
}

export function activityCell(entry?: ActivityDay) {
  const count = entry?.count ?? 0;
  const total = entry?.total;
  const reviewed = Math.min(entry?.cards.size ?? 0, total ?? 0);
  // Logs from before daily queue sizes were recorded show as fully shaded.
  const progress = total ? reviewed / total : 1;
  const level = count ? 1 + Math.floor(progress * 4) : 0;
  return { count, total, reviewed, level };
}

const WEEK_COUNT = 24;

export function calendarWeeks(today: Date, firstDay: number): Date[][] {
  const currentWeekStart = setHours(
    startOfWeek(today, { weekStartsOn: firstDay as 0 | 1 | 2 | 3 | 4 | 5 | 6 }),
    12,
  );
  const graphStart = subWeeks(currentWeekStart, WEEK_COUNT - 1);

  return Array.from({ length: WEEK_COUNT }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) => {
      return addDays(graphStart, weekIndex * 7 + dayIndex);
    }),
  );
}
