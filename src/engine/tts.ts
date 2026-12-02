"use client";

import { ttsModel } from "../lib/langs";
import { float32ToWav } from "../lib/wav";

let worker: Worker | null = null;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./ttsWorker.ts", import.meta.url), {
      type: "module",
    });
  }
  return worker;
}

export type SpeechResult = { url: string; duration: number; blob: Blob };

export type SpeakOptions = {
  lang: string;
  onStatus: (message: string, progress?: number) => void;
};

/**
 * Renders speech with an MMS voice model on the device. Returns a WAV blob that
 * can go straight onto the audio track.
 */
export function synthesize(text: string, opts: SpeakOptions): Promise<SpeechResult> {
  const model = ttsModel(opts.lang);
  if (!model) {
    return Promise.reject(
      new Error("There is no offline voice for that language yet — pick another one.")
    );
  }
  const w = getWorker();
  const clean = text.trim();
  if (!clean) return Promise.reject(new Error("Type something to narrate."));
  return new Promise((resolve, reject) => {
    const onMessage = (e: MessageEvent) => {
      const d = e.data as {
        type: string;
        message?: string;
        progress?: number;
        audio?: Float32Array;
        sampleRate?: number;
      };
      if (d.type === "status") {
        opts.onStatus(d.message ?? "", d.progress);
      } else if (d.type === "result" && d.audio) {
        w.removeEventListener("message", onMessage);
        const sampleRate = d.sampleRate ?? 16000;
        const blob = float32ToWav(d.audio, sampleRate);
        resolve({
          url: URL.createObjectURL(blob),
          duration: d.audio.length / sampleRate,
          blob,
        });
      } else if (d.type === "error") {
        w.removeEventListener("message", onMessage);
        reject(new Error(d.message ?? "Speech synthesis failed"));
      }
    };
    w.addEventListener("message", onMessage);
    // Long scripts are split at sentence boundaries by the UI before this call.
    w.postMessage({ type: "speak", text: clean, model });
  });
}
