/**
 * Telugu Piper voice (`te_IN-google-medium` from rhasspy/piper-voices):
 * Google's Telugu dataset trained as a 39-speaker Piper (VITS) model —
 * 24 female speakers (`tef_*`, ids 0–23) and 15 male (`tem_*`, ids
 * 24–38) in a single ~77 MB download. Phonemization uses the real
 * piper-phonemize espeak-ng engine (Telugu voice "te"), whose WASM +
 * data files are fetched once from CDN and cached, exactly like the
 * ONNX models.
 */

export const PIPER_TE_CONFIG_URL =
  "https://huggingface.co/rhasspy/piper-voices/resolve/main/te/te_IN/google/medium/te_IN-google-medium.onnx.json";
export const PIPER_TE_MODEL_URL =
  "https://huggingface.co/rhasspy/piper-voices/resolve/main/te/te_IN/google/medium/te_IN-google-medium.onnx";

/** Piper-phonemize assets (pin the version that ships the worker we vendored). */
export const PIPER_PHONEMIZE_WASM_URL =
  "https://cdn.jsdelivr.net/npm/piper-tts-web@1.1.2/dist/piper/piper_phonemize.wasm";
export const PIPER_PHONEMIZE_DATA_URL =
  "https://cdn.jsdelivr.net/npm/piper-tts-web@1.1.2/dist/piper/piper_phonemize.data";

/** The vendored phonemize worker script (public/piper/phonemize-worker.js). */
export const PIPER_PHONEMIZE_WORKER_URL = "/piper/phonemize-worker.js";

export const PIPER_TE_SAMPLE_RATE = 22050;
export const PIPER_TE_DEFAULT_SPEAKER = 0;
export const PIPER_TE_CACHE = "cutroom-piper-te";
export const PIPER_ASSETS_CACHE = "cutroom-piper-assets";

export type PiperTeSpeaker = {
  id: number;
  label: string;
  group: "Female" | "Male";
};

/** 39 speakers: ids 0–23 female (tef_*), 24–38 male (tem_*) per the voice config. */
export const PIPER_TE_SPEAKERS: PiperTeSpeaker[] = [
  ...Array.from({ length: 24 }, (_, i) => ({
    id: i,
    label: `Female ${i + 1}`,
    group: "Female" as const,
  })),
  ...Array.from({ length: 15 }, (_, i) => ({
    id: 24 + i,
    label: `Male ${i + 1}`,
    group: "Male" as const,
  })),
];

export function piperTeSpeakerLabel(id: number): string {
  return PIPER_TE_SPEAKERS.find((s) => s.id === id)?.label ?? `Voice ${id + 1}`;
}
