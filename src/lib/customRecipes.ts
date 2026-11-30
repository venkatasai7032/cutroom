/**
 * User-made templates: capture the current project's look, aspect and audio
 * defaults as a recipe, keep it in localStorage and offer it next to the
 * built-in ones — no account, no server.
 */
import type { Recipe } from "./recipes";
import { sanitizeFx } from "./plugins";

export const MAX_CUSTOM = 20;

export const MAX_POSTER = 400_000;

/** Only inline JPEG/PNG/WebP posters are kept; anything else is dropped. */
export function cleanPoster(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  if (value.length > MAX_POSTER) return undefined;
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return undefined;
  return value;
}

export function isCustomRecipe(r: Recipe): boolean {
  return r.id.startsWith("custom-");
}

/** Parses storage defensively; anything malformed is dropped. */
export function parseCustomRecipes(raw: string | null): Recipe[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: Recipe[] = [];
  for (const item of data.slice(0, MAX_CUSTOM)) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    if (typeof r.id !== "string" || !r.id.startsWith("custom-")) continue;
    const aspect = typeof r.aspect === "string" ? r.aspect : "original";
    const label = typeof r.label === "string" && r.label.trim() ? r.label.trim().slice(0, 40) : "";
    if (!label) continue;
    out.push({
      id: r.id,
      label,
      labelTe: typeof r.labelTe === "string" && r.labelTe ? r.labelTe : label,
      icon: typeof r.icon === "string" && r.icon ? r.icon.slice(0, 4) : "⭐",
      blurb: typeof r.blurb === "string" ? r.blurb.slice(0, 120) : "Saved template",
      blurbTe: typeof r.blurbTe === "string" ? r.blurbTe.slice(0, 120) : "సేవ్ చేసిన టెంప్లేట్",
      aspect: aspect as Recipe["aspect"],
      fx: r.fx ? sanitizeFx(r.fx as Record<string, never>) : undefined,
      transition:
        r.transition && typeof r.transition === "object"
          ? (r.transition as Recipe["transition"])
          : undefined,
      speed: typeof r.speed === "number" && Number.isFinite(r.speed) ? r.speed : undefined,
      settings:
        r.settings && typeof r.settings === "object"
          ? (r.settings as Recipe["settings"])
          : undefined,
      poster: cleanPoster(r.poster),
    });
  }
  return out;
}

export function serialiseCustomRecipes(recipes: Recipe[]): string {
  return JSON.stringify(recipes.filter(isCustomRecipe).slice(-MAX_CUSTOM));
}

/** Name for a captured template that does not collide with what exists. */
export function customRecipeName(base: string, taken: string[]): string {
  const clean = (base.trim() || "My template").slice(0, 40);
  const set = new Set(taken.map((t) => t.trim().toLowerCase()));
  if (!set.has(clean.toLowerCase())) return clean;
  for (let i = 2; i < 50; i++) {
    const next = `${clean} ${i}`;
    if (!set.has(next.toLowerCase())) return next;
  }
  return `${clean} ${taken.length + 1}`;
}

export function newCustomRecipeId(now = Date.now(), rand = Math.random): string {
  return `custom-${now.toString(36)}-${Math.floor(rand() * 1e6).toString(36)}`;
}
