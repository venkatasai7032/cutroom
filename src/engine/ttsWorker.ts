import { pipeline, env } from "@huggingface/transformers";

env.allowLocalModels = false;

type TtsFn = (
  text: string,
  opts: Record<string, unknown>
) => Promise<unknown>;
type PipelineFn = (
  task: string,
  model: string,
  opts: Record<string, unknown>
) => Promise<TtsFn>;

let tts: TtsFn | null = null;
let loadedKey = "";

function send(msg: Record<string, unknown>) {
  self.postMessage(msg);
}

self.onmessage = async (e: MessageEvent) => {
  const { type, text, model } = e.data as {
    type: string;
    text: string;
    model: string;
  };
  if (type !== "speak") return;
  try {
    if (!tts || loadedKey !== model) {
      send({ type: "status", message: "Loading the offline voice (first time only)" });
      const make = pipeline as unknown as PipelineFn;
      tts = await make("text-to-speech", model, {
        dtype: "q8",
        progress_callback: (p: { status?: string; progress?: number }) => {
          if (p.status === "progress" && typeof p.progress === "number") {
            send({
              type: "status",
              message: "Downloading the offline voice",
              progress: p.progress / 100,
            });
          }
        },
      });
      loadedKey = model;
    }
    send({ type: "status", message: "Speaking" });
    const out = (await tts(text, {})) as {
      audio?: Float32Array;
      sampling_rate?: number;
    };
    if (!out?.audio) throw new Error("The voice model returned no audio");
    const audio = out.audio;
    const sampleRate = out.sampling_rate ?? 16000;
    // Structured clone copies the buffer; keep it simple and reliable.
    send({ type: "result", audio, sampleRate });
  } catch (err) {
    send({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
