/**
 * Platform presets: one tap sets the frame shape, the size and the frame rate
 * that a platform expects, so nobody has to remember that Reels are 9:16 and
 * YouTube is 16:9.
 */
import type { AspectId } from "./aspect";

export type ExportPreset = {
  id: string;
  label: string;
  labelTe: string;
  aspect: AspectId;
  /** Short side in pixels. */
  shortSide: number;
  fps: number;
};

export const EXPORT_PRESETS: ExportPreset[] = [
  {
    id: "reels",
    label: "Reels / Shorts",
    labelTe: "రీల్స్ / షార్ట్స్",
    aspect: "9:16",
    shortSide: 1080,
    fps: 30,
  },
  {
    id: "youtube",
    label: "YouTube 4K",
    labelTe: "యూట్యూబ్ 4K",
    aspect: "16:9",
    shortSide: 2160,
    fps: 30,
  },
  {
    id: "youtube-hd",
    label: "YouTube 1080p",
    labelTe: "యూట్యూబ్ 1080p",
    aspect: "16:9",
    shortSide: 1080,
    fps: 30,
  },
  {
    id: "square",
    label: "Square post",
    labelTe: "స్క్వేర్ పోస్ట్",
    aspect: "1:1",
    shortSide: 1080,
    fps: 30,
  },
  {
    id: "portrait",
    label: "4:5 feed",
    labelTe: "4:5 ఫీడ్",
    aspect: "4:5",
    shortSide: 1080,
    fps: 30,
  },
  {
    id: "cinema",
    label: "21:9 cinema",
    labelTe: "21:9 సినిమా",
    aspect: "21:9",
    shortSide: 1080,
    fps: 24,
  },
];

export function presetById(id: string): ExportPreset | undefined {
  return EXPORT_PRESETS.find((p) => p.id === id);
}
