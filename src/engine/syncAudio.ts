"use client";

import { envelope, syncOffsetSeconds } from "../lib/sync";
import { useEditorStore, type Clip } from "../store/editorStore";

const RATE = 16000;
const HOP = 0.02;

/** Decodes a clip's audio into a mono 16 kHz buffer for comparison. */
export async function mono16k(url: string): Promise<Float32Array | null> {
  try {
    const data = await (await fetch(url)).arrayBuffer();
    const ctx = new AudioContext();
    const decoded = await ctx.decodeAudioData(data);
    const frames = Math.ceil(decoded.duration * RATE);
    const off = new OfflineAudioContext(1, Math.max(1, frames), RATE);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const rendered = await off.startRendering();
    await ctx.close();
    const out = new Float32Array(rendered.length);
    const ch = rendered.getChannelData(0);
    out.set(ch);
    return out;
  } catch {
    return null;
  }
}

export async function envelopeOf(clip: Clip): Promise<Float32Array | null> {
  const mono = await mono16k(clip.url);
  return mono ? envelope(mono, RATE, HOP) : null;
}

export type SyncResult = { offset: number; score: number; previous: string };

/**
 * Offset (seconds) in `other` that lines up with time 0 of `master`, by
 * comparing loudness envelopes. Null when the two do not share audio.
 */
export async function offsetBetween(
  masterUrl: string,
  otherUrl: string
): Promise<{ offset: number; score: number } | null> {
  const [a, b] = await Promise.all([envelopeOfUrl(masterUrl), envelopeOfUrl(otherUrl)]);
  if (!a || !b) return null;
  if (a.length < 20 || b.length < 20) return null;
  const maxLag = Math.min(100, Math.min(a.length, b.length) - 2);
  return syncOffsetSeconds(a, b, HOP, maxLag);
}

async function envelopeOfUrl(url: string): Promise<Float32Array | null> {
  const mono = await mono16k(url);
  return mono ? envelope(mono, RATE, HOP) : null;
}

/**
 * Aligns the segment's audio with the clip before it on the timeline: the
 * offset that best matches the two loudness envelopes is baked into the
 * segment's in / out points, which is what a multicam edit needs.
 */
export async function syncSegmentToPrevious(segId: string): Promise<SyncResult> {
  const st = useEditorStore.getState();
  const index = st.timeline.findIndex((s) => s.id === segId);
  if (index <= 0) throw new Error("Put this clip after the one you want to sync with.");
  const seg = st.timeline[index];
  const prev = st.timeline[index - 1];
  if (!seg || !prev) throw new Error("Select a clip on the timeline first.");
  const clip = st.clips.find((c) => c.id === seg.clipId);
  const prevClip = st.clips.find((c) => c.id === prev.clipId);
  if (!clip || !prevClip) throw new Error("One of the clips is missing.");
  if (clip.id === prevClip.id) throw new Error("Those are the same clip.");

  const [a, b] = await Promise.all([envelopeOf(prevClip), envelopeOf(clip)]);
  if (!a || !b) throw new Error("Could not read the audio from these clips.");
  if (a.length < 20 || b.length < 20) throw new Error("The clips are too short to sync.");

  const maxLag = Math.min(100, Math.min(a.length, b.length) - 2);
  const found = syncOffsetSeconds(a, b, HOP, maxLag);
  if (!found) throw new Error("No matching sound found — they may not share audio.");

  const offset = Math.max(-clip.duration, Math.min(clip.duration, found.offset));
  const dur = seg.end - seg.start;
  let start = seg.start + offset;
  if (start < 0) start = 0;
  if (start + dur > clip.duration) start = Math.max(0, clip.duration - dur);
  st.beginEdit();
  st.updateSegment(seg.id, { start, end: start + dur });
  return {
    offset: Math.round(offset * 1000) / 1000,
    score: Math.round(found.score * 100) / 100,
    previous: prevClip.name,
  };
}
