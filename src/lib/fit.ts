export type FitMode = "natural" | "cover" | "contain" | "stretch";

/** The part of the source that fills the box for a given fit mode. */
export function fitSourceRect(
  sw: number,
  sh: number,
  dw: number,
  dh: number,
  fit: FitMode = "natural"
): { sx: number; sy: number; sw: number; sh: number } {
  if (fit !== "cover" || sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) {
    return { sx: 0, sy: 0, sw, sh };
  }
  const srcAR = sw / sh;
  const boxAR = dw / dh;
  if (srcAR > boxAR) {
    const w = sh * boxAR;
    return { sx: (sw - w) / 2, sy: 0, sw: w, sh };
  }
  const h = sw / boxAR;
  return { sx: 0, sy: (sh - h) / 2, sw, sh: h };
}

/** Where the source is painted inside the box (letterboxing for contain). */
export function fitDestRect(
  sw: number,
  sh: number,
  dw: number,
  dh: number,
  fit: FitMode = "natural"
): { dx: number; dy: number; dw: number; dh: number } {
  if (fit !== "contain" || sw <= 0 || sh <= 0) {
    return { dx: 0, dy: 0, dw, dh };
  }
  const srcAR = sw / sh;
  const boxAR = dw / dh;
  if (srcAR > boxAR) {
    const h = dw / srcAR;
    return { dx: 0, dy: (dh - h) / 2, dw, dh: h };
  }
  const w = dh * srcAR;
  return { dx: (dw - w) / 2, dy: 0, dw: w, dh };
}

/** Canvas helper that draws a source into a box using the fit mode. */
export function drawFitted(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  fit: FitMode = "natural"
) {
  if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) return;
  if (fit === "natural" || fit === "stretch") {
    ctx.drawImage(source, dx, dy, dw, dh);
    return;
  }
  const src = fitSourceRect(sw, sh, dw, dh, fit);
  const dst = fitDestRect(sw, sh, dw, dh, fit);
  ctx.drawImage(
    source,
    src.sx,
    src.sy,
    src.sw,
    src.sh,
    dx + dst.dx,
    dy + dst.dy,
    dst.dw,
    dst.dh
  );
}

export const CSS_OBJECT_FIT: Record<FitMode, "fill" | "cover" | "contain"> = {
  natural: "fill",
  stretch: "fill",
  cover: "cover",
  contain: "contain",
};
