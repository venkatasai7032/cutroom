"use client";

import { PIPER_TE_SAMPLE_RATE } from "../lib/piperTe";

/**
 * Client for the Telugu Piper worker — mirrors `engine/kokoro.ts`:
 * raw 22050 Hz samples come back so the caller can join chunks at one
 * sample rate without a decode round-trip.
 */

let worker: Worker | null = null;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./piperWorker.ts", import.meta.url), {
      type: "module",
    });
  }
  return worker;
}

export type PiperSpeech = {
  audio: Float32Array;
  sampleRate: number;
};

export type PiperSpeakOptions = {
  speaker?: number;
  speed?: number;
  onStatus: (message: string, progress?: number) => void;
};

export function synthesizePiperTe(
  text: string,
  opts: PiperSpeakOptions,
): Promise<PiperSpeech> {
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
          sampleRate: d.sampleRate ?? PIPER_TE_SAMPLE_RATE,
        });
      } else if (d.type === "error") {
        w.removeEventListener("message", onMessage);
        reject(new Error(d.message ?? "Telugu voice failed"));
      }
    };
    w.addEventListener("message", onMessage);
    w.postMessage({
      type: "speak",
      text: clean,
      speaker: opts.speaker ?? 0,
      speed: opts.speed ?? 1,
    });
  });
}
