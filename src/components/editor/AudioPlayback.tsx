"use client";

import { useEffect, useRef } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { fadeGain } from "../../lib/audio";
import { buildDuckCurve, duckAt } from "../../lib/duck";
import { gainAt } from "../../lib/volumeCurve";
import { getSpeechEnvelope } from "../../engine/ducking";

export default function AudioPlayback() {
  const els = useRef(new Map<string, HTMLAudioElement>());
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const duckMusic = useProjectStore((s) => s.duckMusic);
  const duckRef = useRef<{ curve: Float32Array; hop: number } | null>(null);

  useEffect(() => {
    if (!duckMusic) {
      duckRef.current = null;
      return;
    }
    let alive = true;
    getSpeechEnvelope()
      .then((env) => {
        if (alive && env) {
          duckRef.current = { curve: buildDuckCurve(env), hop: env.hop };
        }
      })
      .catch(() => {
        // ducking is optional
      });
    return () => {
      alive = false;
    };
  }, [duckMusic]);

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
        if (!clip || !clip.url) continue;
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
                gainAt(
                  item.volumeKeys,
                  item.duration > 0
                    ? (st.playhead - item.start) / item.duration
                    : 0,
                  1
                ) *
                fadeGain(
                  st.playhead - item.start,
                  item.duration,
                  item.fadeIn,
                  item.fadeOut
                ) *
                (duckRef.current
                  ? duckAt(
                      duckRef.current.curve,
                      duckRef.current.hop,
                      st.playhead
                    )
                  : 1)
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