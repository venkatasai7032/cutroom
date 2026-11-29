import { getAudioBuffer } from "../lib/peaks";
import { dbToGain, peakOf } from "../lib/audio";
import { useEditorStore, type Segment } from "../store/editorStore";
import { segDur } from "../lib/timeline";

export type SilenceOptions = {
  /** Level below which a window counts as silence, in dBFS. */
  thresholdDb: number;
  /** Shortest silent run that gets cut, in seconds. */
  minSilence: number;
  /** Audio kept around speech, in seconds. */
  padding: number;
  onStatus?: (message: string) => void;
};

export type SilenceResult = {
  removed: number;
  before: number;
  after: number;
  pieces: number;
};

const uid = () => crypto.randomUUID();
const WINDOW = 0.02;

/**
 * Auto cut silence: analyses the audio of every clip on the timeline and keeps
 * only the parts where somebody is actually talking. Similar to CapCut's
 * "remove silence" but it also preserves looks, speed and transitions.
 */
export async function removeSilences(
  opts: SilenceOptions
): Promise<SilenceResult> {
  const st = useEditorStore.getState();
  if (st.timeline.length === 0) {
    throw new Error("Add a video with audio to the timeline first.");
  }

  const clipById = new Map(st.clips.map((c) => [c.id, c]));
  const buffers = new Map<string, AudioBuffer | null>();
  const ids = new Set(st.timeline.map((s) => s.clipId));
  let done = 0;
  for (const id of ids) {
    const clip = clipById.get(id);
    opts.onStatus?.(`Analysing audio ${++done}/${ids.size}`);
    buffers.set(id, clip ? await getAudioBuffer(clip.url) : null);
  }
  if ([...buffers.values()].every((b) => !b)) {
    throw new Error(
      "Could not read the audio track. Silence removal needs a video with sound."
    );
  }

  const threshold = dbToGain(opts.thresholdDb);
  const timeline: Segment[] = [];
  let before = 0;
  let after = 0;

  for (const seg of st.timeline) {
    const speed = seg.speed ?? 1;
    const srcDur = seg.end - seg.start;
    before += segDur(seg);

    const buf = buffers.get(seg.clipId);
    if (!buf) {
      timeline.push(seg);
      after += segDur(seg);
      continue;
    }

    const sr = buf.sampleRate;
    const channels: Float32Array[] = [];
    for (let c = 0; c < buf.numberOfChannels; c++) {
      channels.push(buf.getChannelData(c));
    }
    const win = Math.max(1, Math.round(WINDOW * sr));
    const total = Math.floor(srcDur * sr);

    // 1. Walk through the clip and find silent runs.
    const runs: { start: number; end: number }[] = [];
    let silentStart = -1;
    for (let i = 0; i < total; i += win) {
      const from = Math.floor(seg.start * sr) + i;
      let silent = false;
      if (from < channels[0].length - 1) {
        let peak = 0;
        for (const data of channels) {
          const p = peakOf(data, from, Math.min(data.length, from + win));
          if (p > peak) peak = p;
        }
        silent = peak < threshold;
      }
      if (silent && silentStart < 0) silentStart = i;
      if (!silent && silentStart >= 0) {
        const len = (i - silentStart) / sr;
        if (len >= opts.minSilence) {
          runs.push({
            start: seg.start + silentStart / sr,
            end: seg.start + i / sr,
          });
        }
        silentStart = -1;
      }
    }
    if (silentStart >= 0) {
      const len = (total - silentStart) / sr;
      if (len >= opts.minSilence) {
        runs.push({
          start: seg.start + silentStart / sr,
          end: seg.start + total / sr,
        });
      }
    }

    // 2. Invert the silent runs into the ranges we keep.
    const keep: { start: number; end: number }[] = [];
    let cursor = seg.start;
    for (const r of runs) {
      const cutFrom = r.start + opts.padding;
      const cutTo = r.end - opts.padding;
      if (cutTo - cutFrom < 0.04) continue;
      if (cutFrom - cursor > 0.05) keep.push({ start: cursor, end: cutFrom });
      cursor = cutTo;
    }
    if (seg.end - cursor > 0.05) keep.push({ start: cursor, end: seg.end });
    if (keep.length === 0) continue;

    keep.forEach((k, i) => {
      const isFirst = i === 0;
      const isLast = i === keep.length - 1;
      const baseXf = seg.xf
        ? {
            scale: seg.xf.scale,
            x: seg.xf.x,
            y: seg.xf.y,
            rotation: seg.xf.rotation,
          }
        : undefined;
      timeline.push({
        ...seg,
        id: uid(),
        start: k.start,
        end: k.end,
        transition: isFirst ? seg.transition : undefined,
        xf: baseXf,
        // The ramp was authored for the full clip; pieces fall back to `speed`.
        speedKeys: undefined,
        fadeIn: isFirst ? seg.fadeIn : 0,
        fadeOut: isLast ? seg.fadeOut : 0,
      });
    });
    after += keep.reduce((a, k) => a + (k.end - k.start), 0) / speed;
  }

  const removed = Math.max(0, before - after);
  useEditorStore.getState().replaceTimeline(timeline);
  return { removed, before, after, pieces: timeline.length };
}
