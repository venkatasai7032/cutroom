import { boxBlurAlpha, canvasFiltersSupported } from "./blur.ts";

export type MaskShape = "linear" | "circle" | "rect";

export type MaskValues = {
  /** Centre, in percent of the frame. */
  x: number;
  y: number;
  /** Size, in percent of the frame. */
  w: number;
  h: number;
  /** Rotation in degrees. */
  rotation: number;
  /** Edge softness, 0 (hard) – 100 (very soft). */
  feather: number;
  /** Direction of a linear mask, in degrees. */
  angle: number;
};

export type MaskKey = MaskValues & { t: number };

export type Mask = MaskValues & {
  enabled: boolean;
  shape: MaskShape;
  invert: boolean;
  /** Optional keyframes, times are local output seconds. */
  keys?: MaskKey[];
};

export const DEFAULT_MASK: Mask = {
  enabled: true,
  shape: "circle",
  x: 50,
  y: 50,
  w: 60,
  h: 70,
  rotation: 0,
  feather: 12,
  angle: 0,
  invert: false,
};

const VALUE_KEYS: (keyof MaskValues)[] = [
  "x",
  "y",
  "w",
  "h",
  "rotation",
  "feather",
  "angle",
];

function pick(v: MaskValues): MaskValues {
  return {
    x: v.x,
    y: v.y,
    w: v.w,
    h: v.h,
    rotation: v.rotation,
    feather: v.feather,
    angle: v.angle,
  };
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Values of the mask at a local (output) time, interpolating keyframes. */
export function resolveMask(mask: Mask, local: number): MaskValues {
  const base = pick(mask);
  const keys = mask.keys;
  if (!keys || keys.length === 0) return base;
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  if (local <= sorted[0].t) return pick(sorted[0]);
  const last = sorted[sorted.length - 1];
  if (local >= last.t) return pick(last);
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (local >= a.t && local <= b.t) {
      const k = (local - a.t) / Math.max(1e-6, b.t - a.t);
      const out = {} as MaskValues;
      for (const key of VALUE_KEYS) out[key] = a[key] + (b[key] - a[key]) * k;
      return out;
    }
  }
  return base;
}

let cacheCanvas: HTMLCanvasElement | null = null;
let cacheKey = "";

function maskCanvas(
  W: number,
  H: number,
  shape: MaskShape,
  v: MaskValues,
  invert: boolean
): HTMLCanvasElement {
  const key = `${W}|${H}|${shape}|${invert}|${v.x.toFixed(2)}|${v.y.toFixed(2)}|${v.w.toFixed(2)}|${v.h.toFixed(2)}|${v.rotation.toFixed(2)}|${v.feather.toFixed(2)}`;
  if (cacheCanvas && cacheKey === key) return cacheCanvas;
  if (!cacheCanvas) cacheCanvas = document.createElement("canvas");
  const c = cacheCanvas;
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const blur = (clamp(v.feather, 0, 100) / 100) * Math.min(W, H) * 0.18;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";

  const paint = () => {
    ctx.save();
    ctx.translate((v.x / 100) * W, (v.y / 100) * H);
    ctx.rotate((v.rotation * Math.PI) / 180);
    ctx.fillStyle = "#fff";
    const rw = Math.max(1, (v.w / 100) * W * 0.5);
    const rh = Math.max(1, (v.h / 100) * H * 0.5);
    if (shape === "circle") {
      ctx.beginPath();
      ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-rw, -rh, rw * 2, rh * 2);
    }
    ctx.restore();
  };

  const canFilter = canvasFiltersSupported();
  try {
    ctx.filter = canFilter && blur > 0.4 ? `blur(${blur.toFixed(1)}px)` : "none";
  } catch {
    ctx.filter = "none";
  }

  if (invert) {
    ctx.filter = "none";
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "destination-out";
    try {
      ctx.filter = canFilter && blur > 0.4 ? `blur(${blur.toFixed(1)}px)` : "none";
    } catch {
      ctx.filter = "none";
    }
    paint();
  } else {
    paint();
  }

  ctx.filter = "none";
  ctx.globalCompositeOperation = "source-over";

  // Older Safari: blur the mask alpha by hand so feathers still work.
  if (!canFilter && blur > 0.4) {
    const img = ctx.getImageData(0, 0, W, H);
    boxBlurAlpha(img.data, W, H, Math.min(40, blur * 0.45));
    ctx.putImageData(img, 0, 0);
  }

  cacheKey = key;
  return c;
}

/**
 * Multiplies the destination alpha by the mask, so whatever was drawn before
 * stays only inside the shape. Works for clips, images and video layers.
 */
