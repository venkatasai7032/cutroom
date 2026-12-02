"use client";

/** Samples frames from two clips and matches the second one's grade to the first. */
import { frameStats, matchLook, statsUsable, type FrameStats } from "../lib/colorMatch";
import { useEditorStore } from "../store/editorStore";

function seekTo(v: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      v.removeEventListener("seeked", done);
      resolve();
    };
    v.addEventListener("seeked", done);
    v.onerror = () => reject(new Error("Could not read that clip."));
    v.currentTime = Math.max(0, Math.min(time, Math.max(0, (v.duration || 1) - 0.05)));
  });
}

async function statsFor(url: string, at: number): Promise<FrameStats | null> {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      v.onloadeddata = () => resolve();
      v.onerror = () => reject(new Error("Could not load the clip."));
    });
    await seekTo(v, at);
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(v, 0, 0, 64, 64);
    const { data } = ctx.getImageData(0, 0, 64, 64);
    return frameStats(data);
  } catch {
    return null;
  } finally {
    v.removeAttribute("src");
    v.load();
  }
}

export type MatchResult = { ok: boolean; message: string; strength?: number };

/**
 * “Match look to previous clip”: samples a frame from this clip and the one
 * before it, then nudges brightness, temperature, tint and saturation.
 */
export async function matchToPreviousClip(segId: string): Promise<MatchResult> {
  const st = useEditorStore.getState();
  const index = st.timeline.findIndex((s) => s.id === segId);
  if (index < 0) return { ok: false, message: "Select a clip first." };
  if (index === 0) return { ok: false, message: "There is no clip before this one to match." };
  const seg = st.timeline[index]!;
  const prev = st.timeline[index - 1]!;
  const clip = st.clips.find((c) => c.id === seg.clipId);
  const prevClip = st.clips.find((c) => c.id === prev.clipId);
  if (!clip || !prevClip) return { ok: false, message: "One of the clips is missing." };

  const [src, ref] = await Promise.all([
    statsFor(clip.url, seg.start + (seg.end - seg.start) * 0.25),
    statsFor(prevClip.url, prev.start + (prev.end - prev.start) * 0.25),
  ]);
  if (!src || !ref) return { ok: false, message: "Could not read both frames." };
  if (!statsUsable(ref)) {
    return { ok: false, message: "The previous clip is too dark or flat to match against." };
  }

  const { fx, strength } = matchLook(src, ref, seg.fx ?? {});
  if (Object.keys(fx).length === 0) {
    return { ok: true, message: "Already matches the previous clip.", strength: 0 };
  }
  st.beginEdit();
  st.setFx(seg.id, fx);
  const bits: string[] = [];
  if (fx.brightness !== undefined) bits.push("brightness");
  if (fx.temperature !== undefined) bits.push("temperature");
  if (fx.tint !== undefined) bits.push("tint");
  if (fx.saturation !== undefined) bits.push("saturation");
  return {
    ok: true,
    message: `Matched ${bits.join(", ")} to the previous clip.`,
    strength,
  };
}
