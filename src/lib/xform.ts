import type { CSSProperties } from "react";
import type { SegXf, SpeedKey, XfKey } from "../store/editorStore";
import { segDur } from "./timeline.ts";
import { easeWith } from "./easing.ts";

export type XfPose = {
  scale: number;
  x: number;
  y: number;
  rotation: number;
};

export const DEFAULT_XF: XfPose = { scale: 1, x: 0, y: 0, rotation: 0 };

/**
 * Scale sign for a pose. A mirrored clip is the same picture drawn the other
 * way round — the preview (CSS) and the export (canvas) both use this, so a
 * mirror can never look different in the file.
 */
export function xfScale(
  pose: Pick<XfPose, "scale">,
  flipX?: boolean
): { sx: number; sy: number } {
  return { sx: flipX ? -pose.scale : pose.scale, sy: pose.scale };
}

/** Appends the mirror to an existing CSS transform string. */
export function cssFlip(
  transform: string | undefined,
  flipX?: boolean
): string | undefined {
  if (!flipX) return transform;
  return [transform, "scaleX(-1)"].filter(Boolean).join(" ");
}

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const pickPose = (k: XfPose): XfPose => ({
  scale: k.scale,
  x: k.x,
  y: k.y,
  rotation: k.rotation,
});

export function resolveXf(xf: SegXf | undefined, localT: number): XfPose {
  const base = { ...DEFAULT_XF, ...xf };
  const ks = xf?.keys;
  if (!ks || ks.length === 0) return pickPose(base);
  if (ks.length === 1 || localT <= ks[0].t) return pickPose(ks[0]);
  const last = ks[ks.length - 1];
  if (localT >= last.t) return pickPose(last);
  for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i];
    const b = ks[i + 1];
    if (localT >= a.t && localT <= b.t) {
      let p = (localT - a.t) / Math.max(1e-6, b.t - a.t);
      p = easeWith(p, a.ease ?? "ease", a.curve);
      return {
        scale: Math.max(0.05, lerp(a.scale, b.scale, p)),
        x: lerp(a.x, b.x, p),
        y: lerp(a.y, b.y, p),
        rotation: lerp(a.rotation, b.rotation, p),
      };
    }
  }
  return pickPose(last);
}

export function xfCss(p: XfPose): string {
  return `translate(${p.x}%, ${p.y}%) rotate(${p.rotation}deg) scale(${p.scale})`;
}

export function withXf(
  base: CSSProperties,
  xf: SegXf | undefined,
  local: number
): CSSProperties {
  if (!xf) return base;
  const p = resolveXf(xf, local);
  if (p.scale === 1 && p.x === 0 && p.y === 0 && p.rotation === 0) return base;
  return {
    ...base,
    transform: [base.transform, xfCss(p)].filter(Boolean).join(" "),
  };
}

export function segStartOf(
  tl: {
    id: string;
    start: number;
    end: number;
    speed?: number;
    speedKeys?: SpeedKey[];
  }[],
  id: string
): number {
  let acc = 0;
  for (const s of tl) {
    if (s.id === id) return acc;
    acc += segDur(s);
  }
  return 0;
}

export function splitXf(
  xf: SegXf | undefined,
  cutLocal: number
): [SegXf | undefined, SegXf | undefined] {
  if (!xf || !xf.keys || xf.keys.length === 0) return [xf, xf];
  const pose = resolveXf(xf, cutLocal);
  const left: XfKey[] = [
    ...xf.keys.filter((k) => k.t < cutLocal - 0.01),
    { t: cutLocal, ...pose, ease: "ease" },
  ];
  const right: XfKey[] = [
    { t: 0, ...pose, ease: "ease" },
    ...xf.keys
      .filter((k) => k.t > cutLocal + 0.01)
      .map((k) => ({ ...k, t: k.t - cutLocal })),
  ];
  return [
    { ...xf, keys: left },
    { ...xf, keys: right },
  ];
}

/** Keyframes for the part of a segment between two output-local times. */
export function sliceXf(
  xf: SegXf | undefined,
  from: number,
  to: number
): SegXf | undefined {
  if (!xf) return undefined;
  const base: SegXf = {
    scale: xf.scale,
    x: xf.x,
    y: xf.y,
    rotation: xf.rotation,
  };
  if (!xf.keys || xf.keys.length === 0) return base;
  const span = Math.max(0.001, to - from);
  const startPose = resolveXf(xf, from);
  const endPose = resolveXf(xf, to);
  const keys: XfKey[] = [
    { t: 0, ...startPose, ease: "ease" },
    ...xf.keys
      .filter((k) => k.t > from + 0.01 && k.t < to - 0.01)
      .map((k) => ({ ...k, t: k.t - from })),
    { t: span, ...endPose, ease: "ease" },
  ];
  return { ...base, keys };
}

const key = (t: number, p: Partial<XfPose>): XfKey => ({
  t,
  ...DEFAULT_XF,
  ...p,
  ease: "ease",
});

const rnd = (i: number, seed: number) => {
  const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export const XF_PRESETS: {
  id: string;
  label: string;
  build: (dur: number) => XfKey[];
}[] = [
  {
    id: "zoom-in",
    label: "Slow zoom in",
    build: (d) => [key(0, { scale: 1 }), key(d, { scale: 1.25 })],
  },
  {
    id: "zoom-out",
    label: "Slow zoom out",
    build: (d) => [key(0, { scale: 1.25 }), key(d, { scale: 1 })],
  },
  {
    id: "pan-lr",
    label: "Pan left to right",
    build: (d) => [
      key(0, { scale: 1.2, x: -6 }),
      key(d, { scale: 1.2, x: 6 }),
    ],
  },
  {
    id: "pan-rl",
    label: "Pan right to left",
    build: (d) => [
      key(0, { scale: 1.2, x: 6 }),
      key(d, { scale: 1.2, x: -6 }),
    ],
  },
  {
    id: "punch",
    label: "Punch in",
    build: (d) => [
      key(0, { scale: 1 }),
      key(Math.max(0.1, Math.min(0.25, d / 3)), { scale: 1.3 }),
    ],
  },
  {
    id: "pulse",
    label: "Pulse",
    build: (d) => [
      key(0, { scale: 1 }),
      key(d / 2, { scale: 1.15 }),
      key(d, { scale: 1 }),
    ],
  },
  {
    id: "shake",
    label: "Shake",
    build: (d) => {
      const step = Math.max(0.08, d / 250);
      const n = Math.max(2, Math.ceil(d / step));
      const keys: XfKey[] = [];
      for (let i = 0; i <= n; i++) {
        keys.push(
          key(Math.min(d, i * step), {
            scale: 1.06,
            x: (rnd(i, 1) - 0.5) * 2.4,
            y: (rnd(i, 2) - 0.5) * 2.4,
            rotation: (rnd(i, 3) - 0.5) * 1.2,
          })
        );
      }
      return keys;
    },
  },
];