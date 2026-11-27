import type { CSSProperties } from "react";
import type { Segment, TransitionType } from "../store/editorStore";
import { segDur } from "./timeline";
import { rampSourceTime } from "./speedramp";

export const TRANSITIONS: { id: TransitionType; label: string }[] = [
  { id: "fade", label: "Fade" },
  { id: "dip-black", label: "Dip to black" },
  { id: "slide-left", label: "Slide left" },
  { id: "slide-right", label: "Slide right" },
  { id: "zoom-in", label: "Zoom" },
  { id: "zoom-out", label: "Zoom out" },
  { id: "wipe-right", label: "Wipe" },
  { id: "wipe-left", label: "Wipe left" },
  { id: "wipe-up", label: "Wipe up" },
  { id: "iris", label: "Iris" },
  { id: "flash", label: "Flash" },
];

export type TransitionState = {
  type: TransitionType;
  progress: number;
  /** time = source seconds; local = output-local seconds since segment start. */
  a: { index: number; time: number; local: number };
  b: { index: number; time: number; local: number };
  currentIs: "a" | "b";
};

export function transitionAt(tl: Segment[], t: number): TransitionState | null {
  let acc = 0;
  for (let i = 0; i < tl.length - 1; i++) {
    const sa = tl[i];
    const sb = tl[i + 1];
    const durA = segDur(sa);
    const boundary = acc + durA;
    const tr = sb.transition;
    const durB = segDur(sb);
    if (tr) {
      const h = Math.min(tr.duration / 2, durA / 2, durB / 2);
      if (h > 0.02 && t >= boundary - h && t < boundary + h) {
        const before = t < boundary;
        const localA = before ? t - acc : durA;
        const localB = before ? 0 : t - boundary;
        const srcA = rampSourceTime(
          sa.speedRamp,
          localA / Math.max(0.001, durA),
          sa.start,
          sa.end
        );
        const srcB = rampSourceTime(
          sb.speedRamp,
          localB / Math.max(0.001, durB),
          sb.start,
          sb.end
        );
        return {
          type: tr.type,
          progress: (t - (boundary - h)) / (2 * h),
          a: {
            index: i,
            time: before ? srcA : Math.max(sa.start, srcA),
            local: localA,
          },
          b: { index: i + 1, time: srcB, local: localB },
          currentIs: before ? "a" : "b",
        };
      }
    }
    acc = boundary;
  }
  return null;
}

export function transitionStyles(
  type: TransitionType,
  p: number
): { a: CSSProperties; b: CSSProperties; aOnTop: boolean; flash?: number } {
  switch (type) {
    case "fade":
      return { a: {}, b: { opacity: p }, aOnTop: false };
    case "dip-black":
      return {
        a: { opacity: Math.max(0, 1 - 2 * p) },
        b: { opacity: Math.max(0, 2 * p - 1) },
        aOnTop: false,
      };
    case "slide-left":
      return {
        a: { transform: `translateX(${-p * 100}%)` },
        b: { transform: `translateX(${(1 - p) * 100}%)` },
        aOnTop: false,
      };
    case "slide-right":
      return {
        a: { transform: `translateX(${p * 100}%)` },
        b: { transform: `translateX(${-(1 - p) * 100}%)` },
        aOnTop: false,
      };
    case "zoom-out":
      return {
        a: { opacity: 1 - p },
        b: { transform: `scale(${1.25 - 0.25 * p})` },
        aOnTop: true,
      };
    case "iris":
      return {
        a: {},
        b: { clipPath: `circle(${p * 71}% at 50% 50%)` },
        aOnTop: false,
      };
    case "zoom-in":
      return {
        a: { opacity: 1 - p, transform: `scale(${1 + p * 0.6})` },
        b: {},
        aOnTop: true,
      };
    case "wipe-right":
      return {
        a: {},
        b: { clipPath: `inset(0 ${(1 - p) * 100}% 0 0)` },
        aOnTop: false,
      };
    case "wipe-left":
      return {
        a: {},
        b: { clipPath: `inset(0 0 0 ${(1 - p) * 100}%)` },
        aOnTop: false,
      };
    case "wipe-up":
      return {
        a: {},
        b: { clipPath: `inset(${(1 - p) * 100}% 0 0 0)` },
        aOnTop: false,
      };
    case "flash":
      // White flash through the cut: dip to white.
      return {
        a: { opacity: Math.max(0, 1 - 2 * p) },
        b: { opacity: Math.max(0, 2 * p - 1) },
        aOnTop: false,
        flash: Math.max(0, 1 - Math.abs(2 * p - 1)),
      } as const;
  }
}