"use client";

import { KOKORO_SAMPLE_RATE } from "../lib/kokoroVoices";

/**
 * Client for the Kokoro worker — mirrors `engine/tts.ts` (MMS) but
 * returns raw samples so the caller can join chunks at a single
 * sample rate without a decode round-trip.
 */

let worker: Worker | null = null;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./kokoroWorker.ts", import.meta.url), {
      type: "module",
    });
  }
  return worker;
}

export type KokoroSpeech = {
  audio: Float32Array;
  sampleRate: number;
};

export type KokoroSpeakOptions = {
  voice: string;
  speed?: number;
  onStatus: (message: string, progress?: number) => void;
};

export function synthesizeKokoro(
  text: string,
  opts: KokoroSpeakOptions,
): Promise<KokoroSpeech> {
  const clean = text.trim();
  if (!clean) return Promise.reject(new Error("Type something to narrate."));
  const w = getWorker();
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
        resolve({
          audio: d.audio,
          sampleRate: d.sampleRate ?? KOKORO_SAMPLE_RATE,
        });
      } else if (d.type === "error") {
        w.removeEventListener("message", onMessage);
        reject(new Error(d.message ?? "Neural voice failed"));
      }
    };
    w.addEventListener("message", onMessage);
    w.postMessage({ type: "speak", text: clean, voice: opts.voice, speed: opts.speed ?? 1 });
  });
}
