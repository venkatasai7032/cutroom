import type { Chroma } from "../store/editorStore";

export const DEFAULT_CHROMA: Chroma = {
  enabled: false,
  color: "#00ff00",
  similarity: 0.2,
  smoothness: 0.1,
};

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toCb = (r: number, g: number, b: number) =>
  -0.168736 * r - 0.331264 * g + 0.5 * b;
const toCr = (r: number, g: number, b: number) =>
  0.5 * r - 0.418688 * g - 0.081312 * b;

export function applyChroma(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c: Chroma
) {
  const [kr, kg, kb] = hexToRgb(c.color);
  const kcb = toCb(kr, kg, kb);
  const kcr = toCr(kr, kg, kb);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const sim = c.similarity;
  const smooth = Math.max(0.001, c.smoothness);
  const keyIsGreen = kg >= kr && kg >= kb;
  const keyIsBlue = kb > kg && kb >= kr;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const dcb = toCb(r, g, b) - kcb;
    const dcr = toCr(r, g, b) - kcr;
    const dist = Math.sqrt(dcb * dcb + dcr * dcr) / 255;
    let a = (dist - sim) / smooth;
    a = a < 0 ? 0 : a > 1 ? 1 : a;
    if (a < 1) {
      // despill: edge pixules lo key colour spill ni taggistundi
      if (keyIsGreen) d[i + 1] = Math.min(g, Math.max(r, b));
      else if (keyIsBlue) d[i + 2] = Math.min(b, Math.max(r, g));
    }
    d[i + 3] = d[i + 3] * a;
  }
  ctx.putImageData(img, 0, 0);
}