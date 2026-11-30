"use client";

import { useEffect } from "react";
import { useEditorStore } from "../../store/editorStore";
import { segDur } from "../../lib/timeline";
import { audioWindow, needsMixer, sliceWindow } from "../../lib/jlCut";
import { masterWindow } from "../../lib/masterAudio";
import { curveSamples } from "../../lib/volumeCurve";
import { useProjectStore } from "../../store/projectStore";

/**
 * Plays a project whose sound is offset from its picture (J and L cuts).
 *
 * A <video> element can only play its own sound in sync with its own frames, so
 * as soon as one segment asks for an early or late join the soundtrack is mixed
 * with Web Audio instead: every segment is scheduled on the audio clock from
 * its own window, which is what makes the overlap audible. Nothing is muted
 * when no overlap exists, so plain projects keep using the video's own audio.
 */
export default function AudioMixPlayback() {
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const overlaps = useEditorStore((s) => needsMixer(s.timeline));
  const master = useProjectStore((s) => s.masterAudio);
  const mixerOn = overlaps || master !== null;

  useEffect(() => {
    if (!isPlaying || !mixerOn) return;
    let alive = true;
    const ctx = new AudioContext();
    const cache = new Map<string, AudioBuffer | null>();
    const playing: AudioBufferSourceNode[] = [];
    let generation = 0;
    let expected = 0;
    let startedAt = 0;

    const decode = async (url: string) => {
      if (cache.has(url)) return cache.get(url) ?? null;
      let buf: AudioBuffer | null = null;
      try {
        buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      } catch {
        buf = null;
      }
      cache.set(url, buf);
      return buf;
    };

    const schedule = async () => {
      const mine = ++generation;
      for (const node of playing) {
        try {
          node.stop();
        } catch {
          // already finished
        }
      }
      playing.length = 0;
      const st = useEditorStore.getState();
      const from = st.playhead;
      expected = from;
      startedAt = performance.now();
      const starts: number[] = [];
      let acc = 0;
      for (const seg of st.timeline) {
        starts.push(acc);
        acc += segDur(seg);
      }
      const total = st.timeline.reduce((a, seg) => a + segDur(seg), 0);
      const when0 = ctx.currentTime + 0.05;

      // Multicam audio lock: one camera's sound runs under the whole cut.
      if (master) {
        const clip = st.clips.find((c) => c.id === master.clipId);
        const win = clip ? masterWindow(total, master.offset, clip.duration) : null;
        if (clip && win) {
          const buf = await decode(clip.url);
          if (!alive || mine !== generation) return;
          const slice = sliceWindow(
            {
              outStart: win.start,
              outEnd: win.start + win.duration,
              srcStart: win.srcStart,
              srcEnd: win.srcStart + win.duration,
            },
            from,
            total
          );
          if (buf && slice) {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            const gain = ctx.createGain();
            gain.gain.value = 1;
            src.connect(gain);
            gain.connect(ctx.destination);
            const late = Math.max(0, from - slice.outStart);
            const when = when0 + Math.max(0, slice.outStart - from);
            src.start(when, Math.max(0, slice.srcStart + late), slice.duration - late);
            playing.push(src);
          }
        }
        return;
      }

      for (let i = 0; i < st.timeline.length; i++) {
        const seg = st.timeline[i];
        const clip = st.clips.find((c) => c.id === seg.clipId);
        if (!clip) continue;
        const w = audioWindow(seg, starts[i], clip.duration);
        if (!w) continue;
        // Average speed keeps ramped clips the right length on the mix clock.
        const rate = Math.max(
          0.0625,
          Math.min(16, (seg.end - seg.start) / Math.max(0.01, segDur(seg)))
        );
        const slice = sliceWindow(w, from, total, rate);
        if (!slice) continue;
        const buf = await decode(clip.url);
        if (!alive || mine !== generation) return;
        if (!buf) continue;
        const late = Math.max(0, from - slice.outStart);
        const dur = slice.duration - late;
        if (dur <= 0.01) continue;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate;
        const gain = ctx.createGain();
        const vol = Math.max(0, Math.min(1, seg.volume ?? 1));
        const when = when0 + Math.max(0, slice.outStart - from);
        if (seg.volumeKeys && seg.volumeKeys.length > 1) {
          const steps = Math.max(8, Math.min(256, Math.round(dur * 12)));
          gain.gain.setValueCurveAtTime(
            curveSamples(seg.volumeKeys, vol, steps),
            when,
            Math.max(0.02, dur)
          );
        } else {
          const fade = Math.min(0.04, dur / 2);
          gain.gain.setValueAtTime(0, when);
          gain.gain.linearRampToValueAtTime(vol, when + fade);
          gain.gain.setValueAtTime(vol, when + Math.max(fade, dur - fade));
          gain.gain.linearRampToValueAtTime(0, when + dur);
        }
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(when, Math.max(0, slice.srcStart + late * rate), dur);
        playing.push(src);
      }
    };

    void schedule();

    // If the viewer seeked, or the video clock ran away from the mix, resync.
    const watchdog = window.setInterval(() => {
      const st = useEditorStore.getState();
      if (!st.isPlaying) return;
      const elapsed = (performance.now() - startedAt) / 1000;
      if (Math.abs(st.playhead - (expected + elapsed)) > 0.35) void schedule();
    }, 250);

    return () => {
      alive = false;
      window.clearInterval(watchdog);
      for (const node of playing) {
        try {
          node.stop();
        } catch {
          // already finished
        }
      }
      void ctx.close();
    };
  }, [isPlaying, mixerOn, master]);

  return null;
}
