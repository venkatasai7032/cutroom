"use client";

import { useEditorStore } from "../store/editorStore";
import { useProjectStore } from "../store/projectStore";
import { detectTimelineScenes } from "./scenes";
import { getSpeechEnvelope } from "./ducking";
import { speechSpans } from "../lib/highlight";
import { collectWords } from "../lib/transcript";
import {
  planShorts,
  buildShortsTimeline,
  type ShortCandidate,
} from "../lib/shorts";
import { totalDuration, segDur, outputLocalAtSource } from "../lib/timeline";
import { SOCIAL_LUFS } from "../lib/loudnessPresets";
import { resolveRatio } from "../lib/aspect";
import { trackFace, trackSubject } from "./reframe";
import { reframeFromSamples } from "../lib/reframe";
import { generateCaptions } from "./captions";
import { exportProject } from "./exporter";
import { bitrateFor, type QualityId } from "../lib/exportQuality";

export type ShortsAnalysis = {
  candidates: ShortCandidate[];
  total: number;
};

/** Find the strongest moments of the current (long) timeline. */
export async function analyzeShorts(opts: {
  length: number;
  count: number;
  onStatus?: (message: string, progress?: number) => void;
}): Promise<ShortsAnalysis> {
  const st = useEditorStore.getState();
  const total = totalDuration(st.timeline);
  if (st.timeline.length === 0 || total < 20) {
    throw new Error(
      "Add a longer video first (at least ~20 seconds) — Shorts are picked from it.",
    );
  }

  opts.onStatus?.("Finding scene changes…", 0.05);
  const scenes = await detectTimelineScenes({
    sensitivity: 0.5,
    onProgress: (done, all) =>
      opts.onStatus?.(
        "Finding scene changes…",
        0.05 + 0.45 * (done / Math.max(1, all)),
      ),
  });

  opts.onStatus?.("Listening for speech…", 0.55);
  let speech: { start: number; end: number }[] = [];
  try {
    const env = await getSpeechEnvelope();
    if (env) speech = speechSpans(env.values, env.hop);
  } catch {
    // silent footage is fine — scenes alone still rank moments
  }

  opts.onStatus?.("Ranking the best moments…", 0.9);
  const candidates = planShorts({
    total,
    length: opts.length,
    count: opts.count,
    scenes,
    speech,
    beats: useProjectStore.getState().beats,
    words: collectWords(st.texts),
  });
  if (!candidates.length) {
    throw new Error(
      "Could not find good moments in this video. Try a longer clip or lower the short length.",
    );
  }
  opts.onStatus?.("Done", 1);
  return { candidates, total };
}

export type BuildShortsOptions = {
  windows: { start: number; end: number }[];
  reframe: "off" | "subject" | "face";
  captions: boolean;
  /** Keep the built shorts timeline instead of restoring the original. */
  leaveInPlace: boolean;
  shortSide?: number;
  fps?: number;
  quality?: QualityId;
  onStatus?: (message: string) => void;
  onProgress?: (progress: number) => void;
  isCancelled?: () => boolean;
};

export type BuildShortsResult = {
  files: string[];
  failures: number;
  /** Output ranges of the shorts in the built timeline. */
  ranges: { start: number; end: number }[];
};

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Build the selected windows into a vertical Shorts/Reel timeline
 * (template look + optional subject tracking + captions), export each
 * short as its own MP4, then restore the original timeline untouched
 * (unless leaveInPlace). Downloads happen one file at a time.
 */
