import { useEditorStore, type TextOverlay } from "../store/editorStore";
import { segDur, totalDuration } from "../lib/timeline";

export type CaptionOptions = {
  model: "fast" | "better";
  language: string;
  /** Ask Whisper for word level timestamps and build karaoke captions. */
  karaoke?: boolean;
  onStatus: (message: string, progress?: number) => void;
};

type Chunk = { text: string; timestamp: [number, number | null] };

let worker: Worker | null = null;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./captionWorker.ts", import.meta.url), {
      type: "module",
    });
  }
  return worker;
}

async function timelineAudio16k(): Promise<Float32Array | null> {
  const { timeline, clips } = useEditorStore.getState();
  const total = totalDuration(timeline);
  if (total <= 0) return null;

  const ctx = new AudioContext();
  const decoded = new Map<string, AudioBuffer>();
  for (const id of new Set(timeline.map((s) => s.clipId))) {
    const clip = clips.find((c) => c.id === id);
    if (!clip) continue;
    try {
      const data = await (await fetch(clip.url)).arrayBuffer();
      decoded.set(id, await ctx.decodeAudioData(data));
    } catch {
      // ee clip ki audio ledu
    }
  }
  await ctx.close();
  if (decoded.size === 0) return null;

  const rate = 16000;
  const off = new OfflineAudioContext(1, Math.ceil(total * rate), rate);
  let at = 0;
  for (const seg of timeline) {
    const dur = seg.end - seg.start;
    const outDur = segDur(seg);
    const buf = decoded.get(seg.clipId);
    if (buf) {
      const src = off.createBufferSource();
      src.buffer = buf;
      // Speed ramps are averaged here: captions only need the timing.
      src.playbackRate.value = Math.max(0.0625, dur / Math.max(0.001, outDur));
      src.connect(off.destination);
      src.start(at, seg.start, dur);
    }
    at += outDur;
  }
  const rendered = await off.startRendering();
  return rendered.getChannelData(0).slice();
}

type Word = { text: string; start: number; end: number };

function chunkWords(chunks: Chunk[], total: number): Word[] {
  const words: Word[] = [];
  chunks.forEach((c, i) => {
    const text = c.text.trim();
    if (!text) return;
    const start = Math.max(0, c.timestamp[0] ?? 0);
    if (start >= total) return;
    const next = chunks[i + 1]?.timestamp[0];
    const end = Math.min(
      total,
      Math.max(
        c.timestamp[1] ?? next ?? start + 0.4,
        start + 0.16
      )
    );
    for (const w of text.split(/\s+/)) {
      if (w) words.push({ text: w, start, end });
    }
  });
  return words;
}

/** Bundled caption font stack for a Whisper language (name or ISO code). */
export function captionFontFor(language: string): string {
  switch (language) {
    case "telugu":
    case "te":
      return "'Noto Sans Telugu', 'Nirmala UI', sans-serif";
    case "hindi":
    case "hi":
      return "'Noto Sans Devanagari', 'Nirmala UI', sans-serif";
    case "tamil":
    case "ta":
      return "'Noto Sans Tamil', sans-serif";
    case "kannada":
    case "kn":
      return "'Noto Sans Kannada', sans-serif";
    case "malayalam":
    case "ml":
      return "'Noto Sans Malayalam', sans-serif";
    case "bengali":
    case "bn":
      return "'Noto Sans Bengali', sans-serif";
    default:
      return "Arial, sans-serif";
  }
}

function karaokeItems(
  chunks: Chunk[],
  total: number,
  language: string
): Omit<TextOverlay, "id">[] {
  const font = captionFontFor(language);
  const words = chunkWords(chunks, total);
  const PER_LINE = 4;
  const items: Omit<TextOverlay, "id">[] = [];

  for (let i = 0; i < words.length; i += PER_LINE) {
    const group = words.slice(i, i + PER_LINE);
    const start = group[0].start;
    const end = Math.max(
      group[group.length - 1].end,
      start + 0.25
    );
    const duration = Math.min(total, end + 0.12) - start;
    if (duration <= 0) continue;
    items.push({
      text: group.map((w) => w.text).join(" "),
      start,
      duration,
      x: 50,
      y: 84,
      size: 6.5,
      color: "#ffffff",
      bold: true,
      font,
      strokeColor: "#000000",
      strokeWidth: 6,
      shadow: 55,
      karaoke: true,
      karaokeStyle: "color",
      karaokeColor: "#ffd400",
      words: group.map((w) => ({
        text: w.text,
        start: Math.max(0, w.start - start),
        end: Math.max(0.05, Math.min(duration, w.end - start)),
      })),
    });
  }
  return items;
}

