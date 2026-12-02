export type ModelId = "whisper" | "modnet" | "clip" | "translate" | "tts";

export type ModelInfo = {
  id: ModelId;
  name: string;
  size: string;
};

export const AI_MODELS: Record<ModelId, ModelInfo> = {
  whisper: { id: "whisper", name: "Whisper (Auto Captions)", size: "~75 MB" },
  modnet: { id: "modnet", name: "MODNet (Background Removal)", size: "~25 MB" },
  clip: { id: "clip", name: "CLIP (Clip Search)", size: "~150 MB" },
  translate: { id: "translate", name: "Translation Model", size: "~120 MB" },
  tts: { id: "tts", name: "Text-to-Speech Model", size: "~60 MB" },
};

const keyFor = (id: ModelId) => `cutroom-model-ready:${id}`;

export function isModelReady(id: ModelId): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(keyFor(id)) === "1";
  } catch {
    return false;
  }
}

export function markModelReady(id: ModelId): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(keyFor(id), "1");
    }
  } catch {
    // ignore storage errors in restricted contexts
  }
}
