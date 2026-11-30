/** Shared export presets: one place for the bitrate maths and the sizes. */
export const QUALITIES = [
  { id: "small", label: "Small file", bpp: 0.05 },
  { id: "balanced", label: "Balanced", bpp: 0.09 },
  { id: "high", label: "High", bpp: 0.14 },
  { id: "max", label: "Max", bpp: 0.2 },
] as const;

export type QualityId = (typeof QUALITIES)[number]["id"];

export const SCALES = [
  { value: 720, label: "720p" },
  { value: 1080, label: "1080p · Free" },
  { value: 1440, label: "2K · Pro" },
  { value: 2160, label: "4K · Pro" },
] as const;

export function bitrateFor(shortSide: number, fps: number, quality: QualityId): number {
  const q = QUALITIES.find((x) => x.id === quality) ?? QUALITIES[2];
  return Math.round(shortSide * shortSide * fps * q.bpp);
}

/** “cutroom-1080p-9x16.mp4” style names; aspect colons are not filename safe. */
export function exportFileName(
  shortSide: number,
  format: "mp4" | "webm" | "gif",
  aspect?: string
): string {
  if (format === "gif") return "cutroom-animation.gif";
  const part = aspect && aspect !== "original" ? `-${aspect.replace(":", "x")}` : "";
  return `cutroom-${shortSide}p${part}.${format}`;
}
