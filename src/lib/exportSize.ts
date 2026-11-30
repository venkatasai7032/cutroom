/**
 * "Fit under X MB" — the size a chat app or a data plan allows. Works the
 * bitrate backwards from the length so the export lands under the cap, and says
 * when a resolution is simply too rich for that budget.
 */
export const SIZE_CHIPS = [8, 16, 25, 50] as const;

/** Container and muxing slack, taken off the top. */
const OVERHEAD = 0.97;
/** Below this the picture is not worth exporting. */
export const MIN_VIDEO_KBPS = 180;
/** Bits per pixel per frame: ~0.05 is the floor for a watchable h.264 frame. */
export const MIN_BPP = 0.05;
export const COMFY_BPP = 0.08;

const RES_LADDER = [2160, 1440, 1080, 720, 480, 360];

export type SizePlan = {
  ok: boolean;
  /** Video bitrate that fits the cap, bits per second. */
  videoBitrate: number;
  /** Whole-file bitrate, bits per second. */
  totalBitrate: number;
  /** Bits per pixel per frame at the current resolution. */
  bpp: number;
  /** A smaller shorter side that would look better at this budget. */
  suggestShortSide?: number;
  /** `tight` = it fits, but the picture will be soft. */
  note?: "tight";
};

/** Frame size for a shorter side and a width / height ratio. */
export function frameSize(shortSide: number, ratio: number): { w: number; h: number } {
  const r = Number.isFinite(ratio) && ratio > 0 ? ratio : 16 / 9;
  const even = (v: number) => Math.max(2, Math.round(v / 2) * 2);
  return r >= 1
    ? { w: even(shortSide * r), h: even(shortSide) }
    : { w: even(shortSide), h: even(shortSide / r) };
}

/** Picks the largest ladder step that still looks good inside the budget. */
function suggest(ratio: number, fps: number, videoBitrate: number): number | undefined {
  for (const side of RES_LADDER) {
    const { w, h } = frameSize(side, ratio);
    if (videoBitrate / (w * h * fps) >= MIN_BPP) return side;
  }
  return RES_LADDER[RES_LADDER.length - 1];
}

export function planForSize(opts: {
  /** Cap in megabytes (1 MB = 1,000,000 bytes, like the export estimate). */
  sizeMb: number;
  /** Timeline length in seconds. */
  duration: number;
  fps: number;
  /** Shorter side of the current export setting. */
  shortSide: number;
  /** Width / height of the frame. */
  ratio: number;
  /** Audio bitrate included in the cap, in kbps. */
  audioKbps?: number;
}): SizePlan {
  const duration = Math.max(0.1, opts.duration);
  const fps = Math.max(1, opts.fps);
  const audioKbps = opts.audioKbps ?? 128;
  const totalBits = Math.max(0, opts.sizeMb) * 8 * 1_000_000 * OVERHEAD;
  const audioBits = audioKbps * 1000 * duration;
  const videoBitrate = Math.max(0, Math.round((totalBits - audioBits) / duration));
  const totalBitrate = Math.round(totalBits / duration);
  const { w, h } = frameSize(opts.shortSide, opts.ratio);
  const bpp = videoBitrate / Math.max(1, w * h * fps);
  const tooLow = videoBitrate < MIN_VIDEO_KBPS * 1000;
  const plan: SizePlan = {
    ok: !tooLow,
    videoBitrate: tooLow ? MIN_VIDEO_KBPS * 1000 : videoBitrate,
    totalBitrate,
    bpp,
  };
  if (tooLow) {
    const side = suggest(opts.ratio, fps, MIN_VIDEO_KBPS * 1000);
    if (side && side < opts.shortSide) plan.suggestShortSide = side;
    return plan;
  }
  if (bpp < COMFY_BPP) {
    const side = suggest(opts.ratio, fps, videoBitrate);
    if (side && side < opts.shortSide) plan.suggestShortSide = side;
    plan.note = "tight";
  }
  return plan;
}

/** What an export of this length is expected to weigh, in megabytes. */
export function estimateSize(
  bitrate: number,
  duration: number,
  audioKbps = 128
): number {
  return ((bitrate + audioKbps * 1000) * Math.max(0, duration)) / 8 / 1_000_000;
}
