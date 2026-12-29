/**
 * Cinematic LUT pack (CC0) — Premiere/Resolve-style .cube files generated
 * from pure colour math (no downloads, no samples). Deterministic, so the
 * prebuild regenerates byte-identical files. 21³ sampling with smooth
 * curves + trilinear interpolation in the player keeps gradients clean.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "public", "luts");
mkdirSync(OUT, { recursive: true });
const SIZE = 21;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const smooth = (x) => x * x * (3 - 2 * x);

/**
 * Recipe fields (all optional):
 *  matrix    3x3 channel mix applied first
 *  pow       per-channel exponent ( <1 lifts, >1 darkens)
 *  gain/lift per-channel multipliers/offsets
 *  contrast  smoothstep blend amount (-1..1)
 *  saturation luma-mix factor
 *  shadowTint/highTint [r,g,b] offsets weighted by (1-luma)^2 / luma^2
 *  mono      collapse to luminance (after contrast)
 */
function grade([r, g, b], cfg) {
  let [r1, g1, b1] = [r, g, b];
  if (cfg.matrix) {
    const m = cfg.matrix;
    [r1, g1, b1] = [
      m[0] * r + m[1] * g + m[2] * b,
      m[3] * r + m[4] * g + m[5] * b,
      m[6] * r + m[7] * g + m[8] * b,
    ];
  }
  const pow = cfg.pow ?? 1;
  const gain = cfg.gain ?? [1, 1, 1];
  const lift = cfg.lift ?? [0, 0, 0];
  r1 = Math.pow(clamp01(r1), pow) * gain[0] + lift[0];
  g1 = Math.pow(clamp01(g1), pow) * gain[1] + lift[1];
  b1 = Math.pow(clamp01(b1), pow) * gain[2] + lift[2];

  const cAmt = cfg.contrast ?? 0;
  if (cAmt !== 0) {
    r1 += (smooth(clamp01(r1)) - r1) * cAmt;
    g1 += (smooth(clamp01(g1)) - g1) * cAmt;
    b1 += (smooth(clamp01(b1)) - b1) * cAmt;
  }

  let lum = luma(r1, g1, b1);
  const sat = cfg.saturation ?? 1;
  if (sat !== 1) {
    r1 = lum + (r1 - lum) * sat;
    g1 = lum + (g1 - lum) * sat;
    b1 = lum + (b1 - lum) * sat;
    lum = luma(r1, g1, b1);
  }

  if (cfg.shadowTint) {
    const w = (1 - lum) * (1 - lum);
    r1 += cfg.shadowTint[0] * w;
    g1 += cfg.shadowTint[1] * w;
    b1 += cfg.shadowTint[2] * w;
  }
  if (cfg.highTint) {
    const w = lum * lum;
    r1 += cfg.highTint[0] * w;
    g1 += cfg.highTint[1] * w;
    b1 += cfg.highTint[2] * w;
  }

  if (cfg.mono) {
    const m = clamp01(luma(r1, g1, b1));
    r1 = m * (cfg.monoTint?.[0] ?? 1);
    g1 = m * (cfg.monoTint?.[1] ?? 1);
    b1 = m * (cfg.monoTint?.[2] ?? 1);
  }
  return [clamp01(r1), clamp01(g1), clamp01(b1)];
}

