/**
 * Where a talking track goes quiet. Pure sample maths, shared by "auto cut
 * silence" and "speed up pauses", so both agree on what counts as a gap.
 */
import { peakOf } from "./audio.ts";

export type SilentRun = { start: number; end: number };

export type SilentOptions = {
  channels: Float32Array[];
  sampleRate: number;
  /** Source seconds to scan (clip in / out). */
  from: number;
  to: number;
  /** Linear amplitude below which a window counts as silence. */
  threshold: number;
  /** Shortest run worth reporting, in seconds. */
  minSilence: number;
  /** Analysis window, in seconds (20 ms by default). */
  window?: number;
};

/** Silent runs inside `from`–`to`, in source seconds. */
export function silentRuns(opts: SilentOptions): SilentRun[] {
  const runs: SilentRun[] = [];
  const channels = opts.channels;
  if (channels.length === 0) return runs;
  const sr = opts.sampleRate;
  if (!(sr > 0)) return runs;
  const span = opts.to - opts.from;
  if (!(span > 0)) return runs;

  const win = Math.max(1, Math.round((opts.window ?? 0.02) * sr));
  const total = Math.floor(span * sr);
  const first = channels[0];
  const base = Math.floor(opts.from * sr);
  let silentStart = -1;

  for (let i = 0; i < total; i += win) {
    const at = base + i;
    let silent = false;
    // A window that runs off the end is treated as sound, which closes a run.
    if (at < first.length - 1) {
      let peak = 0;
      for (const data of channels) {
        const p = peakOf(data, at, Math.min(data.length, at + win));
        if (p > peak) peak = p;
      }
      silent = peak < opts.threshold;
    }
    if (silent && silentStart < 0) silentStart = i;
    if (!silent && silentStart >= 0) {
      if ((i - silentStart) / sr >= opts.minSilence) {
        runs.push({
          start: opts.from + silentStart / sr,
          end: opts.from + i / sr,
        });
      }
      silentStart = -1;
    }
  }
  if (silentStart >= 0 && (total - silentStart) / sr >= opts.minSilence) {
    runs.push({
      start: opts.from + silentStart / sr,
      end: opts.from + total / sr,
    });
  }
  return runs;
}
