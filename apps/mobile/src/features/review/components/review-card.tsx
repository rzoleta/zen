import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { BackHandler, Pressable, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { audioAssets } from "@/assets/deck/audio-assets";
import {
  Button,
  FuriganaText,
  JapaneseText,
  Separator,
  Text,
} from "@/components/ui";
import type { Word } from "@/db/schema";
import type { BinaryGrade } from "@/domain/study";
import {
  gradeAppearance,
  GradeActions,
} from "@/features/review/components/grade-actions";
import {
  type KanjiSelection,
  ReviewWord,
  wordTextStyle,
} from "@/features/review/components/review-word";
import type { CardContent, JapaneseFont } from "@/hooks/use-settings";
import { useTheme } from "@/hooks/use-theme";

interface ReviewCardProps {
  word: Word;
  font: JapaneseFont;
  autoplay: boolean;
  autoplaySentence: boolean;
  wordAudio: boolean;
  highlightWord: boolean;
  front: CardContent;
  back: CardContent;
  onGrade: (grade: BinaryGrade) => void;
  onUndo: () => void;
  onFlip: () => void;
}

const faceClassName =
  "absolute inset-0 rounded-3xl border border-border bg-card p-7";
const sentenceTextStyle = { fontSize: 28, lineHeight: 44 };
const swipeIntentThreshold = 20;
const gradingThreshold = 85;
const sentenceAutoplayDelayMs = 400;

export function ReviewCard({
  word,
  font,
  autoplay,
  autoplaySentence,
  wordAudio,
  highlightWord,
  front,
  back,
  onGrade,
  onUndo,
  onFlip,
}: ReviewCardProps) {
  const [revealed, setRevealed] = useState(false);
  const [kanji, setKanji] = useState<KanjiSelection | null>(null);
  const [swipeIntent, setSwipeIntent] = useState<BinaryGrade | null>(null);
  const theme = useTheme();
  const rotation = useSharedValue(0);
  const isFlipped = useSharedValue(0);
  const isGrading = useSharedValue(0);
  const hasReachedGradingThreshold = useSharedValue(0);
  const swipeIntentValue = useSharedValue(0);
  const offsetY = useSharedValue(0);
  const wordSource = word.wordAudio ? audioAssets[word.wordAudio] : undefined;
  const sentenceSource = word.sentenceAudio
    ? audioAssets[word.sentenceAudio]
    : undefined;
  const wordPlayer = useAudioPlayer(wordSource);
  const sentencePlayer = useAudioPlayer(sentenceSource);
  const [sentenceQueued, setSentenceQueued] = useState(false);
  useEffect(() => {
    if (!kanji) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setKanji(null);
        return true;
      },
    );
    return () => subscription.remove();
  }, [kanji]);
  const playWord = () => {
    void wordPlayer.seekTo(0);
    wordPlayer.play();
  };
  const playSentence = () => {
    void sentencePlayer.seekTo(0);
    sentencePlayer.play();
  };
  useEffect(() => {
    if (!sentenceQueued) return;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const subscription = wordPlayer.addListener(
      "playbackStatusUpdate",
      (status) => {
        if (status.didJustFinish && !timeout) {
          timeout = setTimeout(() => {
            setSentenceQueued(false);
            void sentencePlayer.seekTo(0);
            sentencePlayer.play();
          }, sentenceAutoplayDelayMs);
        }
      },
    );
    return () => {
      subscription.remove();
      clearTimeout(timeout);
    };
  }, [sentenceQueued, wordPlayer, sentencePlayer]);
  const frontGradeAppearance = swipeIntent
    ? gradeAppearance[swipeIntent]
    : null;
  const showAnswer = () => {
    if (isFlipped.value === 1) return;
    isFlipped.value = 1;
    rotation.value = withTiming(180, { duration: 430 });
    setRevealed(true);
    void Haptics.selectionAsync();
    if (wordAudio) {
      const shouldPlaySentence =
        autoplaySentence && back !== "word" && !!sentenceSource;
      if (autoplay && wordSource) {
        setSentenceQueued(shouldPlaySentence);
        playWord();
      } else if (shouldPlaySentence) {
        playSentence();
      }
    }
    onFlip();
  };
  const updateSwipeIntent = (intent: BinaryGrade | null) => {
    setSwipeIntent(intent);
  };
  const playSwipeThresholdHaptic = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };
  const gradeWithAnimation = (
    answer: BinaryGrade,
    withButtonHaptic = false,
  ) => {
    if (isGrading.value === 1) return;
    isGrading.value = 1;
    if (withButtonHaptic) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    offsetY.value = withTiming(
      answer === "pass" ? -700 : 700,
      {
        duration: 210,
      },
      (finished) => {
        if (finished) {
          scheduleOnRN(onGrade, answer);
        } else {
          isGrading.value = 0;
        }
      },
    );
  };
  const tap = Gesture.Tap().onEnd(() => {
    if (isFlipped.value === 0) {
      scheduleOnRN(showAnswer);
    }
  });
  const pan = Gesture.Pan()
    .onUpdate((event) => {
      if (isGrading.value === 0) {
        offsetY.value = event.translationY;
        const nextIntentValue =
          event.translationY < -swipeIntentThreshold
            ? -1
            : event.translationY > swipeIntentThreshold
              ? 1
              : 0;
        if (nextIntentValue !== swipeIntentValue.value) {
          swipeIntentValue.value = nextIntentValue;
          scheduleOnRN(
            updateSwipeIntent,
            nextIntentValue === -1
              ? "pass"
              : nextIntentValue === 1
                ? "fail"
                : null,
          );
        }
        const reachedGradingThreshold =
          Math.abs(event.translationY) >= gradingThreshold;
        if (reachedGradingThreshold && hasReachedGradingThreshold.value === 0) {
          hasReachedGradingThreshold.value = 1;
          scheduleOnRN(playSwipeThresholdHaptic);
        } else if (
          !reachedGradingThreshold &&
          hasReachedGradingThreshold.value === 1
        ) {
          hasReachedGradingThreshold.value = 0;
        }
      }
    })
    .onEnd((event) => {
      if (isGrading.value === 1) return;
      const horizontalUndo =
        event.translationX > 85 &&
        Math.abs(event.translationX) > Math.abs(event.translationY);
      if (horizontalUndo) {
        hasReachedGradingThreshold.value = 0;
        if (swipeIntentValue.value !== 0) {
          swipeIntentValue.value = 0;
          scheduleOnRN(updateSwipeIntent, null);
        }
        offsetY.value = withSpring(0);
        scheduleOnRN(onUndo);
        return;
      }
      if (Math.abs(event.translationY) > gradingThreshold) {
        const answer = event.translationY < 0 ? "pass" : "fail";
        const answerIntentValue = answer === "pass" ? -1 : 1;
        if (swipeIntentValue.value !== answerIntentValue) {
          swipeIntentValue.value = answerIntentValue;
          scheduleOnRN(updateSwipeIntent, answer);
        }
        isGrading.value = 1;
        offsetY.value = withTiming(
          event.translationY < 0 ? -700 : 700,
          {
            duration: 210,
          },
          (finished) => {
            if (finished) {
              scheduleOnRN(onGrade, answer);
            } else {
              isGrading.value = 0;
            }
          },
        );
        return;
      }
      if (swipeIntentValue.value !== 0) {
        swipeIntentValue.value = 0;
        scheduleOnRN(updateSwipeIntent, null);
      }
      hasReachedGradingThreshold.value = 0;
      offsetY.value = withSpring(0);
    })
    .onFinalize((_event, success) => {
      if (!success) {
        hasReachedGradingThreshold.value = 0;
        if (swipeIntentValue.value !== 0) {
          swipeIntentValue.value = 0;
          scheduleOnRN(updateSwipeIntent, null);
        }
      }
    });
  const frontStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1100 },
      { translateY: offsetY.value },
      { rotateY: `${rotation.value}deg` },
    ],
    opacity: interpolate(rotation.value, [89, 90], [1, 0]),
  }));
  const backStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1100 },
      { translateY: offsetY.value },
      { rotateY: `${rotation.value + 180}deg` },
    ],
    opacity: interpolate(rotation.value, [89, 90], [0, 1]),
  }));
  return (
    <View
      className="w-full max-w-xl flex-1 gap-3.5 self-center"
      onTouchStart={() => setKanji(null)}
    >
      <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
        <Animated.View className="flex-1">
          <Animated.View
            className={`${faceClassName} items-center justify-between`}
            pointerEvents={revealed ? "none" : "auto"}
            style={[{ backfaceVisibility: "hidden" }, frontStyle]}
          >
            <View className="flex-1 items-center justify-center gap-8">
              {front !== "sentence" ? (
                <JapaneseText
                  font={font}
                  className="text-center"
                  style={wordTextStyle}
                >
                  {word.word}
                </JapaneseText>
              ) : null}
              {front !== "word" ? (
                <HighlightedSentence
                  word={word}
                  font={font}
                  highlight={highlightWord}
                />
              ) : null}
            </View>
          </Animated.View>
          <Animated.View
            className={faceClassName}
            pointerEvents={revealed ? "auto" : "none"}
            style={[{ backfaceVisibility: "hidden" }, backStyle]}
          >
            {back !== "sentence" ? (
              <View className="flex-1 items-center justify-center gap-2">
                <ReviewWord
                  text={word.wordFurigana}
                  font={font}
                  selection={kanji}
                  onSelect={setKanji}
                />
                <Text muted className="text-center text-2xl">
                  {word.meaning}
                </Text>
                {wordAudio ? (
                  <AudioButton
                    disabled={!wordSource}
                    onPress={() => {
                      setSentenceQueued(false);
                      playWord();
                    }}
                  />
                ) : null}
              </View>
            ) : null}
            {back === "word_sentence" ? <Separator /> : null}
            {back !== "word" ? (
              <View className="flex-1 items-center justify-center gap-2">
                <FuriganaText
                  text={word.sentenceFurigana}
                  highlightRange={
                    highlightWord
                      ? {
                          start: word.sentenceTargetStart,
                          length: word.sentenceTargetLength,
                        }
                      : undefined
                  }
                  font={font}
                  fontSize={sentenceTextStyle.fontSize}
                  lineHeight={sentenceTextStyle.lineHeight}
                  align="center"
                />
                <Text muted className="text-center text-2xl">
                  {word.sentenceMeaning}
                </Text>
                {wordAudio ? (
                  <AudioButton
                    disabled={!sentenceSource}
                    onPress={() => {
                      setSentenceQueued(false);
                      playSentence();
                    }}
                  />
                ) : null}
              </View>
            ) : null}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
      {revealed ? (
        <GradeActions
          swipeIntent={swipeIntent}
          textColor={theme.text}
          onGrade={(grade) => gradeWithAnimation(grade, true)}
        />
      ) : (
        <Button
          label={frontGradeAppearance?.label ?? "Show answer"}
          size="lg"
          variant={frontGradeAppearance ? "destructive" : "secondary"}
          haptic={false}
          style={
            frontGradeAppearance
              ? { backgroundColor: frontGradeAppearance.color }
              : undefined
          }
          icon={
            frontGradeAppearance ? (
              <SymbolView
                name={frontGradeAppearance.icon}
                tintColor="#ffffff"
                size={16}
              />
            ) : undefined
          }
          onPress={showAnswer}
        />
      )}
    </View>
  );
}