const LUTS = [
  {
    id: "teal-orange",
    name: "Teal & Orange",
    blurb: "Blockbuster look — teal shadows, warm skin highlights",
    cfg: {
      contrast: 0.35,
      saturation: 1.15,
      pow: 0.96,
      shadowTint: [-0.03, -0.015, 0.055],
      highTint: [0.055, 0.018, -0.035],
    },
  },
  {
    id: "blockbuster",
    name: "Blockbuster",
    blurb: "Big-screen contrast with deep teal shadows",
    cfg: {
      contrast: 0.5,
      saturation: 1.28,
      pow: 1.0,
      gain: [1.02, 1.04, 1.0],
      shadowTint: [-0.045, -0.01, 0.07],
      highTint: [0.07, 0.025, -0.05],
    },
  },
  {
    id: "bleach-bypass",
    name: "Bleach Bypass",
    blurb: "Silvered, desaturated, high-contrast grit",
    cfg: {
      contrast: 0.55,
      saturation: 0.45,
      pow: 1.06,
      lift: [0.02, 0.02, 0.025],
      shadowTint: [-0.01, 0.0, 0.02],
    },
  },
  {
    id: "noir",
    name: "Noir",
    blurb: "Hard black-and-white, crushed shadows",
    cfg: {
      mono: true,
      contrast: 0.72,
      pow: 1.18,
      monoTint: [1.0, 0.985, 0.955],
    },
  },
  {
    id: "vintage-film",
    name: "Vintage Film",
    blurb: "Faded old-film warmth with lifted blacks",
    cfg: {
      contrast: 0.12,
      saturation: 0.82,
      pow: 0.9,
      lift: [0.075, 0.07, 0.055],
      shadowTint: [0.0, 0.02, -0.01],
      highTint: [0.05, 0.03, -0.02],
    },
  },
  {
    id: "cross-process",
    name: "Cross Process",
    blurb: "Chemical colour shifts — green shadows, magenta highs",
    cfg: {
      matrix: [1.12, -0.12, 0.08, 0.02, 1.06, -0.04, 0.16, -0.02, 0.88],
      contrast: 0.3,
      saturation: 1.05,
      shadowTint: [-0.01, 0.035, 0.0],
      highTint: [0.045, -0.01, 0.03],
    },
  },
  {
    id: "golden-hour",
    name: "Golden Hour",
    blurb: "Sunset warmth, glowing highlights, gentle contrast",
    cfg: {
      contrast: 0.18,
      saturation: 1.12,
      pow: 0.94,
      gain: [1.06, 1.02, 0.9],
      lift: [0.03, 0.02, 0.0],
      highTint: [0.07, 0.035, -0.045],
    },
  },
  {
    id: "moody-berlin",
    name: "Moody Berlin",
    blurb: "Cold desaturated greys and steel blues",
    cfg: {
      contrast: 0.42,
      saturation: 0.55,
      pow: 1.05,
      gain: [0.94, 1.0, 1.08],
      shadowTint: [-0.015, 0.0, 0.035],
      highTint: [0.0, 0.005, 0.025],
    },
  },
  {
    id: "cyberpunk-neon",
    name: "Cyberpunk Neon",
    blurb: "Magenta highs, cyan shadows, pushed saturation",
    cfg: {
      contrast: 0.45,
      saturation: 1.5,
      pow: 1.02,
      shadowTint: [-0.03, 0.02, 0.06],
      highTint: [0.06, -0.02, 0.05],
    },
  },
  {
    id: "seventies-warm",
    name: "70s Warm",
    blurb: "Retro warmth, soft contrast, lifted blacks",
    cfg: {
      contrast: 0.08,
      saturation: 0.95,
      pow: 0.92,
      gain: [1.05, 1.0, 0.92],
      lift: [0.06, 0.045, 0.025],
      highTint: [0.045, 0.02, -0.03],
    },
  },
  {
    id: "arctic-cold",
    name: "Arctic Cold",
    blurb: "Icy blue highlights, deep cold shadows",
    cfg: {
      contrast: 0.3,
      saturation: 0.62,
      pow: 1.02,
      gain: [0.9, 1.0, 1.12],
      shadowTint: [-0.02, 0.005, 0.05],
      highTint: [-0.01, 0.02, 0.055],
    },
  },
  {
    id: "romantic-soft",
    name: "Romantic Soft",
    blurb: "Soft contrast, rosy highlights — weddings & romance",
    cfg: {
      contrast: -0.14,
      saturation: 1.06,
      pow: 0.95,
      lift: [0.045, 0.03, 0.03],
      shadowTint: [0.02, -0.005, 0.005],
      highTint: [0.05, 0.015, 0.01],
    },
  },
];

const fmt = (v) => clamp01(v).toFixed(5);
const manifest = [];

for (const lut of LUTS) {
  const lines = [
    "# Cutroom cinematic LUT pack (CC0) — generated by scripts/gen-luts.mjs",
    `TITLE "${lut.name}"`,
    `LUT_3D_SIZE ${SIZE}`,
    "DOMAIN_MIN 0.0 0.0 0.0",
    "DOMAIN_MAX 1.0 1.0 1.0",
  ];
  for (let bi = 0; bi < SIZE; bi++) {
    const b = bi / (SIZE - 1);
    for (let gi = 0; gi < SIZE; gi++) {
      const g = gi / (SIZE - 1);
      for (let ri = 0; ri < SIZE; ri++) {
        const r = ri / (SIZE - 1);
        const [or_, og, ob] = grade([r, g, b], lut.cfg);
        lines.push(`${fmt(or_)} ${fmt(og)} ${fmt(ob)}`);
      }
    }
  }
  const file = `/luts/${lut.id}.cube`;
  writeFileSync(join(OUT, `${lut.id}.cube`), `${lines.join("\n")}\n`);
  manifest.push({
    id: `builtin-${lut.id}`,
    name: lut.name,
    file,
    blurb: lut.blurb,
  });
  console.log(`generated ${lut.id}.cube (${SIZE}³)`);
}

writeFileSync(join(OUT, "index.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`done: ${manifest.length} cinematic LUTs + index.json`);