function toCaptionItems(
  chunks: Chunk[],
  total: number,
  language: string
): Omit<TextOverlay, "id">[] {
  const font = captionFontFor(language);
  const MAX_WORDS = 5;
  const items: Omit<TextOverlay, "id">[] = [];

  chunks.forEach((c, i) => {
    const text = c.text.trim();
    if (!text) return;
    const start = Math.max(0, c.timestamp[0] ?? 0);
    if (start >= total) return;
    const nextStart = chunks[i + 1]?.timestamp[0];
    let end = c.timestamp[1] ?? nextStart ?? start + 2;
    end = Math.min(Math.max(end, start + 0.3), total);

    const words = text.split(/\s+/);
    const groups: string[] = [];
    for (let k = 0; k < words.length; k += MAX_WORDS) {
      groups.push(words.slice(k, k + MAX_WORDS).join(" "));
    }
    const chars = groups.reduce((a, g) => a + g.length, 0) || 1;
    let t = start;
    for (const g of groups) {
      const d = ((end - start) * g.length) / chars;
      items.push({
        text: g,
        start: t,
        duration: Math.max(0.3, d),
        x: 50,
        y: 82,
        size: 6,
        color: "#ffffff",
        bold: true,
        font,
      });
      t += d;
    }
  });
  return items;
}

function runWhisper(
  audio: Float32Array,
  model: CaptionOptions["model"],
  language: string,
  wordTimestamps: boolean,
  onStatus: CaptionOptions["onStatus"]
): Promise<Chunk[]> {
  return new Promise<Chunk[]>((resolve, reject) => {
    const w = getWorker();
    w.onmessage = (e: MessageEvent) => {
      const d = e.data as {
        type: string;
        message?: string;
        progress?: number;
        chunks?: Chunk[];
      };
      if (d.type === "status") onStatus(d.message ?? "", d.progress);
      else if (d.type === "result") resolve(d.chunks ?? []);
      else if (d.type === "error") reject(new Error(d.message));
    };
    w.onerror = (e) => reject(new Error(e.message || "Worker error"));
    w.postMessage(
      { type: "transcribe", audio, model, language, wordTimestamps },
      [audio.buffer]
    );
  });
}

export type TranscriptWord = { text: string; start: number; end: number };

/**
 * Transcribes the whole timeline for the text editor. Returns word-level
 * timings in output time, all on-device.
 */
export async function transcribeTimeline(opts: {
  model: CaptionOptions["model"];
  language: string;
  onStatus: CaptionOptions["onStatus"];
}): Promise<TranscriptWord[]> {
  opts.onStatus("Preparing audio");
  const audio = await timelineAudio16k();
  if (!audio) {
    throw new Error(
      "The timeline has no audio. Import a video that has audio."
    );
  }
  const total = totalDuration(useEditorStore.getState().timeline);
  const chunks = await runWhisper(
    audio,
    opts.model,
    opts.language,
    true,
    opts.onStatus
  );

  const words: TranscriptWord[] = [];
  for (const c of chunks) {
    const text = c.text.trim();
    if (!text) continue;
    const start = Math.max(0, c.timestamp[0] ?? 0);
    const end = Math.min(
      total,
      Math.max(c.timestamp[1] ?? start + 0.3, start + 0.12)
    );
    const parts = text.split(/\s+/).filter(Boolean);
    if (parts.length === 0) continue;
    const span = Math.max(0.12, end - start);
    parts.forEach((part, i) => {
      words.push({
        text: part,
        start: start + (span * i) / parts.length,
        end: start + (span * (i + 1)) / parts.length,
      });
    });
  }
  if (words.length === 0) {
    throw new Error("No speech detected. Try a video with clear spoken audio.");
  }
  return words;
}

export async function generateCaptions(
  opts: CaptionOptions
): Promise<Omit<TextOverlay, "id">[]> {
  opts.onStatus("Preparing audio");
  const audio = await timelineAudio16k();
  if (!audio) {
    throw new Error(
      "The timeline has no audio. Import a video that has audio."
    );
  }
  const total = totalDuration(useEditorStore.getState().timeline);

  const chunks = await runWhisper(
    audio,
    opts.model,
    opts.language,
    opts.karaoke ?? true,
    opts.onStatus
  );

  const items =
    opts.karaoke === false
      ? toCaptionItems(chunks, total, opts.language)
      : karaokeItems(chunks, total, opts.language);
  if (items.length === 0) {
    throw new Error("No speech detected. Try a video with clear spoken audio.");
  }
  return items;
}