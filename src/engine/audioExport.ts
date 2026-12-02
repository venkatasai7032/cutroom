"use client";

import { useProjectStore } from "../store/projectStore";
import { applyGain, normalizeGain } from "../lib/loudness";
import { renderProjectAudio } from "./exporter";
import type { Range } from "../lib/exportRange";

export type AudioExportResult = {
  blob: Blob;
  ext: string;
  mime: string;
};

export type StemResult = AudioExportResult & { name: string };

/** 16-bit PCM WAV, the always-available fallback. */
function encodeWav(buffer: AudioBuffer): ArrayBuffer {
  const channels = Math.min(2, buffer.numberOfChannels);
  const frames = buffer.length;
  const sampleRate = buffer.sampleRate;
  const blockAlign = channels * 2;
  const dataSize = frames * blockAlign;
  const ab = new ArrayBuffer(44 + dataSize);
  const dv = new DataView(ab);
  const str = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) dv.setUint8(at + i, value.charCodeAt(i));
  };
  str(0, "RIFF");
  dv.setUint32(4, 36 + dataSize, true);
  str(8, "WAVE");
  str(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, channels, true);
  dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * blockAlign, true);
  dv.setUint16(32, blockAlign, true);
  dv.setUint16(34, 16, true);
  str(36, "data");
  dv.setUint32(40, dataSize, true);

  const data = Array.from({ length: channels }, (_, i) =>
    buffer.getChannelData(i)
  );
  let at = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const v = Math.max(-1, Math.min(1, data[c][i]));
      dv.setInt16(at, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      at += 2;
    }
  }
  return ab;
}

/**
 * Renders the timeline audio and encodes it on-device. Tries MP3, then AAC
 * (m4a), then Opus and finally falls back to WAV if the browser cannot encode.
 */
async function encodeBuffer(buffer: AudioBuffer): Promise<AudioExportResult> {
  try {
    const mb = await import("mediabunny");
    const candidates = [
      {
        codec: "mp3",
        ext: "mp3",
        mime: "audio/mpeg",
        make: () => new mb.Mp3OutputFormat(),
      },
      {
        codec: "aac",
        ext: "m4a",
        mime: "audio/mp4",
        make: () => new mb.Mp4OutputFormat(),
      },
      {
        codec: "opus",
        ext: "webm",
        mime: "audio/webm",
        make: () => new mb.WebMOutputFormat(),
      },
    ] as const;

    for (const c of candidates) {
      let can = false;
      try {
        can = await mb.canEncodeAudio(c.codec);
      } catch {
        can = false;
      }
      if (!can) continue;
      try {
        const output = new mb.Output({
          format: c.make(),
          target: new mb.BufferTarget(),
        });
        const source = new mb.AudioBufferSource({
          codec: c.codec,
          quality: mb.QUALITY_HIGH,
        });
        output.addAudioTrack(source);
        await output.start();
        await source.add(buffer);
        await output.finalize();
        const out = output.target.buffer;
        if (out) {
          return { blob: new Blob([out], { type: c.mime }), ext: c.ext, mime: c.mime };
        }
      } catch {
        // try the next codec
      }
    }
  } catch {
    // mediabunny unavailable, WAV still works
  }

  return {
    blob: new Blob([encodeWav(buffer)], { type: "audio/wav" }),
    ext: "wav",
    mime: "audio/wav",
  };
}

export async function exportAudioOnly(
  onPhase?: (phase: string) => void,
  range?: Range | null
): Promise<AudioExportResult> {
  onPhase?.("Mixing audio…");
  const buffer = await renderProjectAudio({ range });
  if (!buffer) throw new Error("There is no audio in this project yet.");
  onPhase?.("Encoding…");
  const res = await encodeBuffer(buffer);
  onPhase?.("Done!");
  return res;
}

function channelsOf(buffer: AudioBuffer): Float32Array[] {
  return Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i)
  );
}

/**
 * Exports two separate files — spoken audio (clip sound, voice-over, voice
 * enhancements) and music/effects. Both keep the mix balance: one gain is
 * measured on the full mix and applied to each stem.
 */
export async function exportAudioStems(
  onPhase?: (phase: string) => void,
  range?: Range | null
): Promise<StemResult[]> {
  const { normalizeAudio, targetLufs } = useProjectStore.getState();
  onPhase?.("Measuring the mix…");
  const full = await renderProjectAudio({ normalize: false, range });
  if (!full) throw new Error("There is no audio in this project yet.");

  let gain = 1;
  if (normalizeAudio) {
    gain = normalizeGain(channelsOf(full), full.sampleRate, targetLufs ?? -14).gain;
  }

  const parts: { name: string; only: "dialogue" | "music" }[] = [
    { name: "dialogue", only: "dialogue" },
    { name: "music", only: "music" },
  ];
  const out: StemResult[] = [];
  for (const part of parts) {
    onPhase?.(`Mixing ${part.name}…`);
    const buffer = await renderProjectAudio({
      only: part.only,
      normalize: false,
      range,
    });
    if (!buffer) continue;
    const loudest = channelsOf(buffer).reduce((max, c) => {
      for (let i = 0; i < c.length; i += 7) max = Math.max(max, Math.abs(c[i]));
      return max;
    }, 0);
    if (loudest < 0.0005) continue;
    const channels = channelsOf(buffer);
    if (gain !== 1) applyGain(channels, gain);
    onPhase?.(`Encoding ${part.name}…`);
    out.push({ ...(await encodeBuffer(buffer)), name: part.name });
  }
  onPhase?.("Done!");
  return out;
}
