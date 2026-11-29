"use client";

import { useEffect, useRef } from "react";
import { useEditorStore } from "../../store/editorStore";
import { fadeGain } from "../../lib/audio";

export default function AudioPlayback() {
  const els = useRef(new Map<string, HTMLAudioElement>());
  const isPlaying = useEditorStore((s) => s.isPlaying);

  useEffect(() => {
    const map = els.current;
    const stopAll = () => map.forEach((a) => a.pause());
    if (!isPlaying) {
      stopAll();
      return;
    }
    let raf = 0;
    const tick = () => {
      const st = useEditorStore.getState();
      for (const item of st.audio) {
        const clip = st.audioClips.find((c) => c.id === item.audioId);
        if (!clip) continue;
        let a = map.get(item.id);
        if (!a) {
          a = new Audio(clip.url);
          a.preload = "auto";
          map.set(item.id, a);
        }
        const within =
          st.playhead >= item.start && st.playhead < item.start + item.duration;
        if (within) {
          const want = item.offset + (st.playhead - item.start);
          a.volume = Math.max(
            0,
            Math.min(
              1,
              item.volume *
                fadeGain(
                  st.playhead - item.start,
                  item.duration,
                  item.fadeIn,
                  item.fadeOut
                )
            )
          );
          if (a.paused) {
            a.currentTime = want;
            a.play().catch(() => {});
          } else if (Math.abs(a.currentTime - want) > 0.35) {
            a.currentTime = want;
          }
        } else if (!a.paused) {
          a.pause();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      stopAll();
    };
  }, [isPlaying]);

  return null;
}