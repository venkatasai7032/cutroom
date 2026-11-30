/**
 * Style packs: a small JSON file with saved looks and project settings, so a
 * house style can move between devices without any server. Import is defensive
 * — unknown fields are dropped and effects are clamped.
 */
import { sanitizeFx, type FxPreset } from "./plugins";

export type PackSettings = {
  aspect?: string;
  normalizeAudio?: boolean;
  targetLufs?: number;
  denoise?: "off" | "mild" | "strong";
  duckMusic?: boolean;
  voiceEnhance?: boolean;
  beatSnap?: boolean;
};

export type StylePack = {
  kind: "cutroom-style-pack";
  version: 1;
  createdAt: string;
  looks: FxPreset[];
  settings: PackSettings;
};

export function buildPack(looks: FxPreset[], settings: PackSettings): StylePack {
  return {
    kind: "cutroom-style-pack",
    version: 1,
    createdAt: new Date().toISOString(),
    looks: looks.map((l) => ({ ...l, fx: sanitizeFx(l.fx) })),
    settings,
  };
}

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);

/** Parses a pack file, returning a friendly error instead of throwing. */
export function parsePack(text: string): { pack: StylePack | null; error?: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { pack: null, error: "That file is not valid JSON." };
  }
  if (!raw || typeof raw !== "object") return { pack: null, error: "Empty pack file." };
  const obj = raw as Record<string, unknown>;
  if (obj.kind !== "cutroom-style-pack") {
    return { pack: null, error: "This is not a Cutroom style pack." };
  }
  const looksRaw = Array.isArray(obj.looks) ? obj.looks : [];
  const looks: FxPreset[] = [];
  for (const item of looksRaw.slice(0, 60)) {
    if (!item || typeof item !== "object") continue;
    const l = item as Record<string, unknown>;
    const name = str(l.name).trim().slice(0, 40);
    if (!name) continue;
    looks.push({
      id: str(l.id, `pack-${looks.length}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`)
        .slice(0, 60),
      name,
      fx: sanitizeFx(l.fx as Record<string, never>),
      plugin: l.plugin === true,
    });
  }
  const sRaw = obj.settings && typeof obj.settings === "object" ? (obj.settings as Record<string, unknown>) : {};
  const denoise = sRaw.denoise === "mild" || sRaw.denoise === "strong" ? sRaw.denoise : sRaw.denoise === "off" ? "off" : undefined;
  const settings: PackSettings = {
    aspect: typeof sRaw.aspect === "string" ? sRaw.aspect : undefined,
    normalizeAudio: typeof sRaw.normalizeAudio === "boolean" ? sRaw.normalizeAudio : undefined,
    targetLufs: typeof sRaw.targetLufs === "number" && Number.isFinite(sRaw.targetLufs)
      ? Math.max(-30, Math.min(-8, sRaw.targetLufs))
      : undefined,
    denoise,
    duckMusic: typeof sRaw.duckMusic === "boolean" ? sRaw.duckMusic : undefined,
    voiceEnhance: typeof sRaw.voiceEnhance === "boolean" ? sRaw.voiceEnhance : undefined,
    beatSnap: typeof sRaw.beatSnap === "boolean" ? sRaw.beatSnap : undefined,
  };
  for (const key of Object.keys(settings) as (keyof PackSettings)[]) {
    if (settings[key] === undefined) delete settings[key];
  }
  if (looks.length === 0 && Object.keys(settings).length === 0) {
    return { pack: null, error: "The pack has no looks or settings." };
  }
  return {
    pack: {
      kind: "cutroom-style-pack",
      version: 1,
      createdAt: str(obj.createdAt, new Date().toISOString()),
      looks,
      settings,
    },
  };
}

/** Merges incoming looks into the existing list, newest wins per id. */
export function mergeLooks(existing: FxPreset[], incoming: FxPreset[]): FxPreset[] {
  const map = new Map<string, FxPreset>();
  for (const l of existing) map.set(l.id, l);
  for (const l of incoming) map.set(l.id, { ...l, fx: sanitizeFx(l.fx) });
  return [...map.values()].slice(0, 40);
}
