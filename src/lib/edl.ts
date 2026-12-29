/**
 * EDL (edit decision list) export: CMX3600-style events from the video
 * timeline so the cut can be rebuilt in Premiere / DaVinci Resolve /
 * Final Cut. Source in/out come straight from each segment's trimmed
 * range; record in/out accumulate the segment durations.
 */
import type { Segment } from "../store/editorStore";
import type { Clip } from "../store/editor/types";
import { segDur } from "./timeline";

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Seconds -> `HH:MM:SS:FF` at the given frame rate (non-drop-frame). */
export function timecode(seconds: number, fps: number): string {
  const rate = fps > 0 ? fps : 30;
  const totalFrames = Math.max(0, Math.round(seconds * rate));
  const ff = totalFrames % rate;
  const totalSeconds = Math.floor(totalFrames / rate);
  const ss = totalSeconds % 60;
  const mm = Math.floor(totalSeconds / 60) % 60;
  const hh = Math.floor(totalSeconds / 3600);
  return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}:${pad2(ff)}`;
}

/** Reel name: up to 8 alphanumerics from the clip name, "AX" fallback. */
export function reelName(clipName: string): string {
  const clean = clipName
    .replace(/\.[^.]+$/, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return clean.slice(0, 8) || "AX";
}

/** Timeline + clip lookup -> CMX3600 EDL text. */
export function segmentsToEdl(
  timeline: Segment[],
  clipsById: Map<string, Clip>,
  fps = 30,
  title = "Cutroom export",
): string {
  const lines: string[] = [
    `TITLE: ${title.replace(/[\r\n]+/g, " ").slice(0, 60)}`,
    "FCM: NON-DROP FRAME",
    "",
  ];
  let rec = 0;
  timeline.forEach((seg, i) => {
    const clip = clipsById.get(seg.clipId);
    const name = clip?.name ?? "clip";
    const dur = segDur(seg);
    const srcIn = seg.start;
    const srcOut = seg.end;
    const ev = String(i + 1).padStart(3, "0");
    lines.push(
      `${ev}  ${reelName(name).padEnd(8)} V     C        ${timecode(srcIn, fps)} ${timecode(srcOut, fps)} ${timecode(rec, fps)} ${timecode(rec + dur, fps)}`,
    );
    lines.push(`* FROM CLIP NAME: ${name.replace(/[\r\n]+/g, " ")}`);
    lines.push("");
    rec += dur;
  });
  return `${lines.join("\n")}\n`;
}
