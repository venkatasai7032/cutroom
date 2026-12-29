/**
 * Built-in sound-effects library: 40 deterministic, generated sounds
 * (scripts/gen-sfx.mjs writes the wavs into public/audio/sfx). Used by
 * the SFX panel, the retention pass accents and the censor beeps.
 * No downloads or licensing needed — everything is generated in-repo.
 */

export type SfxCategory =
  | "Transitions"
  | "Tension"
  | "Hits"
  | "UI"
  | "Feedback"
  | "Sparkle"
  | "Ambience"
  | "Censor";

export type SfxEntry = {
  id: string;
  name: string;
  file: string;
  duration: number;
  category: SfxCategory;
};

const e = (
  id: string,
  name: string,
  duration: number,
  category: SfxCategory,
): SfxEntry => ({ id, name, file: `${id}.wav`, duration, category });

export const SFX_LIBRARY: SfxEntry[] = [
  // Transitions
  e("whoosh", "Whoosh", 0.6, "Transitions"),
  e("whoosh-down", "Whoosh Down", 0.55, "Transitions"),
  e("whoosh-short", "Whoosh Short", 0.3, "Transitions"),
  e("swoosh", "Swoosh", 1.0, "Transitions"),
  e("swoosh-soft", "Swoosh Soft", 1.2, "Transitions"),
  e("whip", "Whip", 0.25, "Transitions"),
  e("glitch", "Glitch", 0.4, "Transitions"),
  // Tension
  e("riser", "Riser", 1.0, "Tension"),
  e("riser-short", "Riser Short", 0.5, "Tension"),
  e("riser-down", "Riser Down", 0.8, "Tension"),
  e("tension-pulse", "Tension Pulse", 1.2, "Tension"),
  e("heartbeat", "Heartbeat", 1.0, "Tension"),
  // Hits
  e("boom", "Boom", 0.9, "Hits"),
  e("thump", "Thump", 0.18, "Hits"),
  e("bass-drop", "Bass Drop", 0.7, "Hits"),
  e("thunder", "Thunder", 1.5, "Hits"),
  // UI
  e("click", "Click", 0.04, "UI"),
  e("pop", "Pop", 0.15, "UI"),
  e("pop-low", "Pop Low", 0.2, "UI"),
  e("blip", "Blip", 0.3, "UI"),
  e("switch-click", "Switch Click", 0.12, "UI"),
  e("bubble-pop", "Bubble Pop", 0.18, "UI"),
  e("ding", "Ding", 0.8, "UI"),
  // Feedback
  e("notification", "Notification", 0.4, "Feedback"),
  e("coin", "Coin", 0.35, "Feedback"),
  e("success", "Success Chime", 0.7, "Feedback"),
  e("powerup", "Power Up", 0.5, "Feedback"),
  e("powerdown", "Power Down", 0.5, "Feedback"),
  e("error-buzz", "Error Buzz", 0.5, "Feedback"),
  // Sparkle
  e("sparkle", "Sparkle", 0.9, "Sparkle"),
  e("shimmer", "Shimmer", 1.0, "Sparkle"),
  e("laser", "Laser", 0.35, "Sparkle"),
  e("zap", "Zap", 0.4, "Sparkle"),
  e("record-scratch", "Record Scratch", 0.45, "Sparkle"),
  // Ambience
  e("wind", "Wind", 1.4, "Ambience"),
  e("rain", "Rain", 1.5, "Ambience"),
  e("applause", "Applause", 1.5, "Ambience"),
  e("typing", "Typing", 0.06, "Ambience"),
  e("camera-shutter", "Camera Shutter", 0.25, "Ambience"),
  // Censor
  e("censor-beep", "Censor Beep", 0.5, "Censor"),
];

export const SFX_CATEGORIES: SfxCategory[] = [
  "Transitions",
  "Tension",
  "Hits",
  "UI",
  "Feedback",
  "Sparkle",
  "Ambience",
  "Censor",
];

export function sfxById(id: string): SfxEntry | undefined {
  return SFX_LIBRARY.find((s) => s.id === id);
}

export function sfxUrl(entry: SfxEntry): string {
  return `/audio/sfx/${entry.file}`;
}
