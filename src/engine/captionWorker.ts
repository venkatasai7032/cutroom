import { pipeline, env } from "@huggingface/transformers";

env.allowLocalModels = false;

type AsrFn = (
  audio: Float32Array,
  opts: Record<string, unknown>
) => Promise<unknown>;
type PipelineFn = (
  task: string,
  model: string,
  opts: Record<string, unknown>
) => Promise<AsrFn>;

const MODELS = {
  fast: "onnx-community/whisper-base",
  better: "onnx-community/whisper-small",
};

let asr: AsrFn | null = null;
let loadedKey = "";

function send(msg: Record<string, unknown>) {
  self.postMessage(msg);
}

async function pickDevice(): Promise<"webgpu" | "wasm"> {
  try {
    const gpu = (
      navigator as unknown as {
        gpu?: { requestAdapter: () => Promise<unknown> };
      }
    ).gpu;
    if (gpu && (await gpu.requestAdapter())) return "webgpu";
  } catch {
    // WebGPU ledu
  }
  return "wasm";
}

async function load(
  model: keyof typeof MODELS,
  device: "webgpu" | "wasm"
): Promise<AsrFn> {
  const make = pipeline as unknown as PipelineFn;
  return make("automatic-speech-recognition", MODELS[model], {
    device,
    dtype:
      device === "webgpu"
        ? { encoder_model: "fp32", decoder_model_merged: "q4" }
        : "q8",
    progress_callback: (p: { status?: string; progress?: number }) => {
      if (p.status === "progress" && typeof p.progress === "number") {
        send({
          type: "status",
          message: "Downloading AI model",
          progress: p.progress / 100,
        });
      }
    },
  });
}

self.onmessage = async (e: MessageEvent) => {
  const { type, audio, model, language, wordTimestamps } = e.data as {
    type: string;
    audio: Float32Array;
    model: keyof typeof MODELS;
    language: string;
    wordTimestamps?: boolean;
  };
  if (type !== "transcribe") return;

  try {
    let device = await pickDevice();
    const key = `${model}-${device}`;
    if (!asr || loadedKey !== key) {
      send({
        type: "status",
        message: "Downloading AI model (first time only)",
      });
      try {
        asr = await load(model, device);
      } catch (err) {
        if (device === "webgpu") {
          device = "wasm";
          asr = await load(model, "wasm");
        } else {
          throw err;
        }
      }
      loadedKey = `${model}-${device}`;
    }

    send({ type: "status", message: "Transcribing speech" });
    const opts: Record<string, unknown> = {
      return_timestamps: wordTimestamps ? "word" : true,
      chunk_length_s: 30,
      stride_length_s: 5,
      task: "transcribe",
    };
    if (language && language !== "auto") opts.language = language;

    const out = await asr(audio, opts);
    const res = (Array.isArray(out) ? out[0] : out) as {
      chunks?: { text: string; timestamp: [number, number | null] }[];
    };
    send({ type: "result", chunks: res.chunks ?? [] });
  } catch (err) {
    send({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};