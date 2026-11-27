import { pipeline, env } from "@huggingface/transformers";

env.allowLocalModels = false;

const MODEL = "Xenova/nllb-200-distilled-600M";

type TranslatorFn = (
  text: string,
  opts: { src_lang: string; tgt_lang: string }
) => Promise<unknown>;

let translator: TranslatorFn | null = null;

function send(msg: Record<string, unknown>) {
  self.postMessage(msg);
}

function detectLocale(text: string): "eng_Latn" | "tel_Telu" | "hin_Deva" {
  if (/[\u0C00-\u0C7F]/.test(text)) return "tel_Telu";
  if (/[\u0900-\u097F]/.test(text)) return "hin_Deva";
  return "eng_Latn";
}

self.onmessage = async (e: MessageEvent) => {
  const { type, texts, target } = e.data as {
    type: string;
    texts: string[];
    target: "eng_Latn" | "tel_Telu" | "hin_Deva";
  };
  if (type !== "translate") return;

  try {
    if (!translator) {
      send({
        type: "status",
        message: "Downloading translation model (first time only)",
      });
      translator = (await (pipeline as unknown as (
        task: string,
        model: string,
        opts?: Record<string, unknown>
      ) => Promise<TranslatorFn>)("translation", MODEL, {
        dtype: "q8",
        progress_callback: (p: { status?: string; progress?: number }) => {
          if (p.status === "progress" && typeof p.progress === "number") {
            send({
              type: "status",
              message: "Downloading translation model",
              progress: p.progress / 100,
            });
          }
        },
      })) as TranslatorFn;
    }

    const out: string[] = [];
    for (let i = 0; i < texts.length; i++) {
      const text = texts[i];
      const src = detectLocale(text);
      send({
        type: "status",
        message: `Translating ${i + 1}/${texts.length}`,
      });
      if (src === target || text.trim().length === 0) {
        out.push(text);
        continue;
      }
      const res = (await translator(text, {
        src_lang: src,
        tgt_lang: target,
      })) as
        | { translation_text?: string }
        | { translation_text?: string }[];
      const single = Array.isArray(res) ? res[0] : res;
      out.push(single?.translation_text?.trim() || text);
    }
    send({ type: "result", texts: out });
  } catch (err) {
    send({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
