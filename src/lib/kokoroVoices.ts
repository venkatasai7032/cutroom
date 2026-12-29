/**
 * Kokoro-82M neural voice catalogue (English). The 28 voices shipped
 * with `onnx-community/Kokoro-82M-v1.0-ONNX`; ids are the exact keys
 * `kokoro-js` accepts. Quality grades come from the upstream voice
 * table (Heart/Bella are the standouts) and are shown in the picker.
 */

export type KokoroVoice = {
  id: string;
  /** Display name, e.g. "Heart". */
  name: string;
  group: "American Female" | "American Male" | "British Female" | "British Male";
  grade: string;
};

const v = (
  id: string,
  name: string,
  group: KokoroVoice["group"],
  grade: string,
): KokoroVoice => ({ id, name, group, grade });

export const KOKORO_VOICES: KokoroVoice[] = [
  v("af_heart", "Heart", "American Female", "A"),
  v("af_bella", "Bella", "American Female", "A-"),
  v("af_nicole", "Nicole", "American Female", "B-"),
  v("af_aoede", "Aoede", "American Female", "C+"),
  v("af_kore", "Kore", "American Female", "C+"),
  v("af_alloy", "Alloy", "American Female", "C"),
  v("af_nova", "Nova", "American Female", "C"),
  v("af_sky", "Sky", "American Female", "C-"),
  v("af_jessica", "Jessica", "American Female", "D"),
  v("af_river", "River", "American Female", "D"),
  v("af_sarah", "Sarah", "American Female", "D"),
  v("am_fenrir", "Fenrir", "American Male", "C"),
  v("am_puck", "Puck", "American Male", "C"),
  v("am_echo", "Echo", "American Male", "D"),
  v("am_eric", "Eric", "American Male", "D"),
  v("am_liam", "Liam", "American Male", "D"),
  v("am_michael", "Michael", "American Male", "D"),
  v("am_onyx", "Onyx", "American Male", "D"),
  v("am_adam", "Adam", "American Male", "F+"),
  v("am_santa", "Santa", "American Male", "D-"),
  v("bf_emma", "Emma", "British Female", "B-"),
  v("bf_isabella", "Isabella", "British Female", "C"),
  v("bf_alice", "Alice", "British Female", "D"),
  v("bf_lily", "Lily", "British Female", "D"),
  v("bm_fable", "Fable", "British Male", "C"),
  v("bm_george", "George", "British Male", "C"),
  v("bm_lewis", "Lewis", "British Male", "D+"),
  v("bm_daniel", "Daniel", "British Male", "D"),
];

export const DEFAULT_KOKORO_VOICE = "af_heart";

/**
 * Kokoro's tokenizer truncates at ~510 phonemes, so keep chunks short.
 * `splitSentences` with this cap stays safely inside the limit for
 * ordinary English prose.
 */
export const KOKORO_CHUNK_CHARS = 220;

/** Kokoro generates 24 kHz mono audio. */
export const KOKORO_SAMPLE_RATE = 24000;

export function kokoroVoiceLabel(voice: KokoroVoice): string {
  return `${voice.name} · ${voice.grade}`;
}
