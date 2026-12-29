/**
 * Platform loudness presets (integrated LUFS targets for export).
 *
 * Pure data shared by the export dialog and the "Make Short" wizard, so a
 * video normalised for Reels lands at exactly the same level from both.
 * The numbers are the ones the platforms themselves normalise towards:
 * YouTube / social −14 LUFS, podcasts/Spotify −16, TV −19 (some regions
 * use −23 EBU R128 for broadcast).
 */

export type LoudnessPreset = {
  id: string;
  label: string;
  /** Integrated loudness target in LUFS. */
  lufs: number;
};

export const LOUDNESS_PRESETS: LoudnessPreset[] = [
  { id: "social", label: "YouTube / Reels / Shorts · −14 LUFS", lufs: -14 },
  { id: "podcast", label: "Podcast / Spotify · −16 LUFS", lufs: -16 },
  { id: "tv", label: "TV · −19 LUFS", lufs: -19 },
  { id: "broadcast", label: "Broadcast (EBU) · −23 LUFS", lufs: -23 },
];

/** The social default used by the Make Short wizard. */
export const SOCIAL_LUFS = -14;

/** Look up a preset by its LUFS target (nearest match wins ties by order). */
export function loudnessPresetForLufs(lufs: number): LoudnessPreset | undefined {
  return LOUDNESS_PRESETS.find((p) => p.lufs === lufs);
}

/** Clamp any target into the range the project store accepts. */
export function clampLufs(lufs: number): number {
  if (!Number.isFinite(lufs)) return SOCIAL_LUFS;
  return Math.max(-30, Math.min(-8, Math.round(lufs)));
}
