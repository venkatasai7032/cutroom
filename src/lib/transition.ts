import type { CSSProperties } from "react";
import type { Segment, TransitionType } from "../store/editorStore";
import { segDur } from "./timeline";

export const TRANSITIONS: { id: TransitionType; label: string }[] = [
  { id: "fade", label: "Fade" },
  { id: "dip-black", label: "Dip to black" },
  { id: "slide-left", label: "Slide left" },
  { id: "slide-right", label: "Slide right" },
  { id: "zoom-in", label: "Zoom" },
  { id: "wipe-right", label: "Wipe" },
];

export type TransitionState = {
  type: TransitionType;
  progress: number;
  a: { index: number; time: number };
  b: { index: number; time: number };
  currentIs: "a" | "b";
};

const spd = (s: Segment) => s.speed ?? 1;

export function transitionAt(tl: Segment[], t: number): TransitionState | null {
  let acc = 0;
  for (let i = 0; i < tl.length - 1; i++) {
    const sa = tl[i];
    const sb = tl[i + 1];
    const durA = segDur(sa);
    const boundary = acc + durA;
    const tr = sb.transition;
    if (tr) {
      const h = Math.min(tr.duration / 2, durA / 2, segDur(sb) / 2);
      if (h > 0.02 && t >= boundary - h && t < boundary + h) {
        const before = t < boundary;
        return {
          type: tr.type,
          progress: (t - (boundary - h)) / (2 * h),
          a: {
            index: i,
            time: before
              ? sa.start + (t - acc) * spd(sa)
              : Math.max(sa.start, sa.end - 0.04),
          },
          b: {
            index: i + 1,
            time: before ? sb.start : sb.start + (t - boundary) * spd(sb),
          },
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
): { a: CSSProperties; b: CSSProperties; aOnTop: boolean } {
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
  }
}