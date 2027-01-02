import {
  HStack,
  RoundedRectangle,
  Spacer,
  Text,
  VStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityElement,
  accessibilityLabel,
  aspectRatio,
  containerBackground,
  font,
  lineLimit,
  minimumScaleFactor,
  opacity,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

type ReviewActivityProps = {
  levels: string;
  count: number;
};

function ReviewActivity(
  { levels = "", count = 0 }: ReviewActivityProps,
  { widgetFamily, colorScheme }: WidgetEnvironment,
) {
  "widget";

  const medium = widgetFamily === "systemMedium";
  const columns = medium ? 21 : 9;
  const dark = colorScheme === "dark";
  const label = `${count} ${count === 1 ? "review" : "reviews"} today`;
  // Keep the current week aligned with previous weeks, leaving future days clear.
  const end = Math.ceil(levels.length / 7) * 7;
  const start = end - columns * 7;
  const empty = dark ? 0.16 : 0.08;

  return (
    <VStack
      alignment="leading"
      spacing={8}
      modifiers={[
        containerBackground(dark ? "#090909" : "#ffffff", "widget"),
        widgetURL("zen://progress"),
        accessibilityElement(),
        accessibilityLabel(`Review activity, ${label}`),
      ]}
    >
      <HStack
        spacing={4}
        modifiers={[
          font({ size: 13, weight: "semibold" }),
          lineLimit(1),
          minimumScaleFactor(0.75),
        ]}
      >
        {medium && <Text>Review activity</Text>}
        {medium && <Spacer />}
        <Text modifiers={[opacity(medium ? 0.65 : 1)]}>{label}</Text>
      </HStack>
      <HStack spacing={3}>
        {Array.from({ length: columns }, (_, week) => (
          <VStack key={week} spacing={3}>
            {Array.from({ length: 7 }, (_, day) => {
              const index = start + week * 7 + day;
              const level = Number(levels[index] ?? 0);
              const shade = empty + (1 - empty) * (level / 5);
              return (
                <RoundedRectangle
                  key={day}
                  cornerRadius={3}
                  modifiers={[
                    aspectRatio({ ratio: 1, contentMode: "fit" }),
                    opacity(index >= levels.length ? 0 : shade),
                  ]}
                />
              );
            })}
          </VStack>
        ))}
      </HStack>
    </VStack>
  );
}

export const reviewActivityWidget = createWidget(
  "ReviewActivity",
  ReviewActivity,
);
