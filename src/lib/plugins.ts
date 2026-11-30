/**
 * Tiny plugin surface: looks can be registered from a script and show up in the
 * editor. Everything stays on the device — the registry lives in localStorage.
 */
import type { Fx } from "../store/editorStore";

export type FxPreset = {
  id: string;
  name: string;
  fx: Fx;
  /** True when it came from the plugin API rather than the editor UI. */
  plugin?: boolean;
};

const KEY = "cutroom-looks";
const presets: FxPreset[] = [];
const listeners = new Set<() => void>();

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const num = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/** Clamps an arbitrary effect object into the ranges the renderer supports. */
export function sanitizeFx(input: Partial<Fx> | undefined): Fx {
  const fx = input ?? {};
  return {
    brightness: clamp(num(fx.brightness, 1), 0.2, 2),
    contrast: clamp(num(fx.contrast, 1), 0.2, 2),
    saturation: clamp(num(fx.saturation, 1), 0, 3),
    blur: clamp(num(fx.blur, 0), 0, 10),
    temperature: clamp(num(fx.temperature, 0), -100, 100),
    tint: clamp(num(fx.tint, 0), -100, 100),
    highlights: clamp(num(fx.highlights, 0), -100, 100),
    shadows: clamp(num(fx.shadows, 0), -100, 100),
    vignette: clamp(num(fx.vignette, 0), 0, 100),
    sharpen: clamp(num(fx.sharpen, 0), 0, 100),
  };
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(presets));
  } catch {
    // storage is optional
  }
}

function emit() {
  listeners.forEach((fn) => fn());
}

export function hydratePresets() {
  if (presets.length > 0) return;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const list = JSON.parse(raw) as FxPreset[];
    for (const p of list) {
      if (p?.id && p?.name) presets.push({ ...p, fx: sanitizeFx(p.fx) });
    }
    emit();
  } catch {
    // ignore a broken store
  }
}

export function registerFxPreset(preset: {
  id?: string;
  name?: string;
  fx: Partial<Fx>;
  plugin?: boolean;
}): FxPreset {
  const item: FxPreset = {
    id: preset.id?.trim() || `look-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: (preset.name ?? "Look").trim().slice(0, 40) || "Look",
    fx: sanitizeFx(preset.fx),
    plugin: preset.plugin ?? true,
  };
  const i = presets.findIndex((p) => p.id === item.id);
  if (i >= 0) presets[i] = item;
  else presets.push(item);
  persist();
  emit();
  return item;
}

export function unregisterFxPreset(id: string) {
  const i = presets.findIndex((p) => p.id === id);
  if (i < 0) return;
  presets.splice(i, 1);
  persist();
  emit();
}

export function listFxPresets(): FxPreset[] {
  return [...presets];
}

export function subscribePresets(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function presetSnapshot(): string {
  return JSON.stringify(presets);
}
