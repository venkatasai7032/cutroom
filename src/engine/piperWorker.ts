import { InferenceSession, Tensor, env } from "onnxruntime-web";
import {
  PIPER_ASSETS_CACHE,
  PIPER_PHONEMIZE_DATA_URL,
  PIPER_PHONEMIZE_WASM_URL,
  PIPER_PHONEMIZE_WORKER_URL,
  PIPER_TE_CACHE,
  PIPER_TE_CONFIG_URL,
  PIPER_TE_MODEL_URL,
  PIPER_TE_SAMPLE_RATE,
} from "../lib/piperTe";

/**
 * Telugu Piper (VITS) synthesis in a Web Worker:
 * - Voice model + config download once from Hugging Face (cached).
 * - Phonemization runs in a nested worker (`/piper/phonemize-worker.js`,
 *   the piper-phonemize espeak-ng engine) so Telugu text becomes exact
 *   Piper phoneme ids. Its wasm/data assets download once from CDN.
 * - Inference via onnxruntime-web; wasm runtime files load from CDN
 *   (same approach as Transformers.js in the other workers).
 */

env.wasm.wasmPaths =
  "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";

type VoiceConfig = {
  audio: { sample_rate: number };
  espeak: { voice: string };
  phoneme_id_map: Record<string, number[]>;
  num_speakers: number;
  speaker_id_map: Record<string, number>;
  inference: { noise_scale: number; length_scale: number; noise_w: number };
};

function send(msg: Record<string, unknown>, transfer: Transferable[] = []) {
  (self as unknown as Worker).postMessage(msg, transfer);
}

async function fetchBuffer(
  url: string,
  cacheName: string,
  onProgress?: (p: number) => void,
): Promise<ArrayBuffer> {
  let cache: Cache | null = null;
  try {
    cache = await caches.open(cacheName);
    const hit = await cache.match(url);
    if (hit) return hit.arrayBuffer();
  } catch {
    cache = null;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const total = Number(res.headers.get("content-length") ?? 0);
  let buffer: ArrayBuffer;
  if (res.body && total > 0 && onProgress) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let done = 0;
    for (;;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      if (value) {
        chunks.push(value);
        done += value.byteLength;
        onProgress(Math.min(1, done / total));
      }
    }
    buffer = new Uint8Array(done).buffer;
    const all = new Uint8Array(buffer);
    let at = 0;
    for (const c of chunks) {
      all.set(c, at);
      at += c.byteLength;
    }
  } else {
    buffer = await res.arrayBuffer();
  }
  try {
    await cache?.put(url, new Response(buffer.slice(0)));
  } catch {
    // Cache full/blocked — synthesis still works this session.
  }
  return buffer;
}

// --- Voice model -----------------------------------------------------------

let sessionPromise: Promise<{ session: InferenceSession; config: VoiceConfig }> | null =
  null;

function ensureSession(
  onProgress: (p: number) => void,
): Promise<{ session: InferenceSession; config: VoiceConfig }> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const [configBuf, modelBuf] = await Promise.all([
        fetchBuffer(PIPER_TE_CONFIG_URL, PIPER_TE_CACHE),
        fetchBuffer(PIPER_TE_MODEL_URL, PIPER_TE_CACHE, onProgress),
      ]);
      const config = JSON.parse(new TextDecoder().decode(configBuf)) as VoiceConfig;
      const session = await InferenceSession.create(modelBuf);
      return { session, config };
    })();
    sessionPromise.catch(() => {
      sessionPromise = null;
    });
  }
  return sessionPromise;
}

// --- Phonemizer worker -----------------------------------------------------

let phoneWorker: Worker | null = null;
let phoneReady: Promise<Worker> | null = null;

function callPhonemizer(w: Worker, msg: unknown): Promise<unknown> {
  return new Promise((resolve) => {
    const handler = (e: MessageEvent) => {
      w.removeEventListener("message", handler);
      resolve(e.data);
    };
    w.addEventListener("message", handler);
    w.postMessage(msg);
  });
}

