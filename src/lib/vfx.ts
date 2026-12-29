/**
 * Procedural film VFX overlays: deterministic (closed-form in time)
 * particle/bolt/splatter engines drawn straight to a 2D canvas. The
 * same drawVfxFrame runs in the live preview and the exporter, so what
 * you scrub is what exports — no media files involved.
 */

export type VfxBlend = "screen" | "normal";

export type ParticleCfg = {
  count: number;
  origin: { x: number; y: number };
  spreadX: number;
  spreadY: number;
  velX: [number, number];
  velY: [number, number];
  gravityY: number;
  life: [number, number];
  size: [number, number];
  ramp: [string, string, string, string];
  alpha: number;
  turbulence: number;
  mode?: "continuous" | "burst";
  period?: number;
  stretch?: number;
};

export type VfxEngine =
  | { kind: "particles"; cfg: ParticleCfg }
  | { kind: "bolt"; interval: number; branches: number; flash: number; color: string }
  | { kind: "arcs"; interval: number; rays: number; color: string; core: string }
  | { kind: "splatter"; count: number; color: string; dark: string; drips: number; cracks: boolean; elongate: number; originY: number }
  | { kind: "ring"; period: number; color: string; squash: number }
  | { kind: "fall"; count: number; shape: "line" | "dot" | "flake"; speed: [number, number]; wind: number; size: [number, number]; color: string; alpha: number; sway: number }
  | { kind: "sparkle"; count: number; color: string; burst: boolean }
  | { kind: "portal"; arms: number; spin: number; color: string; inner: string }
  | { kind: "explosion"; period: number };

export type VfxVariant = {
  id: string;
  category: string;
  name: string;
  blurb: string;
  blend: VfxBlend;
  scale: number;
  duration: number;
  fit?: "cover";
  engine: VfxEngine;
};

export const VFX_CATEGORIES: { id: string; name: string; icon: string }[] = [
  { id: "fire", name: "Fire", icon: "🔥" },
  { id: "lightning", name: "Lightning", icon: "⚡" },
  { id: "smoke", name: "Smoke & Dust", icon: "💨" },
  { id: "explosion", name: "Explosions", icon: "💥" },
  { id: "blood", name: "Blood & Hits", icon: "🩸" },
  { id: "magic", name: "Magic", icon: "✨" },
  { id: "weather", name: "Weather", icon: "🌧️" },
];

const FIRE_RAMP: [string, string, string, string] = ["#fff3b0", "#ffb703", "#fb8500", "#9d0208"];
const EMBER_RAMP: [string, string, string, string] = ["#ffe8a3", "#ffb703", "#fb8500", "#786000"];
const SMOKE_RAMP: [string, string, string, string] = ["#d9d9d9", "#a8a8a8", "#707070", "#454545"];
const STEAM_RAMP: [string, string, string, string] = ["#ffffff", "#e9e9e9", "#d2d2d2", "#bcbcbc"];
const DUST_RAMP: [string, string, string, string] = ["#d8c49a", "#b89a68", "#8f744a", "#665233"];

