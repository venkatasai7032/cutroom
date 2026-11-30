"use client";

/**
 * Multicam angle switching.
 *
 * Angles are the same recording from different cameras. Each one is aligned to
 * the master by comparing loudness envelopes (the offline audio sync), so
 * switching an angle keeps the picture in sync: we split at the playhead and
 * repoint the following segment at the chosen clip, translating its source
 * range into that angle's time base.
 */
import { offsetBetween } from "./syncAudio";
import { segDur } from "../lib/timeline";
import { angleIndexOf, mapRange } from "../lib/multicam";
import { useEditorStore } from "../store/editorStore";
import { useMulticamStore, type MulticamAngle } from "../store/multicamStore";

export async function buildAngles(
  masterClipId: string,
  otherClipIds: string[],
  onStatus?: (msg: string) => void
): Promise<MulticamAngle[]> {
  const st = useEditorStore.getState();
  const master = st.clips.find((c) => c.id === masterClipId);
  if (!master) throw new Error("Pick a master clip first.");
  const angles: MulticamAngle[] = [
    { clipId: master.id, label: master.name, offset: 0, score: 1 },
  ];
  for (const id of otherClipIds) {
    if (id === masterClipId) continue;
    const clip = st.clips.find((c) => c.id === id);
    if (!clip) continue;
    onStatus?.(`Listening to “${clip.name}”…`);
    const match = await offsetBetween(master.url, clip.url);
    angles.push({
      clipId: clip.id,
      label: clip.name,
      offset: match?.offset ?? 0,
      score: match?.score ?? 0,
    });
  }
  return angles;
}

function outputStarts(timeline: { start: number; end: number; speed?: number }[]) {
  const out: number[] = [];
  let acc = 0;
  for (const seg of timeline) {
    out.push(acc);
    acc += segDur(seg as never);
  }
  return out;
}

export type SwitchResult = { ok: boolean; message: string; angleIndex?: number };

/** Cuts at the playhead and makes this angle the picture from here on. */
export function switchAngle(angleIndex: number): SwitchResult {
  const { angles } = useMulticamStore.getState();
  const angle = angles[angleIndex];
  if (!angle) return { ok: false, message: "Build the angles first." };
  const st = useEditorStore.getState();
  if (st.timeline.length === 0) return { ok: false, message: "The timeline is empty." };
  const clip = st.clips.find((c) => c.id === angle.clipId);
  if (!clip) return { ok: false, message: "That angle's clip is missing." };

  const before = st.timeline;
  st.splitAtPlayhead();
  const timeline = useEditorStore.getState().timeline;
  const starts = outputStarts(timeline);
  const t = useEditorStore.getState().playhead;
  let index = timeline.findIndex((seg, i) => {
    const dur = segDur(seg);
    return t >= (starts[i] ?? 0) - 1e-4 && t < (starts[i] ?? 0) + dur;
  });
  // Past the end (or exactly on a cut): use the last segment.
  if (index < 0) index = timeline.length - 1;
  const seg = timeline[index];
  if (!seg) return { ok: false, message: "Nothing to switch here." };

  if (seg.clipId === angle.clipId) {
    useMulticamStore.getState().setActive(angleIndex);
    return { ok: true, message: `Already on “${angle.label}”.`, angleIndex };
  }

  const fromIdx = angleIndexOf(seg.clipId, angles);
  const fromOffset = fromIdx >= 0 ? angles[fromIdx]!.offset : 0;
  const mapped = mapRange(seg.start, seg.end, fromOffset, angle.offset, clip.duration);
  if (!mapped) {
    return { ok: false, message: "That angle is too short to cover this cut." };
  }

  useEditorStore.getState().beginEdit();
  useEditorStore.getState().switchSegmentClip(seg.id, angle.clipId, mapped.start, mapped.end);
  useEditorStore.getState().selectSegment(seg.id);
  useMulticamStore.getState().setActive(angleIndex);
  void before;
  return {
    ok: true,
    message: `Cut to “${angle.label}”${angle.score > 0 ? ` · ${Math.round(angle.score * 100)}% match` : ""}.`,
    angleIndex,
  };
}
