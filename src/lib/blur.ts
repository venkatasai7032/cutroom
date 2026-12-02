/**
 * Separable box blur used where canvas `filter` is missing (older Safari) or
 * where we need to blur only the alpha channel of a mask.
 */
export function boxBlurAlpha(
  data: Uint8ClampedArray,
  W: number,
  H: number,
  radius: number,
  passes = 3
) {
  const r = Math.max(0, Math.round(radius));
  if (r < 1) return data;
  const tmp = new Uint8ClampedArray(W * H);
  // Work on alpha only — mask canvases are white with alpha.
  for (let i = 0, p = 3; i < W * H; i++, p += 4) tmp[i] = data[p];

  const blurPass = (src: Uint8ClampedArray, dst: Uint8ClampedArray, horizontal: boolean) => {
    const outer = horizontal ? H : W;
    const inner = horizontal ? W : H;
    const stride = horizontal ? 1 : W;
    for (let o = 0; o < outer; o++) {
      const base = horizontal ? o * W : o;
      let sum = 0;
      // Prime the window.
      const at = (i: number) => {
        const clamped = Math.max(0, Math.min(inner - 1, i));
        return src[base + clamped * stride];
      };
      for (let k = -r; k <= r; k++) sum += at(k);
      for (let i = 0; i < inner; i++) {
        dst[base + i * stride] = sum / (2 * r + 1);
        sum += at(i + r + 1) - at(i - r);
      }
    }
  };

  let src = tmp;
  let dst = new Uint8ClampedArray(W * H);
  for (let p = 0; p < passes; p++) {
    blurPass(src, dst, true);
    const mid = src;
    src = dst;
    dst = mid;
    blurPass(src, dst, false);
    const mid2 = src;
    src = dst;
    dst = mid2;
  }
  for (let i = 0, p = 3; i < W * H; i++, p += 4) data[p] = src[i];
  return data;
}

/** Feature-detect canvas 2D filters (Safari < 18 lacks them). */
export function canvasFiltersSupported(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return false;
    ctx.filter = "blur(1px)";
    return ctx.filter === "blur(1px)";
  } catch {
    return false;
  }
}