export const VFX_VARIANTS: VfxVariant[] = [
  // ---- FIRE ----
  {
    id: "campfire", category: "fire", name: "Campfire", blurb: "Steady rising flames + embers",
    blend: "screen", scale: 0.85, duration: 6,
    engine: { kind: "particles", cfg: {
      count: 90, origin: { x: 0.5, y: 0.92 }, spreadX: 0.3, spreadY: 0.04,
      velX: [-0.04, 0.04], velY: [-0.55, -0.3], gravityY: -0.12,
      life: [0.7, 1.4], size: [0.05, 0.13], ramp: FIRE_RAMP, alpha: 0.85, turbulence: 0.05,
    } },
  },
  {
    id: "inferno", category: "fire", name: "Inferno", blurb: "Tall turbulent wall of flame",
    blend: "screen", scale: 1, duration: 5, fit: "cover",
    engine: { kind: "particles", cfg: {
      count: 140, origin: { x: 0.5, y: 1.0 }, spreadX: 0.45, spreadY: 0.05,
      velX: [-0.07, 0.07], velY: [-0.95, -0.55], gravityY: -0.18,
      life: [0.6, 1.2], size: [0.09, 0.2], ramp: FIRE_RAMP, alpha: 0.9, turbulence: 0.09,
    } },
  },
  {
    id: "fireball-burst", category: "fire", name: "Fireball Burst", blurb: "Ignites outward, then dies down",
    blend: "screen", scale: 0.8, duration: 2.4,
    engine: { kind: "particles", cfg: {
      count: 70, origin: { x: 0.5, y: 0.55 }, spreadX: 0.04, spreadY: 0.04,
      velX: [-0.4, 0.4], velY: [-0.45, 0.25], gravityY: -0.25,
      life: [0.5, 1.0], size: [0.06, 0.16], ramp: FIRE_RAMP, alpha: 0.95, turbulence: 0.03,
      mode: "burst", period: 2.4,
    } },
  },
  {
    id: "ember-rise", category: "fire", name: "Ember Rise", blurb: "Slow drifting sparks floating up",
    blend: "screen", scale: 0.9, duration: 6,
    engine: { kind: "particles", cfg: {
      count: 60, origin: { x: 0.5, y: 0.95 }, spreadX: 0.4, spreadY: 0.08,
      velX: [-0.05, 0.05], velY: [-0.28, -0.12], gravityY: -0.02,
      life: [1.8, 3.2], size: [0.008, 0.022], ramp: EMBER_RAMP, alpha: 0.9, turbulence: 0.07,
      stretch: 1.6,
    } },
  },
  {
    id: "flame-jet", category: "fire", name: "Flame Jet", blurb: "Horizontal jet of fire from the side",
    blend: "screen", scale: 0.9, duration: 3,
    engine: { kind: "particles", cfg: {
      count: 80, origin: { x: 0.06, y: 0.5 }, spreadX: 0.03, spreadY: 0.1,
      velX: [0.7, 1.2], velY: [-0.16, 0.16], gravityY: -0.35,
      life: [0.35, 0.7], size: [0.05, 0.12], ramp: FIRE_RAMP, alpha: 0.9, turbulence: 0.04,
      stretch: 1.8,
    } },
  },
  // ---- LIGHTNING ----
  {
    id: "bolt-strike", category: "lightning", name: "Bolt Strike", blurb: "Single jagged bolt with flash",
    blend: "screen", scale: 1, duration: 4, fit: "cover",
    engine: { kind: "bolt", interval: 1.7, branches: 2, flash: 0.5, color: "#bfe3ff" },
  },
  {
    id: "storm-strikes", category: "lightning", name: "Storm Strikes", blurb: "Rapid multi-bolt storm flashes",
    blend: "screen", scale: 1, duration: 5, fit: "cover",
    engine: { kind: "bolt", interval: 0.55, branches: 4, flash: 0.65, color: "#cfe8ff" },
  },
  {
    id: "electric-arcs", category: "lightning", name: "Electric Arcs", blurb: "Crackling arcs around a core",
    blend: "screen", scale: 0.7, duration: 4,
    engine: { kind: "arcs", interval: 0.09, rays: 7, color: "#7dd3fc", core: "#38bdf8" },
  },
  {
    id: "plasma-surge", category: "lightning", name: "Plasma Surge", blurb: "Violent violet plasma crackle",
    blend: "screen", scale: 0.8, duration: 4,
    engine: { kind: "arcs", interval: 0.06, rays: 10, color: "#c4b5fd", core: "#a78bfa" },
  },
  // ---- SMOKE ----
  {
    id: "fog-bank", category: "smoke", name: "Fog Bank", blurb: "Slow ground fog drifting across",
    blend: "normal", scale: 1, duration: 8, fit: "cover",
    engine: { kind: "particles", cfg: {
      count: 42, origin: { x: 0.5, y: 0.78 }, spreadX: 0.55, spreadY: 0.12,
      velX: [-0.035, 0.035], velY: [-0.012, 0.012], gravityY: 0,
      life: [3.5, 6], size: [0.3, 0.55], ramp: SMOKE_RAMP, alpha: 0.16, turbulence: 0.02,
    } },
  },
  {
    id: "smoke-wisp", category: "smoke", name: "Smoke Wisp", blurb: "Curling smoke rising and thinning",
    blend: "normal", scale: 0.8, duration: 6,
    engine: { kind: "particles", cfg: {
      count: 55, origin: { x: 0.5, y: 0.95 }, spreadX: 0.16, spreadY: 0.03,
      velX: [-0.03, 0.03], velY: [-0.4, -0.22], gravityY: 0.01,
      life: [1.6, 3], size: [0.06, 0.2], ramp: SMOKE_RAMP, alpha: 0.4, turbulence: 0.08,
    } },
  },
  {
    id: "dust-storm", category: "smoke", name: "Dust Storm", blurb: "Fast horizontal dust streaks",
    blend: "normal", scale: 1, duration: 5, fit: "cover",
    engine: { kind: "particles", cfg: {
      count: 90, origin: { x: 0.5, y: 0.65 }, spreadX: 0.7, spreadY: 0.45,
      velX: [0.55, 1.05], velY: [-0.04, 0.04], gravityY: 0.02,
      life: [0.5, 1.1], size: [0.08, 0.2], ramp: DUST_RAMP, alpha: 0.3, turbulence: 0.03,
      stretch: 2.6,
    } },
  },
  {
    id: "steam-vent", category: "smoke", name: "Steam Vent", blurb: "White steam jetting upward",
    blend: "normal", scale: 0.75, duration: 4,
    engine: { kind: "particles", cfg: {
      count: 50, origin: { x: 0.5, y: 0.95 }, spreadX: 0.07, spreadY: 0.03,
      velX: [-0.05, 0.05], velY: [-0.8, -0.5], gravityY: 0.06,
      life: [0.8, 1.5], size: [0.05, 0.16], ramp: STEAM_RAMP, alpha: 0.5, turbulence: 0.05,
    } },
  },
  // ---- EXPLOSIONS ----
  {
    id: "fireball-boom", category: "explosion", name: "Fireball Boom", blurb: "Flash, fireball, smoke and ring",
    blend: "screen", scale: 0.95, duration: 2.2,
    engine: { kind: "explosion", period: 2.2 },
  },
  {
    id: "shockwave", category: "explosion", name: "Shockwave Ring", blurb: "Expanding pressure ring pulses",
    blend: "screen", scale: 1, duration: 3, fit: "cover",
    engine: { kind: "ring", period: 1.6, color: "#e0f2fe", squash: 0.55 },
  },
  {
    id: "debris-burst", category: "explosion", name: "Debris Burst", blurb: "Sparks and debris flying out",
    blend: "screen", scale: 0.85, duration: 1.8,
    engine: { kind: "particles", cfg: {
      count: 110, origin: { x: 0.5, y: 0.5 }, spreadX: 0.03, spreadY: 0.03,
      velX: [-0.9, 0.9], velY: [-0.9, 0.9], gravityY: 0.55,
      life: [0.4, 1.1], size: [0.012, 0.035], ramp: EMBER_RAMP, alpha: 0.95, turbulence: 0.01,
      mode: "burst", period: 1.8, stretch: 2.2,
    } },
  },
  {
    id: "muzzle-flash", category: "explosion", name: "Muzzle Flash", blurb: "Sharp gun-flash star burst",
    blend: "screen", scale: 0.55, duration: 1.2,
    engine: { kind: "sparkle", count: 0, color: "#ffd166", burst: true },
  },
  // ---- BLOOD ----
  {
    id: "splatter-hit", category: "blood", name: "Splatter Hit", blurb: "Instant hit splatter with drips",
    blend: "normal", scale: 0.6, duration: 5,
    engine: { kind: "splatter", count: 70, color: "#8f0f14", dark: "#5d090d", drips: 0.18, cracks: false, elongate: 1, originY: 0.5 },
  },
  {
    id: "splatter-burst", category: "blood", name: "Splatter Burst", blurb: "Radial burst of droplets",
    blend: "normal", scale: 0.7, duration: 5,
    engine: { kind: "splatter", count: 90, color: "#9d1118", dark: "#660a0e", drips: 0.1, cracks: false, elongate: 2.2, originY: 0.5 },
  },
  {
    id: "blood-drip", category: "blood", name: "Blood Drip", blurb: "Slow drips running down the frame",
    blend: "normal", scale: 0.9, duration: 6,
    engine: { kind: "splatter", count: 26, color: "#8f0f14", dark: "#5d090d", drips: 0.85, cracks: false, elongate: 0.7, originY: 0.16 },
  },
  {
    id: "cracked-hit", category: "blood", name: "Cracked Hit", blurb: "Impact cracks with splatter",
    blend: "normal", scale: 0.65, duration: 5,
    engine: { kind: "splatter", count: 55, color: "#7d0d11", dark: "#4d0608", drips: 0.12, cracks: true, elongate: 1, originY: 0.5 },
  },
  // ---- MAGIC ----
  {
    id: "sparkle-burst", category: "magic", name: "Sparkle Burst", blurb: "Magical twinkling star burst",
    blend: "screen", scale: 0.85, duration: 4,
    engine: { kind: "sparkle", count: 26, color: "#fef08a", burst: true },
  },
  {
    id: "fairy-dust", category: "magic", name: "Fairy Dust", blurb: "Gentle floating golden sparkles",
    blend: "screen", scale: 0.95, duration: 6, fit: "cover",
    engine: { kind: "sparkle", count: 40, color: "#fde68a", burst: false },
  },
  {
    id: "portal-swirl", category: "magic", name: "Portal Swirl", blurb: "Rotating violet energy portal",
    blend: "screen", scale: 0.75, duration: 5,
    engine: { kind: "portal", arms: 3, spin: 1.6, color: "#a78bfa", inner: "#67e8f9" },
  },
  {
    id: "energy-aura", category: "magic", name: "Energy Aura", blurb: "Pulsing aura with rising energy",
    blend: "screen", scale: 0.8, duration: 5,
    engine: { kind: "particles", cfg: {
      count: 60, origin: { x: 0.5, y: 0.7 }, spreadX: 0.22, spreadY: 0.3,
      velX: [-0.03, 0.03], velY: [-0.5, -0.25], gravityY: -0.05,
      life: [1.2, 2.4], size: [0.06, 0.18], ramp: ["#a5f3fc", "#22d3ee", "#0ea5e9", "#0369a1"], alpha: 0.55, turbulence: 0.04,
    } },
  },
  // ---- WEATHER ----
  {
    id: "rain-storm", category: "weather", name: "Rain Storm", blurb: "Slanted driving rain",
    blend: "normal", scale: 1, duration: 6, fit: "cover",
    engine: { kind: "fall", count: 180, shape: "line", speed: [0.9, 1.4], wind: -0.12, size: [0.035, 0.07], color: "#bae6fd", alpha: 0.55, sway: 0 },
  },
  {
    id: "snowfall", category: "weather", name: "Snowfall", blurb: "Soft drifting snow",
    blend: "normal", scale: 1, duration: 8, fit: "cover",
    engine: { kind: "fall", count: 150, shape: "dot", speed: [0.06, 0.16], wind: 0.02, size: [0.004, 0.014], color: "#ffffff", alpha: 0.9, sway: 0.03 },
  },
  {
    id: "ash-fall", category: "weather", name: "Ash Fall", blurb: "Grey ash drifting down (aftermath)",
    blend: "normal", scale: 1, duration: 8, fit: "cover",
    engine: { kind: "fall", count: 120, shape: "flake", speed: [0.05, 0.13], wind: 0.03, size: [0.006, 0.016], color: "#9ca3af", alpha: 0.75, sway: 0.05 },
  },
  // ---- FIRE (extra) ----
  {
    id: "torch-flame", category: "fire", name: "Torch Flame", blurb: "Tall narrow flickering torch flame",
    blend: "screen", scale: 0.7, duration: 5,
    engine: { kind: "particles", cfg: {
      count: 75, origin: { x: 0.5, y: 0.95 }, spreadX: 0.07, spreadY: 0.03,
      velX: [-0.02, 0.02], velY: [-0.85, -0.5], gravityY: -0.1,
      life: [0.5, 1.0], size: [0.03, 0.09], ramp: FIRE_RAMP, alpha: 0.9, turbulence: 0.06,
    } },
  },
  // ---- LIGHTNING (extra) ----
  {
    id: "chain-lightning", category: "lightning", name: "Chain Lightning", blurb: "Branching bolts arcing across the sky",
    blend: "screen", scale: 1, duration: 5, fit: "cover",
    engine: { kind: "bolt", interval: 0.9, branches: 5, flash: 0.45, color: "#bae6fd" },
  },
  {
    id: "heat-lightning", category: "lightning", name: "Heat Lightning", blurb: "Distant silent flashes on the horizon",
    blend: "screen", scale: 1, duration: 6, fit: "cover",
    engine: { kind: "bolt", interval: 2.4, branches: 1, flash: 0.55, color: "#dbeafe" },
  },
  // ---- SMOKE (extra) ----
  {
    id: "smoke-pillar", category: "smoke", name: "Black Smoke", blurb: "Thick dark smoke column rising",
    blend: "normal", scale: 0.85, duration: 6,
    engine: { kind: "particles", cfg: {
      count: 70, origin: { x: 0.5, y: 0.98 }, spreadX: 0.1, spreadY: 0.03,
      velX: [-0.04, 0.04], velY: [-0.5, -0.28], gravityY: 0.02,
      life: [1.8, 3.2], size: [0.1, 0.26], ramp: ["#8a8a8a", "#5c5c5c", "#383838", "#1f1f1f"], alpha: 0.5, turbulence: 0.07,
    } },
  },
  {
    id: "smoke-curtain", category: "smoke", name: "Smoke Curtain", blurb: "Wall of smoke rolling across frame",
    blend: "normal", scale: 1, duration: 7, fit: "cover",
    engine: { kind: "particles", cfg: {
      count: 60, origin: { x: 0.3, y: 0.55 }, spreadX: 0.45, spreadY: 0.4,
      velX: [0.06, 0.14], velY: [-0.02, 0.02], gravityY: 0,
      life: [2.5, 4.5], size: [0.18, 0.4], ramp: SMOKE_RAMP, alpha: 0.22, turbulence: 0.03,
    } },
  },
  // ---- EXPLOSIONS (extra) ----
  {
    id: "ground-burst", category: "explosion", name: "Ground Burst", blurb: "Dirt and debris erupting upward",
    blend: "normal", scale: 0.9, duration: 2,
    engine: { kind: "particles", cfg: {
      count: 100, origin: { x: 0.5, y: 0.85 }, spreadX: 0.12, spreadY: 0.03,
      velX: [-0.35, 0.35], velY: [-0.9, -0.35], gravityY: 0.8,
      life: [0.5, 1.2], size: [0.02, 0.07], ramp: ["#e8d5b5", "#b08968", "#7f5539", "#4a3220"], alpha: 0.95, turbulence: 0.01,
      mode: "burst", period: 2, stretch: 1.4,
    } },
  },
  {
    id: "mega-blast", category: "explosion", name: "Mega Blast", blurb: "Huge slow-burning fireball",
    blend: "screen", scale: 1.05, duration: 3.2,
    engine: { kind: "explosion", period: 3.2 },
  },
  // ---- BLOOD (extra) ----
  {
    id: "knife-slash", category: "blood", name: "Knife Slash", blurb: "Horizontal slash streak with spray",
    blend: "normal", scale: 0.75, duration: 5,
    engine: { kind: "splatter", count: 85, color: "#9d1118", dark: "#660a0e", drips: 0.05, cracks: false, elongate: 3.4, originY: 0.5 },
  },
  {
    id: "blood-pool", category: "blood", name: "Blood Pool", blurb: "Spreading pool low in frame",
    blend: "normal", scale: 0.8, duration: 7,
    engine: { kind: "splatter", count: 45, color: "#8f0f14", dark: "#5d090d", drips: 0.5, cracks: false, elongate: 1.6, originY: 0.85 },
  },
  // ---- MAGIC (extra) ----
  {
    id: "fireflies", category: "magic", name: "Fireflies", blurb: "Drifting glowing green fireflies",
    blend: "screen", scale: 1, duration: 7, fit: "cover",
    engine: { kind: "sparkle", count: 34, color: "#bef264", burst: false },
  },
  {
    id: "chaos-portal", category: "magic", name: "Chaos Portal", blurb: "Fiery orange sorcery portal",
    blend: "screen", scale: 0.75, duration: 5,
    engine: { kind: "portal", arms: 4, spin: -2.1, color: "#fb923c", inner: "#fde68a" },
  },
  // ---- WEATHER (extra) ----
  {
    id: "hail-storm", category: "weather", name: "Hail Storm", blurb: "Fast pelting hailstones",
    blend: "normal", scale: 1, duration: 6, fit: "cover",
    engine: { kind: "fall", count: 170, shape: "dot", speed: [0.85, 1.35], wind: -0.08, size: [0.003, 0.009], color: "#e0f2fe", alpha: 0.85, sway: 0 },
  },
  {
    id: "drizzle", category: "weather", name: "Drizzle", blurb: "Fine misty rain",
    blend: "normal", scale: 1, duration: 7, fit: "cover",
    engine: { kind: "fall", count: 150, shape: "line", speed: [0.35, 0.55], wind: -0.04, size: [0.02, 0.04], color: "#bae6fd", alpha: 0.35, sway: 0 },
  },
  {
    id: "autumn-leaves", category: "weather", name: "Autumn Leaves", blurb: "Falling amber leaves",
    blend: "normal", scale: 1, duration: 8, fit: "cover",
    engine: { kind: "fall", count: 80, shape: "flake", speed: [0.07, 0.16], wind: 0.04, size: [0.01, 0.024], color: "#d97706", alpha: 0.9, sway: 0.06 },
  },
];

