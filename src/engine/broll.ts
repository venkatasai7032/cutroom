/**
 * Auto B-roll, end to end: find the pauses in the talking video, pick the
 * editor's own unused media, and lay the cutaways over the overlay track as a
 * single undoable step. Nothing is cut, nothing leaves the device.
 */
import { dbToGain } from "../lib/audio";
import { planBroll, type BrollAsset, type BrollGap } from "../lib/broll";
import { getAudioBuffer } from "../lib/peaks";
import { silentRuns } from "../lib/silenceRuns";
import { outputLocalAtSource } from "../lib/speed";
import { segDur } from "../lib/timeline";
import {
  useEditorStore,
  type Clip,
  type OverlayAsset,
} from "../store/editorStore";

export type AutoBrollOptions = {
  /** Level below which speech counts as silence, in dBFS. */
  thresholdDb: number;
  /** Shortest pause worth covering, in seconds. */
  minGap: number;
  /** Longest a single cutaway may run, in seconds. */
  maxLen: number;
  onStatus?: (message: string) => void;
};

export type AutoBrollResult = {
  placed: number;
  /** Pauses found in the timeline. */
  gaps: number;
  /** Distinct pieces of media used. */
  assets: number;
  skipped: number;
};

export async function autoBroll(opts: AutoBrollOptions): Promise<AutoBrollResult> {
  const st = useEditorStore.getState();
  if (st.timeline.length === 0) {
    throw new Error("Add a talking video to the timeline first.");
  }

  // 1. Media that is not on screen anywhere yet: overlay assets nobody used,
  //    plus library clips the timeline does not touch.
  const usedAssets = new Set(st.overlays.map((o) => o.assetId));
  const onTimeline = new Set(st.timeline.map((s) => s.clipId));
  const spareAssets = st.overlayAssets.filter((a) => !usedAssets.has(a.id));
  const spareClips = st.clips.filter((c) => !onTimeline.has(c.id));
  const assets: BrollAsset[] = [
    ...spareAssets.map((a) => ({ id: a.id, kind: a.kind, duration: a.duration })),
    ...spareClips.map((c) => ({
      id: c.id,
      kind: "video" as const,
      duration: c.duration,
    })),
  ];
  if (assets.length === 0) {
    throw new Error(
      "There is no spare media yet: import another clip, or add images with “Add image”."
    );
  }

  // 2. Find the pauses, per clip (decoded once), then move them onto the
  //    timeline's own clock.
  const clipById = new Map(st.clips.map((c) => [c.id, c]));
  const buffers = new Map<string, AudioBuffer | null>();
  const ids = [...onTimeline];
  let done = 0;
  for (const id of ids) {
    const clip = clipById.get(id);
    opts.onStatus?.(`Listening ${++done}/${ids.length}`);
    buffers.set(id, clip?.url ? await getAudioBuffer(clip.url) : null);
  }

  const threshold = dbToGain(opts.thresholdDb);
  const gaps: BrollGap[] = [];
  let at = 0;
  for (const seg of st.timeline) {
    const out = segDur(seg);
    const buf = buffers.get(seg.clipId);
    if (buf) {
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
        minSilence: opts.minGap,
      });
      for (const run of runs) {
        const from = at + outputLocalAtSource(seg, run.start);
        const to = at + outputLocalAtSource(seg, run.end);
        if (to - from > 0) gaps.push({ start: from, end: to });
      }
    }
    at += out;
  }

  if (gaps.length === 0) {
    throw new Error(
      "No usable pauses found — try a higher silence threshold or a shorter minimum gap."
    );
  }

  // 3. Place the cutaways.
  opts.onStatus?.(`Placing ${gaps.length} pauses…`);
  const plan = planBroll({
    gaps,
    assets,
    // Anything already on the overlay track keeps its moment.
    busy: st.overlays.map((o) => ({ start: o.start, end: o.start + o.duration })),
    minGap: opts.minGap,
    maxLen: opts.maxLen,
    makeId: () => crypto.randomUUID(),
  });
  if (plan.items.length === 0) {
    return { placed: 0, gaps: gaps.length, assets: 0, skipped: plan.skipped };
  }

  // A spare library clip becomes an overlay asset that shares its id, so the
  // media is never copied and persists with the project.
  const clipAsset = (id: string): OverlayAsset | null => {
    const clip = clipById.get(id) as Clip | undefined;
    if (!clip) return null;
    return {
      id: clip.id,
      name: clip.name,
      url: clip.url,
      kind: "video",
      width: clip.width,
      height: clip.height,
      duration: clip.duration,
    };
  };
  const newAssets: OverlayAsset[] = [];
  for (const usedId of plan.usedAssets) {
    if (st.overlayAssets.some((a) => a.id === usedId)) continue;
    const asset = clipAsset(usedId);
    if (asset) newAssets.push(asset);
  }

  useEditorStore.getState().addBroll(plan.items, newAssets);
  return {
    placed: plan.items.length,
    gaps: gaps.length,
    assets: plan.usedAssets.length,
    skipped: plan.skipped,
  };
}
