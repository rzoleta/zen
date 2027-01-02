import { useQuery } from "@tanstack/react-query";
import { addDays, setHours } from "date-fns";
import { requireOptionalNativeModule } from "expo";
import { useCalendars } from "expo-localization";
import { useEffect } from "react";
import { Platform } from "react-native";

import { reviewLogsQueryOptions } from "@/data/query/queries";
import { currentStudyDay, studyDayBounds } from "@/domain/study";
import { useStudyClock } from "@/hooks/use-study-clock";
import {
  type ActivityLog,
  activityCell,
  calendarWeeks,
  reviewActivity,
} from "@/lib/review-activity";

// Loading expo-widgets itself requires the native module, absent in Expo Go.
const supported =
  Platform.OS === "ios" && requireOptionalNativeModule("ExpoWidgets");

export function ReviewActivitySync() {
  return supported ? <WidgetSync /> : null;
}

function WidgetSync() {
  const { data: logs } = useQuery(reviewLogsQueryOptions());
  const [{ firstWeekday }] = useCalendars();
  const { now } = useStudyClock();
  const dayStart = studyDayBounds(new Date(now)).start.getTime();

  useEffect(() => {
    if (!logs) return;
    let cancelled = false;
    import("./review-activity")
      .then(({ reviewActivityWidget }) => {
        if (cancelled) return;
        reviewActivityWidget.updateTimeline(
          activityTimeline(logs, dayStart, (firstWeekday ?? 1) - 1),
        );
      })
      .catch((error) =>
        console.warn("Could not update review activity widget", error),
      );
    return () => {
      cancelled = true;
    };
  }, [logs, firstWeekday, dayStart]);

  return null;
}

function activityTimeline(
  logs: ActivityLog[],
  dayStart: number,
  firstDay: number,
) {
  const today = setHours(new Date(dayStart), 12);
  const weeks = calendarWeeks(today, firstDay);
  const since = studyDayBounds(weeks[0][0]).start.getTime();
  const days = reviewActivity(logs.filter((log) => log.reviewedAt >= since));
  const count = days.get(currentStudyDay(today))?.count ?? 0;
  // One digit per day through today. Only aggregates cross into the app group.
  const levels = weeks
    .flat()
    .filter((day) => day <= today)
    .map((day) => activityCell(days.get(currentStudyDay(day))).level)
    .join("");

  // Advance at local study-day boundaries even while Zen is closed.
  return Array.from({ length: 15 }, (_, offset) => ({
    date: offset === 0 ? new Date() : addDays(dayStart, offset),
    props: {
      levels: levels + "0".repeat(offset),
      count: offset === 0 ? count : 0,
    },
  }));
}