export function findVfxVariant(id: string): VfxVariant | undefined {
  return VFX_VARIANTS.find((v) => v.id === id);
}

/* ---------------- deterministic randomness ---------------- */

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable per-particle randoms from (seed, index, salt). */
function prand(seed: number, i: number, salt: number): number {
  let h = (seed ^ Math.imul(i + 1, 0x9e3779b9) ^ Math.imul(salt + 1, 0x85ebca6b)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return ((h >>> 0) % 100000) / 100000;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/* ---------------- soft sprite ---------------- */

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const spriteCache = new Map<string, HTMLCanvasElement | null>();

function softSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const hit = spriteCache.get(color);
  if (hit !== undefined) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (!g) {
    spriteCache.set(color, null);
    return null;
  }
  const [r, gg, b] = hexRgb(color);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(${r},${gg},${b},1)`);
  grad.addColorStop(0.4, `rgba(${r},${gg},${b},0.55)`);
  grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  spriteCache.set(color, c);
  return c;
}

function rampColor(ramp: string[], u: number): string {
  const seg = Math.min(2, Math.floor(u * 3));
  const f = u * 3 - seg;
  const a = hexRgb(ramp[seg]);
  const b = hexRgb(ramp[seg + 1]);
  const r = Math.round(lerp(a[0], b[0], f));
  const g = Math.round(lerp(a[1], b[1], f));
  const bl = Math.round(lerp(a[2], b[2], f));
  return `rgb(${r},${g},${bl})`;
}

function softDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
  angle = 0,
  stretch = 1,
) {
  if (alpha <= 0.004 || r <= 0.4) return;
  const spr = softSprite(color.startsWith("#") ? color : "#ffffff");
  ctx.save();
  ctx.globalAlpha = alpha;
  if (spr && color.startsWith("#")) {
    ctx.translate(x, y);
    if (angle !== 0 || stretch !== 1) {
      ctx.rotate(angle);
      ctx.scale(1, 1 / stretch);
    }
    ctx.drawImage(spr, -r, -r, r * 2, r * 2);
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ---------------- engines ---------------- */

function drawParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: ParticleCfg,
  seed: number,
  t: number,
) {
  const minWH = Math.min(w, h);
  const period = cfg.period ?? 0;
  for (let i = 0; i < cfg.count; i++) {
    const r1 = prand(seed, i, 1);
    const r2 = prand(seed, i, 2);
    const r3 = prand(seed, i, 3);
    const r4 = prand(seed, i, 4);
    const r5 = prand(seed, i, 5);
    const r6 = prand(seed, i, 6);
    const life = lerp(cfg.life[0], cfg.life[1], r1);
    let age: number;
    if (cfg.mode === "burst") {
      age = (t % Math.max(0.1, period)) + r6 * 0.06;
      if (age > life) continue;
    } else {
      age = (t + r2 * life) % life;
    }
    const u = clamp01(age / life);
    const ox = cfg.origin.x + (r3 - 0.5) * 2 * cfg.spreadX;
    const oy = cfg.origin.y + (r4 - 0.5) * 2 * cfg.spreadY;
    const vx = lerp(cfg.velX[0], cfg.velX[1], r5);
    const vy = lerp(cfg.velY[0], cfg.velY[1], r6);
    const turb = Math.sin(age * (3 + r1 * 4) + r2 * 6.28) * cfg.turbulence;
    const x = (ox + vx * age + turb) * w;
    const y = (oy + vy * age + 0.5 * cfg.gravityY * age * age) * h;
    if (x < -minWH * 0.4 || x > w + minWH * 0.4 || y < -minWH * 0.4 || y > h + minWH * 0.4) continue;
    const grow = u < 0.3 ? easeOut(u / 0.3) : 1 - ((u - 0.3) / 0.7) * 0.75;
    const sizeR = lerp(cfg.size[0], cfg.size[1], r2) * minWH * grow * (0.7 + 0.6 * r3);
    const alpha = cfg.alpha * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.8);
    const color = rampColor(cfg.ramp, u);
    const ang = Math.atan2(vy * h, vx * w);
    softDot(ctx, x, y, Math.max(0.5, sizeR), color, alpha, ang, cfg.stretch ?? 1);
  }
}

function boltPath(
  rng: () => number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  segs: number,
  jitter: number,
): [number, number][] {
  let pts: [number, number][] = [
    [x0, y0],
    [x1, y1],
  ];
  for (let s = 0; s < segs; s++) {
    const next: [number, number][] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const mx = (ax + bx) / 2 + (rng() - 0.5) * jitter * Math.pow(0.55, s + 1) * (bx - ax);
      const my = (ay + by) / 2 + (rng() - 0.5) * jitter * 0.4 * Math.pow(0.55, s + 1) * (by - ay) + (rng() - 0.5) * jitter * 8;
      next.push([mx, my], [bx, by]);
    }
    pts = next;
  }
  return pts;
}

function strokePath(ctx: CanvasRenderingContext2D, pts: [number, number][], width: number, color: string, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

function drawBolt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: Extract<VfxEngine, { kind: "bolt" }>,
  seed: number,
  t: number,
) {
  const slot = Math.floor(t / cfg.interval);
  const frac = (t / cfg.interval) % 1;
  const rng = mulberry((seed ^ Math.imul(slot + 1, 0x27d4eb2f)) >>> 0);
  const active = frac < 0.4;
  const decay = active ? 1 - frac / 0.4 : 0;
  const x0 = w * (0.3 + rng() * 0.4);
  const x1 = x0 + (rng() - 0.5) * w * 0.35;
  const y1 = h * (0.78 + rng() * 0.12);
  const main = boltPath(rng, x0, -h * 0.05, x1, y1, 4, 0.7);
  const glowA = (main.length ? 1 : 0) * (0.25 + 0.55 * decay) * (active ? 1 : 0.25);
  strokePath(ctx, main, Math.max(2, h * 0.014), cfg.color, glowA * 0.5);
  strokePath(ctx, main, Math.max(1, h * 0.005), "#ffffff", active ? 0.95 : 0.4);
  for (let bI = 0; bI < cfg.branches; bI++) {
    const from = main[2 + Math.floor(rng() * (main.length - 3))];
    if (!from) continue;
    const dir = rng() > 0.5 ? 1 : -1;
    const bx = from[0] + dir * w * (0.08 + rng() * 0.14);
    const by = from[1] + h * (0.1 + rng() * 0.22);
    const branch = boltPath(rng, from[0], from[1], bx, by, 3, 0.8);
    strokePath(ctx, branch, Math.max(1, h * 0.004), cfg.color, 0.55 * (active ? 1 : 0.4));
  }
  if (active && cfg.flash > 0) {
    ctx.save();
    ctx.globalAlpha = cfg.flash * decay * decay * 0.55;
    ctx.fillStyle = "#cfe8ff";
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  // Faint ambient glow between strikes so the frame never goes dead black.
  if (!active) {
    softDot(ctx, x0, h * 0.3, Math.min(w, h) * 0.35, cfg.color, 0.05);
  }
}

function drawArcs(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: Extract<VfxEngine, { kind: "arcs" }>,
  seed: number,
  t: number,
) {
  const slot = Math.floor(t / cfg.interval);
  const rng = mulberry((seed ^ Math.imul(slot + 1, 0x165667b1)) >>> 0);
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) * 0.42;
  for (let i = 0; i < cfg.rays; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = R * (0.45 + rng() * 0.55);
    const tx = cx + Math.cos(ang) * rad;
    const ty = cy + Math.sin(ang) * rad;
    const mid1x = lerp(cx, tx, 0.35) + (rng() - 0.5) * R * 0.25;
    const mid1y = lerp(cy, ty, 0.35) + (rng() - 0.5) * R * 0.25;
    const mid2x = lerp(cx, tx, 0.7) + (rng() - 0.5) * R * 0.2;
    const mid2y = lerp(cy, ty, 0.7) + (rng() - 0.5) * R * 0.2;
    const pts: [number, number][] = [
      [cx, cy],
      [mid1x, mid1y],
      [mid2x, mid2y],
      [tx, ty],
    ];
    strokePath(ctx, pts, Math.max(1.5, h * 0.006), cfg.color, 0.5);
    strokePath(ctx, pts, Math.max(1, h * 0.0028), "#ffffff", 0.9);
  }
  const pulse = 0.75 + 0.25 * Math.sin(t * 9);
  softDot(ctx, cx, cy, R * 0.5 * pulse, cfg.core, 0.35);
  softDot(ctx, cx, cy, R * 0.18 * pulse, "#ffffff", 0.8);
}

function drawSplatter(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: Extract<VfxEngine, { kind: "splatter" }>,
  seed: number,
  t: number,
) {
  const rng = mulberry(seed);
  const cx = w * 0.5;
  const cy = h * cfg.originY;
  const grow = easeOut(t / 0.35);
  const dripGrow = clamp01((t - 0.3) / 1.8);
  const minWH = Math.min(w, h);

  if (cfg.cracks) {
    ctx.save();
    ctx.strokeStyle = cfg.dark;
    ctx.lineCap = "round";
    for (let c = 0; c < 7; c++) {
      const ang = (c / 7) * Math.PI * 2 + rng() * 0.5;
      const len = minWH * (0.22 + rng() * 0.3) * grow;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = Math.max(1, minWH * 0.006);
      ctx.beginPath();
      let px = cx;
      let py = cy;
      ctx.moveTo(px, py);
      const steps = 5;
      for (let sStep = 1; sStep <= steps; sStep++) {
        const f = sStep / steps;
        const jitterA = ang + (rng() - 0.5) * 0.5;
        px = cx + Math.cos(jitterA) * len * f;
        py = cy + Math.sin(jitterA) * len * f;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  for (let i = 0; i < cfg.count; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = Math.pow(rng(), 1.6);
    const radBase = minWH * (0.006 + rng() * 0.03) * (1 - dist * 0.45);
    const ex = Math.cos(ang) * dist * w * 0.34 * grow * cfg.elongate;
    const ey = Math.sin(ang) * dist * h * 0.34 * grow;
    const x = cx + ex;
    const y = cy + ey;
    const squash = 1 + (cfg.elongate - 1) * dist * 0.7;
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = rng() > 0.4 ? cfg.color : cfg.dark;
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(squash, 1);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.6, radBase * grow), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Satellite droplets
    if (rng() > 0.6) {
      const sa = ang + (rng() - 0.5) * 0.9;
      const sd = dist * w * 0.4 * grow * (1 + rng() * 0.5);
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = cfg.color;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(sa) * sd, cy + Math.sin(sa) * sd * 0.8, Math.max(0.5, radBase * 0.35 * grow), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Drips
    if (rng() < cfg.drips) {
      const maxLen = minWH * (0.05 + rng() * 0.22);
      const len = maxLen * dripGrow * grow;
      if (len > 1) {
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = cfg.dark;
        ctx.lineWidth = Math.max(1, radBase * 1.1);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 3, y + len);
        ctx.stroke();
        ctx.fillStyle = cfg.color;
        ctx.beginPath();
        ctx.arc(x, y + len, Math.max(0.8, radBase * 0.8 * grow), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

function drawRing(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: Extract<VfxEngine, { kind: "ring" }>,
  t: number,
) {
  const minWH = Math.min(w, h);
  for (let k = 0; k < 2; k++) {
    const u = ((t / cfg.period + k * 0.22) % 1 + 1) % 1;
    const r = easeOut(u) * minWH * 0.48;
    ctx.save();
    ctx.globalAlpha = Math.pow(1 - u, 1.6) * (k === 0 ? 0.85 : 0.4);
    ctx.strokeStyle = cfg.color;
    ctx.lineWidth = Math.max(1, (1 - u) * minWH * 0.02 + 1);
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, Math.max(1, r), Math.max(1, r * cfg.squash), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFall(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: Extract<VfxEngine, { kind: "fall" }>,
  seed: number,
  t: number,
) {
  for (let i = 0; i < cfg.count; i++) {
    const r1 = prand(seed, i, 1);
    const r2 = prand(seed, i, 2);
    const r3 = prand(seed, i, 3);
    const speed = lerp(cfg.speed[0], cfg.speed[1], r2);
    const size = lerp(cfg.size[0], cfg.size[1], r3);
    const yy = ((((r1 + t * speed) % 1.2) + 1.2) % 1.2) - 0.1;
    const sway = Math.sin(t * (0.8 + r3) + r2 * 6.28) * cfg.sway;
    const xx = ((((r3 + cfg.wind * t + sway) % 1.2) + 1.2) % 1.2) - 0.1;
    const x = xx * w;
    const y = yy * h;
    if (cfg.shape === "line") {
      const len = size * h;
      ctx.save();
      ctx.globalAlpha = cfg.alpha;
      ctx.strokeStyle = cfg.color;
      ctx.lineWidth = 1.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + cfg.wind * len * 1.6, y - len);
      ctx.stroke();
      ctx.restore();
    } else if (cfg.shape === "dot") {
      softDot(ctx, x, y, Math.max(0.8, size * Math.min(w, h)), cfg.color, cfg.alpha);
    } else {
      ctx.save();
      ctx.globalAlpha = cfg.alpha;
      ctx.translate(x, y);
      ctx.rotate(t * (1 + r2 * 2) + r1 * 6.28);
      ctx.fillStyle = cfg.color;
      const s = Math.max(1, size * Math.min(w, h));
      ctx.fillRect(-s / 2, -s / 2, s, s * 0.7);
      ctx.restore();
    }
  }
}

function star4(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2;
    const rad = k % 2 === 0 ? r : r * 0.28;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: Extract<VfxEngine, { kind: "sparkle" }>,
  seed: number,
  t: number,
  centerOnly: boolean,
) {
  const minWH = Math.min(w, h);
  if (centerOnly) {
    // Muzzle flash: star spikes + core flash, always from the cycle start.
    const cyc = t % 0.9;
    const u = clamp01(cyc / 0.22);
    if (u < 1) {
      const alpha = 1 - u;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = cfg.color;
      star4(ctx, w * 0.32, h * 0.5, minWH * 0.3 * (0.5 + easeOut(u) * 0.8));
      ctx.fill();
      ctx.restore();
      softDot(ctx, w * 0.32, h * 0.5, minWH * 0.16, "#ffffff", alpha * 0.95);
      softDot(ctx, w * 0.32, h * 0.5, minWH * 0.3, cfg.color, alpha * 0.5);
    }
    return;
  }
  for (let i = 0; i < cfg.count; i++) {
    const r1 = prand(seed, i, 1);
    const r2 = prand(seed, i, 2);
    const r3 = prand(seed, i, 3);
    const x = r1 * w;
    const y = r2 * h;
    const tw = Math.pow(Math.max(0, Math.sin(t * (1.5 + r3 * 3) + r1 * 6.28)), 6);
    if (tw < 0.05) continue;
    const r = (0.012 + r3 * 0.03) * minWH * (0.4 + tw);
    ctx.save();
    ctx.globalAlpha = Math.min(1, tw * 1.4) * 0.95;
    ctx.fillStyle = cfg.color;
    star4(ctx, x, y, r);
    ctx.fill();
    ctx.restore();
    softDot(ctx, x, y, r * 0.5, "#ffffff", tw * 0.6);
  }
  if (cfg.burst) {
    const cyc = t % 1.6;
    if (cyc < 1.1) {
      const u = cyc / 1.1;
      for (let i = 0; i < 22; i++) {
        const ang = prand(seed, i, 7) * Math.PI * 2;
        const dist = prand(seed, i, 8);
        const rr = easeOut(u) * dist * minWH * 0.42;
        const x = w / 2 + Math.cos(ang) * rr;
        const y = h / 2 + Math.sin(ang) * rr * 0.75;
        softDot(ctx, x, y, Math.max(0.8, (0.006 + dist * 0.012) * minWH), cfg.color, (1 - u) * 0.9);
      }
    }
  }
}

function drawPortal(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: Extract<VfxEngine, { kind: "portal" }>,
  t: number,
) {
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) * 0.44;
  for (let a = 0; a < cfg.arms; a++) {
    const base = (a / cfg.arms) * Math.PI * 2 + t * cfg.spin;
    ctx.save();
    ctx.lineCap = "round";
    for (let sI = 0; sI < 22; sI++) {
      const f = sI / 22;
      const ang = base + f * 4.4;
      const rad = R * (0.15 + 0.85 * f);
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad * 0.92;
      ctx.globalAlpha = (1 - f) * 0.75 + 0.1;
      ctx.strokeStyle = f < 0.35 ? cfg.inner : cfg.color;
      ctx.lineWidth = Math.max(1.5, (1 - f) * R * 0.06);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1, R * 0.045 * (1 - f * 0.5)), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  softDot(ctx, cx, cy, R * 0.75, cfg.color, 0.28 + 0.08 * Math.sin(t * 3));
  softDot(ctx, cx, cy, R * 0.3, "#ffffff", 0.55);
}

function drawExplosion(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  t: number,
  periodIn: number,
) {
  const period = Math.max(0.5, periodIn);
  const local = t % period;
  const minWH = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;
  // Flash
  if (local < 0.2) {
    const u = local / 0.2;
    softDot(ctx, cx, cy, minWH * 0.55 * easeOut(u), "#fff7cc", (1 - u) * 0.95);
    softDot(ctx, cx, cy, minWH * 0.3 * easeOut(u), "#ffffff", (1 - u) * 0.9);
  }
  // Fire burst
  drawParticles(
    ctx, w, h,
    {
      count: 64, origin: { x: 0.5, y: 0.5 }, spreadX: 0.03, spreadY: 0.03,
      velX: [-0.42, 0.42], velY: [-0.42, 0.3], gravityY: -0.22,
      life: [0.45, 1.0], size: [0.06, 0.17], ramp: FIRE_RAMP, alpha: 0.95, turbulence: 0.03,
      mode: "burst", period,
    },
    seed, t,
  );
  // Smoke after the flash
  if (local > 0.3) {
    drawParticles(
      ctx, w, h,
      {
        count: 36, origin: { x: 0.5, y: 0.48 }, spreadX: 0.14, spreadY: 0.1,
        velX: [-0.08, 0.08], velY: [-0.3, -0.1], gravityY: -0.04,
        life: [1.2, 2.0], size: [0.12, 0.26], ramp: SMOKE_RAMP, alpha: 0.4, turbulence: 0.05,
        mode: "burst", period,
      },
      seed + 77, t - 0.3,
    );
  }
  // Shockwave ring early in the cycle
  if (local < 0.85) {
    const u = local / 0.85;
    const r = easeOut(u) * minWH * 0.5;
    ctx.save();
    ctx.globalAlpha = Math.pow(1 - u, 1.5) * 0.8;
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = Math.max(1, (1 - u) * minWH * 0.018 + 1);
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, r), Math.max(1, r * 0.7), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** Draw one VFX variant into a w×h box (origin top-left). `t` is seconds. */
export function drawVfxFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  variant: VfxVariant,
  seed: number,
  t: number,
) {
  if (w <= 0 || h <= 0) return;
  const tt = Math.max(0, t);
  const e = variant.engine;
  switch (e.kind) {
    case "particles":
      drawParticles(ctx, w, h, e.cfg, seed, tt);
      break;
    case "bolt":
      drawBolt(ctx, w, h, e, seed, tt);
      break;
    case "arcs":
      drawArcs(ctx, w, h, e, seed, tt);
      break;
    case "splatter":
      drawSplatter(ctx, w, h, e, seed, tt);
      break;
    case "ring":
      drawRing(ctx, w, h, e, tt);
      break;
    case "fall":
      drawFall(ctx, w, h, e, seed, tt);
      break;
    case "sparkle":
      drawSparkle(ctx, w, h, e, seed, tt, variant.id === "muzzle-flash");
      break;
    case "portal":
      drawPortal(ctx, w, h, e, tt);
      break;
    case "explosion":
      drawExplosion(ctx, w, h, seed, tt, e.period);
      break;
  }
}
