"use client";

import { useEditorStore } from "../store/editorStore";
import { useProjectStore } from "../store/projectStore";
import { detectTimelineScenes } from "./scenes";
import { getSpeechEnvelope } from "./ducking";
import { planHighlight, speechSpans, type Span } from "../lib/highlight";
import { totalDuration } from "../lib/timeline";

export type AutoHighlightOptions = {
  /** Rough length of the reel in seconds. */
  target?: number;
  maxClips?: number;
  onStatus?: (message: string, progress?: number) => void;
};

export type AutoHighlightResult = {
  kept: number;
  removed: number;
  scenes: number;
};

/**
 * One-click highlight reel: finds scene changes, hears where people talk, keeps
 * the strongest scenes and cuts the rest. Everything runs on the device.
 */
export async function autoHighlight(
  opts: AutoHighlightOptions = {}
): Promise<AutoHighlightResult> {
  const st = useEditorStore.getState();
  const total = totalDuration(st.timeline);
  if (st.timeline.length === 0 || total < 1.5) {
    throw new Error("Add a few clips first — the reel needs some footage.");
  }

  opts.onStatus?.("Finding scene changes", 0);
  const scenes = await detectTimelineScenes({
    sensitivity: 0.5,
    onProgress: (done, all) =>
      opts.onStatus?.("Finding scene changes", 0.5 * (done / Math.max(1, all))),
  });

  opts.onStatus?.("Listening for speech", 0.6);
  let speech: Span[] = [];
  try {
    const env = await getSpeechEnvelope();
    if (env) speech = speechSpans(env.values, env.hop);
  } catch {
    // silent footage is fine
  }

  const beats = useProjectStore.getState().beats;
  const plan = planHighlight({
    total,
    scenes,
    speech,
    beats,
    target: opts.target ?? 30,
    maxClips: opts.maxClips ?? 12,
  });

  opts.onStatus?.("Cutting", 0.9);
  if (plan.cut.length === 0) {
    return { kept: plan.kept, removed: 0, scenes: scenes.length };
  }
  useEditorStore.getState().deleteRanges(plan.cut);
  useProjectStore.getState().setMarkers([]);

  return {
    kept: plan.kept,
    removed: total - plan.kept,
    scenes: scenes.length,
  };
}
