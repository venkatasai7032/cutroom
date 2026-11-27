"use client";

import { useEffect, useRef } from "react";
import { useEditorStore } from "../../store/editorStore";
import { DUCK_GAIN, duckActiveAt, fadeMul, isVoiceName } from "../../lib/audio";
import { resolveGainAt } from "../../lib/gain";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function AudioPlayback() {
  const els = useRef(new Map<string, HTMLAudioElement>());
  const isPlaying = useEditorStore((s) => s.isPlaying);

  useEffect(() => {
    const map = els.current;
    const stopAll = () => {
      map.forEach((a) => a.pause());
      map.clear();
    };
    if (!isPlaying) {
      stopAll();
      return;
    }
    let raf = 0;
    const tick = () => {
      const st = useEditorStore.getState();
      if ((st.playRate ?? 1) < 0) {
        for (const a of map.values()) a.pause();
        raf = requestAnimationFrame(tick);
        return;
      }
      const clipName = (audioClipId: string) =>
        st.audioClips.find((c) => c.id === audioClipId)?.name;
      const duck =
        st.duck &&
        duckActiveAt(st.playhead, st.audio, (id) =>
          isVoiceName(clipName(id))
        );

      // Drop elements whose item was deleted while playing (ghost audio fix).
      for (const id of [...map.keys()]) {
        if (!st.audio.some((a) => a.id === id)) {
          map.get(id)?.pause();
          map.delete(id);
        }
      }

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
          const elapsed = st.playhead - item.start;
          const fade = fadeMul(
            elapsed,
            item.duration,
            item.fadeIn ?? 0,
            item.fadeOut ?? 0
          );
          const gainAuto = resolveGainAt(item.volumeKeys, elapsed);
          const voice = isVoiceName(clip.name);
          const want = item.offset + elapsed;
          a.volume = clamp(
            item.volume * st.master * fade * gainAuto *
              (duck && !voice ? DUCK_GAIN : 1),
            0,
            1
          );
          const shuttle = Math.min(4, Math.max(0.5, Math.abs(st.playRate ?? 1)));
          if (a.playbackRate !== shuttle) a.playbackRate = shuttle;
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
