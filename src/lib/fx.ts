import type { Fx } from "../store/editorStore";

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