function ensurePhonemizer(
  onProgress: (p: number) => void,
): Promise<Worker> {
  if (!phoneReady) {
    phoneReady = (async () => {
      const w = new Worker(PIPER_PHONEMIZE_WORKER_URL);
      phoneWorker = w;
      w.postMessage({ type: "constructor", data: {} });
      const [wasmBuf, dataBuf] = await Promise.all([
        fetchBuffer(PIPER_PHONEMIZE_WASM_URL, PIPER_ASSETS_CACHE, (p) =>
          onProgress(p * 0.3),
        ),
        fetchBuffer(PIPER_PHONEMIZE_DATA_URL, PIPER_ASSETS_CACHE, (p) =>
          onProgress(0.3 + p * 0.7),
        ),
      ]);
      const wasmUrl = URL.createObjectURL(
        new Blob([wasmBuf], { type: "application/wasm" }),
      );
      const dataUrl = URL.createObjectURL(
        new Blob([dataBuf], { type: "application/octet-stream" }),
      );
      await callPhonemizer(w, { type: "loadModule", data: [wasmUrl, dataUrl] });
      return w;
    })();
    phoneReady.catch(() => {
      phoneReady = null;
      phoneWorker?.terminate();
      phoneWorker = null;
    });
  }
  return phoneReady;
}

async function phonemize(
  w: Worker,
  text: string,
  config: VoiceConfig,
): Promise<number[]> {
  const res = (await callPhonemizer(w, {
    type: "phonemize",
    data: [text, [config]],
  })) as { phoneme_ids?: number[] };
  if (!res?.phoneme_ids?.length) {
    throw new Error("The Telugu voice could not read that text.");
  }
  return res.phoneme_ids;
}

// --- Speak handler ---------------------------------------------------------

type SpeakRequest = {
  type: string;
  text: string;
  speaker?: number;
  speed?: number;
};

self.onmessage = async (e: MessageEvent<SpeakRequest>) => {
  const { type, text, speaker, speed } = e.data;
  if (type !== "speak") return;
  try {
    const clean = (text ?? "").trim();
    if (!clean) throw new Error("Type something to narrate.");
    send({ type: "status", message: "Loading the Telugu voice (first time only)" });
    const { session, config } = await ensureSession((p) =>
      send({
        type: "status",
        message: "Downloading the Telugu voice (~77 MB, once)",
        progress: p,
      }),
    );
    send({ type: "status", message: "Preparing the Telugu phonemizer" });
    const pw = await ensurePhonemizer((p) =>
      send({
        type: "status",
        message: "Downloading the phonemizer (~19 MB, once)",
        progress: p,
      }),
    );
    send({ type: "status", message: "Speaking" });
    const phonemeIds = await phonemize(pw, clean, config);
    const ids = BigInt64Array.from(phonemeIds.map((n) => BigInt(n)));
    const speedVal = typeof speed === "number" && speed > 0 ? speed : 1;
    const feeds: Record<string, Tensor> = {
      input: new Tensor("int64", ids, [1, ids.length]),
      input_lengths: new Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
      scales: new Tensor("float32", [
        config.inference.noise_scale,
        config.inference.length_scale / speedVal,
        config.inference.noise_w,
      ]),
    };
    if (config.num_speakers > 1) {
      const sid = Math.min(
        Math.max(0, Math.floor(speaker ?? 0)),
        config.num_speakers - 1,
      );
      feeds.sid = new Tensor("int64", BigInt64Array.from([BigInt(sid)]), [1]);
    }
    const out = await session.run(feeds);
    const audio = out.output.data as Float32Array;
    const sampleRate = config.audio?.sample_rate ?? PIPER_TE_SAMPLE_RATE;
    send({ type: "result", audio, sampleRate }, [audio.buffer as ArrayBuffer]);
  } catch (err) {
    send({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
