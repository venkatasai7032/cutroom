/**
 * Speed up the pauses. Same analysis as "auto cut silence", but nothing is
 * removed: every segment gets a speed ramp that races through the gaps and
 * returns to normal speed the moment the talking starts again. One undo step.
 */
import { dbToGain } from "../lib/audio";
import { getAudioBuffer } from "../lib/peaks";
import { MIN_RAMP_GAP, pauseRampKeys, rampedDuration } from "../lib/pauseRamp";
import { silentRuns } from "../lib/silenceRuns";
import { segDur } from "../lib/timeline";
import { useEditorStore, type Segment } from "../store/editorStore";

export type CompressOptions = {
  /** Level below which a window counts as silence, in dBFS. */
  thresholdDb: number;
  /** Shortest gap that gets speed up, in seconds. */
  minSilence: number;
  /** Speed inside the gaps (e.g. 4 = 4×). */
  fast: number;
  onStatus?: (message: string) => void;
};

export type CompressResult = {
  /** Timeline length before and after, in seconds. */
  before: number;
  after: number;
  /** Seconds saved. */
  saved: number;
  /** Segments that got a pause ramp. */
  ramped: number;
  /** Gaps that were found across the ramp. */
  gaps: number;
  /** Segments left alone because they were already ramped. */
  skipped: number;
};

export async function compressPauses(
  opts: CompressOptions
): Promise<CompressResult> {
  const st = useEditorStore.getState();
  if (st.timeline.length === 0) {
    throw new Error("Add a video with audio to the timeline first.");
  }
  const clipById = new Map(st.clips.map((c) => [c.id, c]));
  const buffers = new Map<string, AudioBuffer | null>();
  const ids = [...new Set(st.timeline.map((s) => s.clipId))];
  let done = 0;
  for (const id of ids) {
    const clip = clipById.get(id);
    opts.onStatus?.(`Analysing audio ${++done}/${ids.length}`);
    buffers.set(id, clip?.url ? await getAudioBuffer(clip.url) : null);
  }
  if ([...buffers.values()].every((b) => !b)) {
    throw new Error(
      "Could not read the audio track. This needs a video with sound."
    );
  }

  const threshold = dbToGain(opts.thresholdDb);
  const before = st.timeline.reduce((a, seg) => a + segDur(seg), 0);
  const updates: { id: string; keys: NonNullable<Segment["speedKeys"]> }[] = [];
  let after = 0;
  let gaps = 0;
  let skipped = 0;

  for (const seg of st.timeline) {
    const buf = buffers.get(seg.clipId);
    // An authored ramp is never overwritten silently.
    if (!buf || seg.speedKeys?.length) {
      if (seg.speedKeys?.length) skipped++;
      after += segDur(seg);
      continue;
    }
    const channels: Float32Array[] = [];
    for (let c = 0; c < buf.numberOfChannels; c++) {
      channels.push(buf.getChannelData(c));
    }
    const runs = silentRuns({
      channels,
      sampleRate: buf.sampleRate,
      from: seg.start,
      to: seg.end,
      threshold,
      minSilence: opts.minSilence,
    });
    const keys = pauseRampKeys({
      start: seg.start,
      end: seg.end,
      runs,
      base: seg.speed ?? 1,
      fast: opts.fast,
    });
    if (!keys) {
      after += segDur(seg);
      continue;
    }
    updates.push({ id: seg.id, keys });
    gaps += runs.filter((r) => r.end - r.start >= MIN_RAMP_GAP).length;
    after += rampedDuration(seg.start, seg.end, keys, seg.speed ?? 1);
  }

  if (updates.length === 0) {
    return {
      before,
      after: before,
      saved: 0,
      ramped: 0,
      gaps,
      skipped,
    };
  }

  opts.onStatus?.(`Writing ${updates.length} speed ramps…`);
  useEditorStore.getState().speedRamps(updates);
  return {
    before,
    after,
    saved: Math.max(0, before - after),
    ramped: updates.length,
    gaps,
    skipped,
  };
}
