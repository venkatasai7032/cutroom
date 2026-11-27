import type { AudioItem, OverlayItem, Segment, TextOverlay } from "../store/editorStore";

export const speedOf = (s: Segment) => s.speed ?? 1;

export const segDur = (s: Segment) => (s.end - s.start) / speedOf(s);

export const totalDuration = (tl: Segment[]) =>
  tl.reduce((a, s) => a + segDur(s), 0);

export function locate(tl: Segment[], t: number) {
  if (tl.length === 0) return null;
  let acc = 0;
  for (let i = 0; i < tl.length; i++) {
    const d = segDur(tl[i]);
    if (t < acc + d) {
      return { index: i, offset: Math.max(0, t - acc), segStart: acc };
    }
    acc += d;
  }
  const last = tl[tl.length - 1];
  return {
    index: tl.length - 1,
    offset: segDur(last),
    segStart: acc - segDur(last),
  };
}

/**
 * Total length of the *project*: the end of the last video segment, audio
 * item, overlay or caption text — whichever is longest. Export and the
 * preview clock use this so music/overlays/captions beyond the video end
 * are still heard/seen (CapCut behaviour: the last video frame holds).
 */
export function contentDuration(
  tl: Segment[],
  audio: AudioItem[] = [],
  overlays: OverlayItem[] = [],
  texts: TextOverlay[] = []
): number {
  let d = totalDuration(tl);
  for (const a of audio) d = Math.max(d, a.start + a.duration);
  for (const o of overlays) d = Math.max(d, o.start + o.duration);
  for (const t of texts) d = Math.max(d, t.start + t.duration);
  return d;
}

export function fmtTime(sec: number) {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60).toString().padStart(2, "0");
  const tenth = Math.floor((safe * 10) % 10);
  return `${m}:${s}.${tenth}`;
}