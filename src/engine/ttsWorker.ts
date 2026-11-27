/// <reference lib="webworker" />

/**
 * On-device Kokoro-82M TTS for AI voiceovers.
 * First run downloads the model (~80-300 MB depending on dtype) from the
 * Hugging Face hub; cached afterwards. No text leaves the device beyond
 * the (anonymous) model/file fetch from the HF CDN.
 */

import { KokoroTTS } from "kokoro-js";

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

let tts: KokoroTTS | null = null;

const post = (msg: unknown, transfer?: Transferable[]) =>
  (self as unknown as Worker).postMessage(msg, transfer ?? []);

async function getTTS() {
  if (tts) return tts;
  post({ type: "status", message: "Loading Kokoro TTS model (first run downloads it)..." });
  tts = await KokoroTTS.from_pretrained(MODEL_ID, {
    dtype: "q8",
    device: "wasm",
    progress_callback: (info: { status?: string; progress?: number }) => {
      if (typeof info?.progress === "number") {
        post({
          type: "status",
          message: "Downloading voice model...",
          progress: Math.round(info.progress),
        });
      }
    },
  });
  return tts;
}

self.onmessage = async (e: MessageEvent<{ text: string; voice: string; speed: number }>) => {
  const { text, voice, speed } = e.data;
  try {
    const model = await getTTS();
    post({ type: "status", message: "Synthesizing voiceover..." });
    const audio = await model.generate(text, {
      voice: voice as never,
      speed,
    });
    const wav = audio.toWav();
    post(
      {
        type: "result",
        wav,
        duration: audio.audio.length / audio.sampling_rate,
      },
      [wav]
    );
  } catch (err) {
    post({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
