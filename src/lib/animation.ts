import { easeWith } from "./easing.ts";
import type {
  Keyframe,
  OverlayItem,
  TextAnim,
  TextOverlay,
} from "../store/editorStore";

export type Pose = {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const smooth = (p: number) => p * p * (3 - 2 * p);

const poseOf = (k: Pose): Pose => ({
  x: k.x,
  y: k.y,
  scale: k.scale,
  rotation: k.rotation,
  opacity: k.opacity,
});

export function resolveOverlay(o: OverlayItem, localT: number): Pose {
  const ks = o.keys;
  if (!ks || ks.length === 0) return poseOf(o);
  if (ks.length === 1 || localT <= ks[0].t) return poseOf(ks[0]);
  const last = ks[ks.length - 1];
  if (localT >= last.t) return poseOf(last);
  for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i];
    const b = ks[i + 1];
    if (localT >= a.t && localT <= b.t) {
      let p = (localT - a.t) / Math.max(1e-6, b.t - a.t);
      p = easeWith(p, a.ease ?? "ease", a.curve);
      return {
        x: lerp(a.x, b.x, p),
        y: lerp(a.y, b.y, p),
        scale: Math.max(0.01, lerp(a.scale, b.scale, p)),
        rotation: lerp(a.rotation, b.rotation, p),
        opacity: clamp(lerp(a.opacity, b.opacity, p), 0, 1),
      };
    }
  }
  return poseOf(last);
}

const key = (o: OverlayItem, t: number, p: Partial<Pose> = {}): Keyframe => ({
  t: clamp(t, 0, o.duration),
  ...poseOf(o),
  ...p,
  ease: "ease",
});

export const OVERLAY_PRESETS: {
  id: string;
  label: string;
  build: (o: OverlayItem) => Keyframe[];
}[] = [
  {
    id: "fade-in",
    label: "Fade in",
    build: (o) => {
      const d = Math.min(0.6, o.duration / 2);
      return [key(o, 0, { opacity: 0 }), key(o, d)];
    },
  },
  {
    id: "fade-out",
    label: "Fade out",
    build: (o) => {
      const d = Math.min(0.6, o.duration / 2);
      return [key(o, o.duration - d), key(o, o.duration, { opacity: 0 })];
    },
  },
  {
    id: "pop",
    label: "Pop in",
    build: (o) => [
      key(o, 0, { scale: o.scale * 0.3, opacity: 0 }),
      key(o, Math.min(0.3, o.duration * 0.4), { scale: o.scale * 1.12 }),
      key(o, Math.min(0.5, o.duration * 0.6)),
    ],
  },
  {
    id: "slide-in",
    label: "Slide in",
    build: (o) => [
      key(o, 0, { x: o.x - 40, opacity: 0 }),
      key(o, Math.min(0.6, o.duration / 2)),
    ],
  },
  {
    id: "rise",
    label: "Rise up",
    build: (o) => [
      key(o, 0, { y: o.y + 25, opacity: 0 }),
      key(o, Math.min(0.6, o.duration / 2)),
    ],
  },
  {
    id: "zoom",
    label: "Slow zoom",
    build: (o) => [key(o, 0), key(o, o.duration, { scale: o.scale * 1.35 })],
  },
  {
    id: "spin",
    label: "Spin",
    build: (o) => [
      key(o, 0, { rotation: 0 }),
      key(o, o.duration, { rotation: 360 }),
    ],
  },
  {
    id: "float",
    label: "Float",
    build: (o) => [
      key(o, 0),
      key(o, o.duration / 2, { y: o.y - 4 }),
      key(o, o.duration),
    ],
  },
];

export const TEXT_ANIM_IN: { id: TextAnim; label: string }[] = [
  { id: "none", label: "None" },
  { id: "fade", label: "Fade" },
  { id: "slide-up", label: "Slide up" },
  { id: "slide-down", label: "Slide down" },
  { id: "slide-left", label: "Slide left" },
  { id: "pop", label: "Pop" },
  { id: "bounce", label: "Bounce" },
  { id: "rotate-in", label: "Rotate in" },
  { id: "blur-in", label: "Blur in" },
  { id: "typewriter", label: "Typewriter" },
];

export const TEXT_ANIM_OUT: { id: TextAnim; label: string }[] = [
  { id: "none", label: "None" },
  { id: "fade", label: "Fade" },
  { id: "slide-up", label: "Slide up" },
  { id: "slide-down", label: "Slide down" },
  { id: "slide-left", label: "Slide left" },
  { id: "pop", label: "Pop" },
  { id: "bounce", label: "Bounce" },
  { id: "rotate-in", label: "Rotate out" },
  { id: "blur-in", label: "Blur out" },
];

const backOut = (p: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};

/** Classic easeOutBounce: fast attack, then a couple of decaying hops. */
const bounceOut = (p: number) => {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (p < 1 / d1) return n1 * p * p;
  if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + 0.75;
  if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + 0.9375;
  return n1 * (p -= 2.625 / d1) * p + 0.984375;
};

export function textAnimState(
  tx: Pick<TextOverlay, "start" | "duration" | "animIn" | "animOut" | "animDur">,
  t: number
) {
  const out = { opacity: 1, dy: 0, dx: 0, scale: 1, chars: 1, rotation: 0, blur: 0 };
  const d = Math.max(0.01, Math.min(tx.animDur ?? 0.5, tx.duration / 2));
  const local = t - tx.start;

  const apply = (kind: TextAnim | undefined, p: number, isIn: boolean) => {
    if (!kind || kind === "none" || p >= 1) return;
    const q = clamp(p, 0, 1);
    const e = smooth(q);
    const sign = isIn ? 1 : -1;
    switch (kind) {
      case "fade":
        out.opacity *= e;
        break;
      case "slide-up":
        out.opacity *= e;
        out.dy += sign * (1 - e) * 6;
        break;
      case "slide-down":
        out.opacity *= e;
        out.dy -= sign * (1 - e) * 6;
        break;
      case "slide-left":
        out.opacity *= e;
        out.dx -= sign * (1 - e) * 8;
        break;
      case "pop":
        out.opacity *= e;
        out.scale *= 0.5 + 0.5 * backOut(q);
        break;
      case "bounce":
        out.opacity *= Math.min(1, q * 2.5);
        out.scale *= isIn ? 0.3 + 0.7 * bounceOut(q) : 0.55 + 0.45 * bounceOut(q);
        break;
      case "rotate-in":
        out.opacity *= e;
        out.rotation -= sign * (1 - e) * 9;
        break;
      case "blur-in":
        out.opacity *= e;
        out.blur += (1 - e) * 14;
        break;
      case "typewriter":
        if (isIn) out.chars = Math.min(out.chars, q);
        else out.opacity *= e;
        break;
    }
  };

  apply(tx.animIn, local / d, true);
  apply(tx.animOut, (tx.duration - local) / d, false);
  return out;
}

export function textTransform(tx: TextOverlay, t: number, stageH: number) {
  const a = textAnimState(tx, t);
  return `translate(-50%, -50%) translateY(${(a.dy / 100) * stageH}px) scale(${a.scale})`;
}

export function typedParts(tx: TextOverlay, t: number): [string, string] {
  const a = textAnimState(tx, t);
  if (a.chars >= 1) return [tx.text, ""];
  const n = Math.ceil(tx.text.length * a.chars);
  return [tx.text.slice(0, n), tx.text.slice(n)];
}