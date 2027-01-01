import type { AudioPlayer } from "expo-audio";
import { useLayoutEffect, useRef } from "react";

const sentenceAutoplayDelayMs = 400;

type PlayAudio = (source?: number, sentence?: number) => void;

export function useReviewAudio(player: AudioPlayer): PlayAudio {
  const play = useRef<PlayAudio | null>(null);

  useLayoutEffect(() => {
    let subscription: { remove(): void } | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let started = false;

    function cancelSentence() {
      subscription?.remove();
      subscription = undefined;
      clearTimeout(timer);
    }

    function playClip(source?: number, sentence?: number) {
      if (!source) return;
      cancelSentence();
      try {
        // Replacing the clip starts at zero without racing an async seek.
        player.replace(source);
        if (sentence) {
          subscription = player.addListener(
            "playbackStatusUpdate",
            (status) => {
              if (!status.didJustFinish) return;
              cancelSentence();
              timer = setTimeout(
                () => playClip(sentence),
                sentenceAutoplayDelayMs,
              );
            },
          );
        }
        player.play();
        started = true;
      } catch (error) {
        cancelSentence();
        console.warn("Could not play review audio", error);
      }
    }

    play.current = playClip;
    return () => {
      // Invalidate queued gesture callbacks before the next card takes over.
      play.current = null;
      cancelSentence();
      if (started) player.pause();
    };
  }, [player]);

  return (source, sentence) => play.current?.(source, sentence);
}
