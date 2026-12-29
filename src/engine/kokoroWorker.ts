import { KokoroTTS } from "kokoro-js";

/**
 * Kokoro neural TTS in a Web Worker (same pattern as the MMS worker):
 * the ~92 MB q8 model downloads once from Hugging Face (cached by the
 * browser/Transformers.js cache afterwards), then synthesis is fully
 * offline. Kokoro-js bundles its own phonemizer, so English text goes
 * in and 24 kHz float audio comes out.
 */

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

type Engine = InstanceType<typeof KokoroTTS>;
type GenerateOpts = NonNullable<Parameters<Engine["generate"]>[1]>;

let engine: Engine | null = null;
let loading: Promise<Engine> | null = null;

function send(msg: Record<string, unknown>, transfer: Transferable[] = []) {
  (self as unknown as Worker).postMessage(msg, transfer);
}

function ensure(onProgress: (p: number) => void): Promise<Engine> {
  if (engine) return Promise.resolve(engine);
  if (!loading) {
    loading = KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: "q8",
      device: "wasm",
      progress_callback: (p: { status?: string; progress?: number }) => {
        if (p.status === "progress" && typeof p.progress === "number") {
          onProgress(Math.min(1, Math.max(0, p.progress / 100)));
        }
      },
    }).then((m) => {
      engine = m;
      return m;
    });
    // A failed download shouldn't poison later retries.
    loading.catch(() => {
      loading = null;
    });
  }
  return loading;
}

type SpeakRequest = {
  type: string;
  text: string;
  voice: string;
  speed?: number;
};

self.onmessage = async (e: MessageEvent<SpeakRequest>) => {
  const { type, text, voice, speed } = e.data;
  if (type !== "speak") return;
  try {
    const clean = (text ?? "").trim();
    if (!clean) throw new Error("Type something to narrate.");
    send({ type: "status", message: "Loading the neural voice (first time only)" });
    const eng = await ensure((p) =>
      send({
        type: "status",
        message: "Downloading the neural voice (~95 MB, once)",
        progress: p,
      }),
    );
    send({ type: "status", message: "Speaking" });
    const opts: GenerateOpts = {
      voice: voice as GenerateOpts["voice"],
      speed: typeof speed === "number" && speed > 0 ? speed : 1,
    };
    const out = await eng.generate(clean, opts);
    const audio = out.audio as Float32Array;
    const sampleRate =
      (out as { sampling_rate?: number }).sampling_rate ?? 24000;
    send({ type: "result", audio, sampleRate }, [audio.buffer as ArrayBuffer]);
  } catch (err) {
    send({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
