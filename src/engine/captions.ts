import { useEditorStore, type TextOverlay } from "../store/editorStore";
import { totalDuration } from "../lib/timeline";

export type CaptionOptions = {
  model: "fast" | "better";
  language: string;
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
    const buf = decoded.get(seg.clipId);
    if (buf) {
      const src = off.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = seg.speed ?? 1;
      src.connect(off.destination);
      src.start(at, seg.start, dur);
    }
    at += dur / (seg.speed ?? 1);
  }
  const rendered = await off.startRendering();
  return rendered.getChannelData(0).slice();
}

function toCaptionItems(
  chunks: Chunk[],
  total: number,
  language: string
): Omit<TextOverlay, "id">[] {
  const font =
    language === "telugu" || language === "hindi"
      ? "'Nirmala UI', sans-serif"
      : "Arial, sans-serif";
  const MAX_WORDS = 5;

  // Normalize raw chunks into word objects with sane, monotonic times.
  const words = chunks
    .map((c) => ({
      text: c.text.trim(),
      start: Math.max(0, c.timestamp[0] ?? 0),
      end: c.timestamp[1] ?? null as number | null,
    }))
    .filter((w) => w.text.length > 0);
  for (let i = 0; i < words.length; i++) {
    if (words[i].end == null || words[i].end! < words[i].start) {
      words[i].end =
        i + 1 < words.length
          ? Math.max(words[i].start + 0.05, words[i + 1].start)
          : words[i].start + 0.5;
    }
  }

  const items: Omit<TextOverlay, "id">[] = [];
  for (let k = 0; k < words.length; k += MAX_WORDS) {
    const group = words.slice(k, k + MAX_WORDS);
    const start = Math.max(0, group[0].start);
    if (start >= total) break;
    const end = Math.min(
      Math.max(group[group.length - 1].end!, start + 0.3),
      total
    );
    items.push({
      text: group.map((g) => g.text).join(" "),
      words: group.map((g) => ({
        text: g.text,
        offset: Math.max(0, g.start - start),
        duration: Math.max(0.05, g.end! - g.start),
      })),
      karaoke: true,
      start,
      duration: Math.max(0.3, end - start),
      x: 50,
      y: 82,
      size: 6,
      color: "#ffffff",
      bold: true,
      font,
    });
  }
  return items;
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

  const chunks = await new Promise<Chunk[]>((resolve, reject) => {
    const w = getWorker();
    w.onmessage = (e: MessageEvent) => {
      const d = e.data as {
        type: string;
        message?: string;
        progress?: number;
        chunks?: Chunk[];
      };
      if (d.type === "status") opts.onStatus(d.message ?? "", d.progress);
      else if (d.type === "result") resolve(d.chunks ?? []);
      else if (d.type === "error") reject(new Error(d.message));
    };
    w.onerror = (e) => reject(new Error(e.message || "Worker error"));
    w.postMessage(
      {
        type: "transcribe",
        audio,
        model: opts.model,
        language: opts.language,
      },
      [audio.buffer]
    );
  });

  const items = toCaptionItems(chunks, total, opts.language);
  if (items.length === 0) {
    throw new Error("No speech detected. Try a video with clear spoken audio.");
  }
  return items;
}