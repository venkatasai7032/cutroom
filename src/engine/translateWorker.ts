import { pipeline, env } from "@huggingface/transformers";

env.allowLocalModels = false;

type TranslateFn = (
  input: string[] | string,
  opts: Record<string, unknown>
) => Promise<unknown>;
type PipelineFn = (
  task: string,
  model: string,
  opts: Record<string, unknown>
) => Promise<TranslateFn>;

const MODEL = "Xenova/nllb-200-distilled-600M";

let translator: TranslateFn | null = null;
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

async function load(device: "webgpu" | "wasm"): Promise<TranslateFn> {
  const make = pipeline as unknown as PipelineFn;
  return make("translation", MODEL, {
    device,
    dtype: device === "webgpu" ? "q4" : "q8",
    progress_callback: (p: { status?: string; progress?: number }) => {
      if (p.status === "progress" && typeof p.progress === "number") {
        send({
          type: "status",
          message: "Downloading the offline translation model",
          progress: p.progress / 100,
        });
      }
    },
  });
}

self.onmessage = async (e: MessageEvent) => {
  const { type, lines, src, tgt } = e.data as {
    type: string;
    lines: string[];
    src: string;
    tgt: string;
  };
  if (type !== "translate") return;
  try {
    let device = await pickDevice();
    if (!translator || loadedKey !== device) {
      send({
        type: "status",
        message: "Loading the translation model (first time only)",
      });
      try {
        translator = await load(device);
      } catch (err) {
        if (device === "webgpu") {
          device = "wasm";
          translator = await load("wasm");
        } else {
          throw err;
        }
      }
      loadedKey = device;
    }

    const out: string[] = [];
    const batch = 8;
    for (let i = 0; i < lines.length; i += batch) {
      const slice = lines.slice(i, i + batch).map((t) => t.trim() || " ");
      const res = await translator(slice, { src_lang: src, tgt_lang: tgt });
      const arr = (Array.isArray(res) ? res : [res]) as {
        translation_text?: string;
      }[];
      for (let j = 0; j < slice.length; j++) {
        out.push((arr[j]?.translation_text ?? "").trim() || lines[i + j]);
      }
      send({
        type: "progress",
        done: Math.min(lines.length, i + batch),
        total: lines.length,
      });
    }
    send({ type: "result", lines: out });
  } catch (err) {
    send({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
