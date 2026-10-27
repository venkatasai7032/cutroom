import type { Fx } from "../store/editorStore";

const n = (v: number | undefined) => (v ?? 0) / 100;

export const gradeId = (segId: string) => `cr-g-${segId}`;

export function hasGrade(fx?: Fx): boolean {
  if (!fx) return false;
  return (
    (fx.temperature ?? 0) !== 0 ||
    (fx.tint ?? 0) !== 0 ||
    (fx.highlights ?? 0) !== 0 ||
    (fx.shadows ?? 0) !== 0 ||
    (fx.sharpen ?? 0) !== 0
  );
}

export function gradeParams(fx: Fx) {
  const t = n(fx.temperature);
  const ti = n(fx.tint);
  const hi = n(fx.highlights);
  const sh = n(fx.shadows);
  return {
    rMul: Math.max(0, 1 + 0.25 * t + 0.05 * ti),
    gMul: Math.max(0, 1 - 0.2 * ti + 0.04 * t),
    bMul: Math.max(0, 1 - 0.25 * t + 0.05 * ti),
    table: [0, 0.25 + 0.12 * sh, 0.5, 0.75 + 0.12 * hi, 1],
    sharp: n(fx.sharpen) * 0.8,
  };
}

function tone(x: number, table: number[]) {
  const pos = Math.min(3.9999, Math.max(0, x * 4));
  const i = Math.floor(pos);
  const f = pos - i;
  return table[i] + (table[i + 1] - table[i]) * f;
}

export function applyGradePixels(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  fx?: Fx
) {
  if (!fx || !hasGrade(fx)) return;
  const p = gradeParams(fx);
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;

  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) lut[i] = tone(i / 255, p.table) * 255;

  for (let i = 0; i < d.length; i += 4) {
    d[i] = lut[Math.min(255, Math.round(d[i] * p.rMul))];
    d[i + 1] = lut[Math.min(255, Math.round(d[i + 1] * p.gMul))];
    d[i + 2] = lut[Math.min(255, Math.round(d[i + 2] * p.bMul))];
  }

  if (p.sharp > 0.001) {
    const src = new Uint8ClampedArray(d);
    const a = p.sharp;
    const c0 = 1 + 4 * a;
    const rowBytes = W * 4;
    for (let y = 0; y < H; y++) {
      const yu = (y > 0 ? y - 1 : y) * rowBytes;
      const yd = (y < H - 1 ? y + 1 : y) * rowBytes;
      const yc = y * rowBytes;
      for (let x = 0; x < W; x++) {
        const xl = (x > 0 ? x - 1 : x) * 4;
        const xr = (x < W - 1 ? x + 1 : x) * 4;
        const xc = x * 4;
        for (let c = 0; c < 3; c++) {
          d[yc + xc + c] =
            c0 * src[yc + xc + c] -
            a *
              (src[yu + xc + c] +
                src[yd + xc + c] +
                src[yc + xl + c] +
                src[yc + xr + c]);
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function drawVignette(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  fx?: Fx
) {
  const v = (fx?.vignette ?? 0) / 100;
  if (v <= 0) return;
  const g = ctx.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.25,
    W / 2,
    H / 2,
    Math.hypot(W, H) / 2
  );
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${0.85 * v})`);
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export function vignetteCss(fx: Fx | undefined, w: number, h: number): string {
  const v = (fx?.vignette ?? 0) / 100;
  if (v <= 0 || w <= 0 || h <= 0) return "none";
  const inner = Math.min(w, h) * 0.25;
  const outer = Math.hypot(w, h) / 2;
  return `radial-gradient(circle at 50% 50%, rgba(0,0,0,0) ${inner}px, rgba(0,0,0,${0.85 * v}) ${outer}px)`;
}