export async function buildAndExportShorts(
  opts: BuildShortsOptions,
): Promise<BuildShortsResult> {
  const ed = useEditorStore.getState();
  ed.setPlaying(false);
  const project = useProjectStore.getState();
  const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const snapshot = {
    timeline: clone(ed.timeline),
    texts: clone(ed.texts),
    aspect: project.aspect,
    markers: [...project.markers],
  };

  const shortSide = opts.shortSide ?? 1080;
  const fps = opts.fps ?? 30;
  const quality = opts.quality ?? "high";
  const files: string[] = [];
  let failures = 0;
  let ranges: { start: number; end: number }[] = [];

  try {
    opts.onStatus?.("Building your shorts timeline…");
    const built = buildShortsTimeline(
      snapshot.timeline,
      opts.windows,
      () => crypto.randomUUID(),
    );
    ranges = built.ranges;
    if (!built.segments.length) {
      throw new Error("The selected moments produced no clips.");
    }
    ed.replaceTimeline(built.segments);
    // 9:16 template look + caption style, social loudness.
    ed.applyTemplate("reels-beat");
    useProjectStore.getState().setNormalizeAudio(true);
    useProjectStore.getState().setTargetLufs(SOCIAL_LUFS);
    useProjectStore
      .getState()
      .setMarkers(ranges.map((r) => Math.round(r.start * 100) / 100));

    // Optional: track the subject/face into the tall frame.
    if (opts.reframe !== "off" && !opts.isCancelled?.()) {
      const st = useEditorStore.getState();
      const firstClip =
        st.clips.find((c) => c.id === st.timeline[0]?.clipId) ?? null;
      const stageAR = resolveRatio(
        useProjectStore.getState().aspect,
        firstClip,
      );
      const plans: {
        id: string;
        xf: NonNullable<(typeof st.timeline)[number]["xf"]>;
      }[] = [];
      for (let i = 0; i < st.timeline.length; i++) {
        if (opts.isCancelled?.()) break;
        const seg = st.timeline[i]!;
        const clip = st.clips.find((c) => c.id === seg.clipId);
        if (!clip) continue;
        opts.onStatus?.(
          `Tracking ${opts.reframe === "face" ? "face" : "subject"} ${i + 1}/${st.timeline.length}…`,
        );
        try {
          const trackOpts = {
            url: clip.url,
            start: seg.start,
            end: seg.end,
            isCancelled: () => opts.isCancelled?.() ?? false,
          };
          const samples =
            opts.reframe === "face"
              ? await trackFace(trackOpts)
              : await trackSubject(trackOpts);
          const res = reframeFromSamples(samples, {
            clipAR: clip.width / clip.height,
            stageAR,
            duration: segDur(seg),
            localOf: (t) => outputLocalAtSource(seg, t),
          });
          if (res.scale > 1.001) {
            plans.push({
              id: seg.id,
              xf: {
                scale: res.scale,
                x: res.x,
                y: res.y,
                rotation: seg.xf?.rotation ?? 0,
                keys: res.keys,
              },
            });
          }
        } catch {
          // One unreadable clip should not sink the batch.
        }
      }
      if (plans.length > 0) {
        const now = useEditorStore.getState();
        now.beginEdit();
        for (const p of plans) now.updateSegment(p.id, { xf: p.xf });
      }
    }

    // Optional: karaoke captions over the shorts.
    if (opts.captions && !opts.isCancelled?.()) {
      try {
        opts.onStatus?.("Adding captions…");
        const items = await generateCaptions({
          model: "fast",
          language: "auto",
          karaoke: true,
          onStatus: (m) => opts.onStatus?.(m),
        });
        useEditorStore.getState().addCaptions(items);
      } catch (e) {
        opts.onStatus?.(
          `Captions skipped (${e instanceof Error ? e.message : "failed"})`,
        );
      }
    }

    // Export each short as its own file.
    const bitrate = bitrateFor(shortSide, fps, quality);
    for (let i = 0; i < ranges.length; i++) {
      if (opts.isCancelled?.()) break;
      const range = ranges[i]!;
      const name = `short-${i + 1}.mp4`;
      opts.onStatus?.(`Exporting short ${i + 1}/${ranges.length}…`);
      try {
        const { blob } = await exportProject({
          shortSide,
          fps,
          format: "mp4",
          bitrate,
          range,
          onProgress: (done, totalFrames) => {
            const per = totalFrames > 0 ? done / totalFrames : 0;
            opts.onProgress?.((i + Math.min(1, per)) / ranges.length);
          },
          isCancelled: () => opts.isCancelled?.() ?? false,
        });
        if (blob) {
          downloadBlob(blob, name);
          files.push(name);
        } else {
          failures++;
        }
      } catch {
        failures++;
      }
    }
  } finally {
    if (!opts.leaveInPlace) {
      // Restore the original long timeline exactly as it was.
      useEditorStore.getState().replaceTimeline(snapshot.timeline);
      useEditorStore.setState({ texts: snapshot.texts });
      useProjectStore.getState().setAspect(snapshot.aspect);
      useProjectStore.getState().setMarkers(snapshot.markers);
    }
  }

  return { files, failures, ranges };
}
