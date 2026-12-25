import { Pressable, View, type StyleProp, type TextStyle } from "react-native";

import dictionary from "@/assets/kanji-meanings.json";
import { FuriganaText, JapaneseText, Text } from "@/components/ui";
import type { JapaneseFont } from "@/hooks/use-settings";

const meanings: Record<string, string | undefined> = dictionary.meanings;
export const wordTextStyle = { fontSize: 60, lineHeight: 80 };

export type KanjiSelection = { position: number; meaning: string };

export function ReviewWord({
  text,
  font,
  selection,
  onSelect,
}: {
  text: string;
  font: JapaneseFont;
  selection: KanjiSelection | null;
  onSelect: (selection: KanjiSelection | null) => void;
}) {
  function renderBase(
    base: string,
    start: number,
    style: StyleProp<TextStyle>,
  ) {
    return (
      <View className="flex-row flex-wrap justify-center">
        {Array.from(base, (character, index) => {
          const meaning = meanings[character];
          const position = start + index;
          if (!meaning) {
            return (
              <JapaneseText key={index} style={style}>
                {character}
              </JapaneseText>
            );
          }
          const selected = selection?.position === position;
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={character}
              accessibilityState={{ selected }}
              accessibilityHint={
                selected ? "Hide kanji meanings" : "Show kanji meanings"
              }
              className={`rounded-xl active:bg-secondary ${selected ? "bg-secondary" : ""}`}
              onTouchStart={(event) => event.stopPropagation()}
              onPress={() => onSelect(selected ? null : { position, meaning })}
            >
              <JapaneseText style={style}>{character}</JapaneseText>
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <View className="self-stretch">
      <FuriganaText
        text={text}
        font={font}
        {...wordTextStyle}
        align="center"
        renderBase={
          Array.from(text).some((char) => meanings[char])
            ? renderBase
            : undefined
        }
      />
      {selection && (
        <View
          pointerEvents="none"
          className="absolute bottom-full mb-2 max-w-xs self-center rounded-xl bg-primary px-4 py-3 shadow-lg"
        >
          <Text
            native
            accessibilityLiveRegion="polite"
            className="text-center text-primary-foreground"
          >
            {selection.meaning}
          </Text>
        </View>
      )}
    </View>
  );
}
