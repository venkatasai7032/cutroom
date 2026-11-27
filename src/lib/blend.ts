/** Blend modes for overlay layers — shared between preview and canvas export. */
export const BLEND_MODES: { id: string; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "screen", label: "Screen (add glow)" },
  { id: "lighter", label: "Add" },
  { id: "multiply", label: "Multiply" },
  { id: "overlay", label: "Overlay" },
  { id: "soft-light", label: "Soft light" },
  { id: "hard-light", label: "Hard light" },
  { id: "lighten", label: "Lighten" },
  { id: "darken", label: "Darken" },
  { id: "color-dodge", label: "Color dodge" },
  { id: "difference", label: "Difference" },
  { id: "exclusion", label: "Exclusion" },
];

/** CSS value for preview; '' means default. */
export const blendToCss = (blend?: string): string =>
  blend && blend !== "normal" && blend !== "source-over" ? blend : "normal";

/** Canvas globalCompositeOperation value for export. */
export const blendToCanvas = (blend?: string): GlobalCompositeOperation => {
  switch (blend) {
    case "screen":
      return "screen";
    case "lighter":
      return "lighter";
    case "multiply":
      return "multiply";
    case "overlay":
      return "overlay";
    case "soft-light":
      return "soft-light";
    case "hard-light":
      return "hard-light";
    case "lighten":
      return "lighten";
    case "darken":
      return "darken";
    case "color-dodge":
      return "color-dodge";
    case "difference":
      return "difference";
    case "exclusion":
      return "exclusion";
    default:
      return "source-over";
  }
};