export function applyShapeMask(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  mask: Mask,
  local: number
) {
  if (!mask.enabled) return;
  const v = resolveMask(mask, local);
  if (mask.shape === "linear") {
    const f = clamp(v.feather, 0, 100) / 200;
    const len = Math.max(W, H) * 2.2;
    ctx.save();
    ctx.translate((v.x / 100) * W, (v.y / 100) * H);
    ctx.rotate((v.angle * Math.PI) / 180);
    const g = ctx.createLinearGradient(-len / 2, 0, len / 2, 0);
    const a = mask.invert ? 1 : 0;
    const b = mask.invert ? 0 : 1;
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(Math.max(0, 0.5 - f), `rgba(0,0,0,${a})`);
    g.addColorStop(Math.min(1, 0.5 + f), `rgba(0,0,0,${b})`);
    g.addColorStop(1, `rgba(0,0,0,${b})`);
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = g;
    ctx.fillRect(-len / 2, -len / 2, len, len);
    ctx.restore();
    return;
  }

  const c = maskCanvas(W, H, mask.shape, v, mask.invert);
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(c, 0, 0, W, H);
  ctx.restore();
}

/**
 * Clips the canvas to the mask shape. Used for "blur inside the mask" privacy
 * work, where the shape selects what to hide rather than what to keep.
 */
export function clipShapeMask(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  mask: Mask,
  local: number
) {
  const v = resolveMask(mask, local);
  ctx.beginPath();
  if (mask.shape === "linear") {
    const len = Math.max(W, H) * 2.2;
    ctx.translate((v.x / 100) * W, (v.y / 100) * H);
    ctx.rotate((v.angle * Math.PI) / 180);
    if (mask.invert) ctx.rect(-len / 2, 0, len, len / 2);
    else ctx.rect(-len / 2, -len / 2, len, len / 2);
  } else {
    ctx.translate((v.x / 100) * W, (v.y / 100) * H);
    ctx.rotate((v.rotation * Math.PI) / 180);
    const rw = (v.w / 100) * W * 0.5;
    const rh = (v.h / 100) * H * 0.5;
    if (mask.shape === "circle") ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    else ctx.rect(-rw, -rh, rw * 2, rh * 2);
  }
  ctx.clip();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Outline of the mask for the editor overlay (canvas space). */
export function maskPath(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  mask: Mask,
  local: number
) {
  const v = resolveMask(mask, local);
  ctx.save();
  ctx.translate((v.x / 100) * W, (v.y / 100) * H);
  ctx.rotate((v.rotation * Math.PI) / 180);
  const rw = (v.w / 100) * W * 0.5;
  const rh = (v.h / 100) * H * 0.5;
  ctx.beginPath();
  if (mask.shape === "circle") {
    ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
  } else if (mask.shape === "linear") {
    ctx.moveTo(-Math.max(W, H), -1);
    ctx.lineTo(Math.max(W, H), -1);
  } else {
    ctx.rect(-rw, -rh, rw * 2, rh * 2);
  }
  ctx.restore();
}

/** Splits a mask (and its keyframes) at a local output time. */
export function splitMask(
  mask: Mask | undefined,
  atLocal: number
): [Mask | undefined, Mask | undefined] {
  if (!mask) return [undefined, undefined];
  if (!mask.keys || mask.keys.length === 0) {
    return [{ ...mask }, { ...mask }];
  }
  const at = resolveMask(mask, atLocal);
  const leftKeys = mask.keys
    .filter((k) => k.t < atLocal - 1e-4)
    .map((k) => ({ ...k }));
  leftKeys.push({ ...at, t: atLocal });
  const rightKeys = mask.keys
    .filter((k) => k.t > atLocal + 1e-4)
    .map((k) => ({ ...k, t: k.t - atLocal }));
  rightKeys.unshift({ ...at, t: 0 });
  return [
    { ...mask, ...resolveMask(mask, 0), keys: leftKeys },
    { ...mask, ...at, keys: rightKeys },
  ];
}

/** Re-bases a mask onto a [from, to] local range of the original clip. */
export function sliceMask(
  mask: Mask | undefined,
  from: number,
  to: number
): Mask | undefined {
  if (!mask) return undefined;
  if (!mask.keys || mask.keys.length === 0) return { ...mask };
  const a = resolveMask(mask, from);
  const b = resolveMask(mask, to);
  const inner = mask.keys
    .filter((k) => k.t > from + 1e-4 && k.t < to - 1e-4)
    .map((k) => ({ ...k, t: k.t - from }));
  return {
    ...mask,
    ...a,
    keys: [{ ...a, t: 0 }, ...inner, { ...b, t: to - from }],
  };
}