function HighlightedSentence({
  word,
  font,
  highlight,
}: {
  word: Word;
  font: JapaneseFont;
  highlight: boolean;
}) {
  if (!highlight) {
    return (
      <JapaneseText
        font={font}
        className="text-center"
        style={sentenceTextStyle}
      >
        {word.sentence}
      </JapaneseText>
    );
  }
  const before = word.sentence.slice(0, word.sentenceTargetStart);
  const target = word.sentence.slice(
    word.sentenceTargetStart,
    word.sentenceTargetStart + word.sentenceTargetLength,
  );
  const after = word.sentence.slice(
    word.sentenceTargetStart + word.sentenceTargetLength,
  );
  return (
    <JapaneseText
      font={font}
      className="text-center text-muted-foreground"
      style={sentenceTextStyle}
    >
      <JapaneseText
        font={font}
        className="text-muted-foreground opacity-80"
        style={sentenceTextStyle}
      >
        {before}
      </JapaneseText>
      <JapaneseText
        font={font}
        className="text-foreground"
        style={sentenceTextStyle}
      >
        {target}
      </JapaneseText>
      <JapaneseText
        font={font}
        className="text-muted-foreground opacity-80"
        style={sentenceTextStyle}
      >
        {after}
      </JapaneseText>
    </JapaneseText>
  );
}

function AudioButton({
  disabled,
  onPress,
}: {
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityLabel={disabled ? "Audio unavailable" : "Play audio"}
      disabled={disabled}
      onPress={onPress}
      className={`h-11 w-11 items-center justify-center rounded-full bg-secondary active:opacity-60 ${
        disabled ? "opacity-30" : ""
      }`}
    >
      <SymbolView
        name={{
          ios: "speaker.wave.2.fill",
          android: "volume_up",
          web: "volume_up",
        }}
        tintColor={theme.text}
        size={17}
      />
    </Pressable>
  );
}
