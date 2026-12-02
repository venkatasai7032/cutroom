/** Split-screen layouts: the main clip plus one overlay layer share the frame. */

export type SplitPreset = "side-by-side" | "stacked" | "pip-corner";

/** Transform for the timeline clip (scale 1 = full frame, x/y in % of frame). */
export type ClipLayout = { scale: number; x: number; y: number };

/** Pose for an overlay (x/y are its centre in %, scale 1 = full width). */
export type OverlayLayout = { x: number; y: number; scale: number };

export const SPLIT_PRESETS: { id: SplitPreset; label: string }[] = [
  { id: "side-by-side", label: "Side by side" },
  { id: "stacked", label: "Top / bottom" },
  { id: "pip-corner", label: "Picture in picture" },
];

export function splitLayout(preset: SplitPreset): {
  clip: ClipLayout;
  overlay: OverlayLayout;
} {
  switch (preset) {
    case "stacked":
      return {
        clip: { scale: 0.5, x: 0, y: -25 },
        overlay: { x: 50, y: 75, scale: 0.5 },
      };
    case "pip-corner":
      return {
        clip: { scale: 1, x: 0, y: 0 },
        overlay: { x: 80, y: 20, scale: 0.32 },
      };
    case "side-by-side":
    default:
      return {
        clip: { scale: 0.5, x: -25, y: 0 },
        overlay: { x: 75, y: 50, scale: 0.5 },
      };
  }
}

export function describeSplit(preset: SplitPreset): string {
  switch (preset) {
    case "stacked":
      return "Clip on top, layer below";
    case "pip-corner":
      return "Clip full frame, layer in the corner";
    default:
      return "Clip on the left, layer on the right";
  }
}
