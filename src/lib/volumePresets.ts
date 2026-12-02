/**
 * Ready-made volume lines. Positions are fractions of the clip, so a preset
 * drawn for a 6 s take still fades correctly on a 60 s one.
 */
import { normalizeVolumeKeys, type VolumeKey } from "./volumeCurve.ts";

export type VolumePreset = {
  id: string;
  label: string;
  labelTe: string;
  keys: VolumeKey[];
};

export const VOLUME_PRESETS: VolumePreset[] = [
  {
    id: "fade-in",
    label: "Fade in",
    labelTe: "ఫేడ్ ఇన్",
    keys: [{ u: 0, gain: 0 }, { u: 0.25, gain: 1 }],
  },
  {
    id: "fade-out",
    label: "Fade out",
    labelTe: "ఫేడ్ అవుట్",
    keys: [{ u: 0.75, gain: 1 }, { u: 1, gain: 0 }],
  },
  {
    id: "fade-both",
    label: "Fade both",
    labelTe: "రెండు వైపులా",
    keys: [
      { u: 0, gain: 0 },
      { u: 0.2, gain: 1 },
      { u: 0.8, gain: 1 },
      { u: 1, gain: 0 },
    ],
  },
  {
    id: "duck-middle",
    label: "Dip middle",
    labelTe: "మధ్యలో డక్",
    keys: [
      { u: 0, gain: 1 },
      { u: 0.45, gain: 1 },
      { u: 0.5, gain: 0.3 },
      { u: 0.55, gain: 1 },
      { u: 1, gain: 1 },
    ],
  },
  {
    id: "swell",
    label: "Swell",
    labelTe: "స్వెల్",
    keys: [{ u: 0, gain: 0.35 }, { u: 1, gain: 1 }],
  },
  {
    id: "punch",
    label: "Punch",
    labelTe: "పంచ్",
    keys: [
      { u: 0, gain: 0 },
      { u: 0.04, gain: 1 },
      { u: 0.96, gain: 1 },
      { u: 1, gain: 0 },
    ],
  },
];

export function presetKeys(id: string): VolumeKey[] | undefined {
  const p = VOLUME_PRESETS.find((x) => x.id === id);
  if (!p) return undefined;
  return normalizeVolumeKeys(p.keys) ?? undefined;
}
