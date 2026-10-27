import type { Fx } from "../store/editorStore";
import { gradeId, hasGrade } from "./grade";

export function fxToCss(fx: Fx | undefined, height: number): string {
  if (!fx) return "none";
  const blurPx = (fx.blur * height) / 500;
  const parts = [
    `brightness(${fx.brightness})`,
    `contrast(${fx.contrast})`,
    `saturate(${fx.saturation})`,
  ];
  if (blurPx > 0.05) parts.push(`blur(${blurPx.toFixed(2)}px)`);
  return parts.join(" ");
}

export function fxToPreviewCss(
  fx: Fx | undefined,
  height: number,
  segId?: string
): string {
  const base = fxToCss(fx, height);
  if (segId && hasGrade(fx)) return `url(#${gradeId(segId)}) ${base}`;
  return base;
}