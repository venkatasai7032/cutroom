export type AspectId = "original" | "9:16" | "16:9" | "1:1" | "4:5" | "21:9";

export const ASPECTS: { id: AspectId; label: string; ratio: number | null }[] = [
  { id: "original", label: "Original", ratio: null },
  { id: "9:16", label: "9:16 Reels / Shorts", ratio: 9 / 16 },
  { id: "16:9", label: "16:9 YouTube", ratio: 16 / 9 },
  { id: "1:1", label: "1:1 Square", ratio: 1 },
  { id: "4:5", label: "4:5 Instagram", ratio: 4 / 5 },
  { id: "21:9", label: "21:9 Cinema", ratio: 21 / 9 },
];

export function resolveRatio(
  aspect: AspectId,
  first?: { width: number; height: number } | null
): number {
  const found = ASPECTS.find((a) => a.id === aspect);
  if (found?.ratio) return found.ratio;
  if (first && first.width > 0 && first.height > 0) {
    return first.width / first.height;
  }
  return 9 / 16;
}