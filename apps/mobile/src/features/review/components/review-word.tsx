import { useRef, useState } from "react";
import {
  Modal,
  Pressable,
  View,
  type StyleProp,
  type TextStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import dictionary from "@/assets/kanji-meanings.json";
import { FuriganaText, JapaneseText, Text } from "@/components/ui";
import type { JapaneseFont } from "@/hooks/use-settings";

const meanings: Record<string, string | undefined> = dictionary.meanings;
export const wordTextStyle = { fontSize: 60, lineHeight: 80 };

export function ReviewWord({
  text,
  font,
}: {
  text: string;
  font: JapaneseFont;
}) {
  const word = useRef<View>(null);
  const insets = useSafeAreaInsets();
  const [selection, setSelection] = useState<{
    position: number;
    meaning: string;
    wordTop: number;
  } | null>(null);
  const dismiss = () => setSelection(null);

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
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={character}
              accessibilityHint="Show kanji meanings"
              className={`rounded-xl active:bg-secondary ${selection?.position === position ? "bg-secondary" : ""}`}
              onPress={() => {
                word.current?.measureInWindow((_, wordTop) => {
                  setSelection({ position, meaning, wordTop });
                });
              }}
            >
              <JapaneseText style={style}>{character}</JapaneseText>
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <View ref={word} className="self-stretch" collapsable={false}>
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
        <Modal transparent animationType="fade" onRequestClose={dismiss}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={selection.meaning}
            accessibilityHint="Dismiss"
            onPress={dismiss}
            className="flex-1 px-5"
          >
            <View
              className="items-center justify-end"
              style={{
                minHeight: selection.wordTop - 8,
                paddingTop: insets.top + 8,
              }}
            >
              <View className="max-w-xs rounded-xl bg-primary px-4 py-3 shadow-lg">
                <Text native className="text-center text-primary-foreground">
                  {selection.meaning}
                </Text>
              </View>
            </View>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}
