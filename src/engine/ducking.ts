"use client";

import { useEditorStore } from "../store/editorStore";
import { segDur, totalDuration } from "../lib/timeline";
import type { Envelope } from "../lib/duck";

let cache: { key: string; env: Envelope } | null = null;

function signature() {
  return useEditorStore
    .getState()
    .timeline.map(
      (s) =>
        `${s.clipId}:${s.start.toFixed(2)}-${s.end.toFixed(2)}:${(
          s.speed ?? 1
        ).toFixed(2)}`
    )
    .join("|");
}

/**
 * Builds the speech envelope of the main track on-device (8 kHz mono RMS at
 * 20 frames per second) so music can duck under dialogue.
 */
export async function getSpeechEnvelope(): Promise<Envelope | null> {
  const key = signature();
  if (cache && cache.key === key) return cache.env;
  const { timeline, clips } = useEditorStore.getState();
  const total = totalDuration(timeline);
  if (timeline.length === 0 || total <= 0) return null;

  const ctx = new AudioContext({ sampleRate: 48000 });
  const decoded = new Map<string, AudioBuffer>();
  for (const id of new Set(timeline.map((s) => s.clipId))) {
    const clip = clips.find((c) => c.id === id);
    if (!clip) continue;
    try {
      const data = await (await fetch(clip.url)).arrayBuffer();
      decoded.set(id, await ctx.decodeAudioData(data));
    } catch {
      // clip without audio
    }
  }
  await ctx.close();
  if (decoded.size === 0) return null;

  const rate = 8000;
  const off = new OfflineAudioContext(1, Math.ceil(total * rate), rate);
  let at = 0;
  for (const seg of timeline) {
    const outDur = segDur(seg);
    const buf = decoded.get(seg.clipId);
    if (buf) {
      const src = off.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.max(
        0.0625,
        (seg.end - seg.start) / Math.max(0.001, outDur)
      );
      src.connect(off.destination);
      src.start(at, seg.start, seg.end - seg.start);
    }
    at += outDur;
  }
  const rendered = await off.startRendering();
  const data = rendered.getChannelData(0);

  const hop = 0.05;
  const frames = Math.max(1, Math.ceil(total / hop));
  const win = Math.max(1, Math.round(rate * hop));
  const values = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const from = i * win;
    const to = Math.min(from + win, data.length);
    let sum = 0;
    for (let j = from; j < to; j++) sum += data[j] * data[j];
    values[i] = Math.sqrt(sum / Math.max(1, to - from));
  }
  const env: Envelope = { values, hop };
  cache = { key, env };
  return env;
}
