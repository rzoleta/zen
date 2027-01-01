import * as Haptics from "expo-haptics";
import { format, isAfter, parse, setHours } from "date-fns";
import { useMemo, useRef, useState } from "react";
import { useCalendars } from "expo-localization";
import {
  Modal,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";

import { Text } from "@/components/ui";
import { useTheme } from "@/hooks/use-theme";
import {
  calendarWeeks,
  reviewActivity,
  type ActivityLog,
} from "@/lib/review-activity";
import { currentStudyDay } from "@/domain/study";

const CELL_SIZE = 15;
const POPOVER_WIDTH = 250;
const POPOVER_HEIGHT = 100;
const POPOVER_MARGIN = 12;

type SelectedDay = {
  count: number;
  completion?: string;
  date: Date;
  pageX: number;
  pageY: number;
};

export function Heatmap({
  logs,
  endAt,
}: {
  logs: ActivityLog[];
  endAt: number;
}) {
  const theme = useTheme();
  const [{ firstWeekday }] = useCalendars();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const scrollView = useRef<ScrollView>(null);
  const [graphWidth, setGraphWidth] = useState(0);
  const [selectedDay, setSelectedDay] = useState<SelectedDay | null>(null);
  const [popoverVisible, setPopoverVisible] = useState(false);
  const activity = useMemo(() => reviewActivity(logs), [logs]);
  const today = dateFromStudyDay(currentStudyDay(new Date(endAt)));
  const weeks = calendarWeeks(today, (firstWeekday ?? 1) - 1);

  return (
    <>
      <ScrollView
        ref={scrollView}
        className="w-full"
        contentContainerStyle={{
          columnGap: 5,
          justifyContent: "space-between",
          minWidth: graphWidth,
        }}
        directionalLockEnabled
        horizontal
        onContentSizeChange={() =>
          scrollView.current?.scrollToEnd({ animated: false })
        }
        onLayout={(event) => setGraphWidth(event.nativeEvent.layout.width)}
        showsHorizontalScrollIndicator={false}
      >
        {weeks.map((week, weekIndex) => (
          <View key={weekIndex} className="gap-[5px]">
            {week.map((day) => {
              const key = currentStudyDay(day);
              const entry = activity.get(key);
              const count = entry?.count ?? 0;
              const total = entry?.total;
              const reviewed = Math.min(entry?.cards.size ?? 0, total ?? 0);
              const progress = total ? reviewed / total : 1;
              const completion = total
                ? `${reviewed} of ${total} cards (${Math.max(1, Math.floor((100 * reviewed) / total))}%)`
                : undefined;
              const isFuture = isAfter(day, today);
              const isSelected =
                popoverVisible && selectedDay
                  ? currentStudyDay(selectedDay.date) === key
                  : false;

              if (isFuture) {
                return <View key={key} className="h-[15px] w-[15px]" />;
              }

              return (
                <Pressable
                  key={key}
                  accessibilityLabel={`${formatAccessibleDate(day)}: ${reviewCountLabel(count)}${completion ? ", " + completion : ""}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  hitSlop={2}
                  onPress={(event) => {
                    void Haptics.selectionAsync();
                    setSelectedDay({
                      count,
                      completion,
                      date: day,
                      pageX: event.nativeEvent.pageX,
                      pageY: event.nativeEvent.pageY,
                    });
                    setPopoverVisible(true);
                  }}
                  // Empty cells need to read against the grouped container,
                  // which is bg-secondary in dark mode.
                  className="h-[15px] w-[15px] overflow-hidden rounded bg-accent"
                  style={{
                    borderColor: isSelected ? theme.muted : "transparent",
                    borderWidth: isSelected ? 2 : 0,
                  }}
                >
                  {count > 0 && (
                    <View
                      pointerEvents="none"
                      className="flex-1 bg-primary"
                      style={{ opacity: (1 + Math.floor(progress * 4)) / 5 }}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
      <Modal
        animationType="fade"
        onRequestClose={() => setPopoverVisible(false)}
        transparent
        visible={popoverVisible}
      >
        <Pressable className="flex-1" onPress={() => setPopoverVisible(false)}>
          {selectedDay ? (
            <View
              accessibilityViewIsModal
              className="absolute gap-1 rounded-xl border border-border bg-card px-4 py-3"
              style={{
                elevation: 8,
                left: clamp(
                  selectedDay.pageX - POPOVER_WIDTH / 2,
                  POPOVER_MARGIN,
                  windowWidth - POPOVER_WIDTH - POPOVER_MARGIN,
                ),
                shadowColor: "#000000",
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.16,
                shadowRadius: 12,
                top: clamp(
                  selectedDay.pageY + CELL_SIZE,
                  POPOVER_MARGIN,
                  windowHeight - POPOVER_HEIGHT - POPOVER_MARGIN,
                ),
                width: POPOVER_WIDTH,
              }}
            >
              <Text native className="text-center font-semibold">
                {formatDisplayDate(selectedDay.date)}
              </Text>
              {selectedDay.completion && (
                <Text native className="text-center text-subhead">
                  {selectedDay.completion}
                </Text>
              )}
              <Text native muted className="text-center text-subhead">
                {reviewCountLabel(selectedDay.count)}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </Modal>
    </>
  );
}

function dateFromStudyDay(studyDay: string): Date {
  return setHours(parse(studyDay, "yyyy-MM-dd", new Date()), 12);
}

function formatDisplayDate(date: Date): string {
  return format(date, "EEEE, MMMM d");
}

function formatAccessibleDate(date: Date): string {
  return format(date, "PPPP");
}

function reviewCountLabel(count: number): string {
  return `${count} ${count === 1 ? "review" : "reviews"}`;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}
