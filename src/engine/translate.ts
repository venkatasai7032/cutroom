import { useEditorStore } from "../store/editorStore";

export type TranslateTarget = "english" | "telugu" | "hindi";

const TARGET_CODE: Record<TranslateTarget, "eng_Latn" | "tel_Telu" | "hin_Deva"> = {
  english: "eng_Latn",
  telugu: "tel_Telu",
  hindi: "hin_Deva",
};

let worker: Worker | null = null;
function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./translateWorker.ts", import.meta.url), {
      type: "module",
    });
  }
  return worker;
}

/**
 * Translate every caption/text on the timeline to the target language,
 * on-device. Word-level timings don't survive re-translation, so karaoke
 * timing is dropped (phrase timing/position/style are kept).
 */
export async function translateCaptions(
  target: TranslateTarget,
  onStatus: (message: string, progress?: number) => void
): Promise<number> {
  const { texts } = useEditorStore.getState();
  if (texts.length === 0) {
    throw new Error("No captions to translate. Generate captions first.");
  }
  onStatus("Preparing translation");
  const sourceTexts = texts.map((t) => t.text);

  const translated = await new Promise<string[]>((resolve, reject) => {
    const w = getWorker();
    w.onmessage = (e: MessageEvent) => {
      const d = e.data as {
        type: string;
        message?: string;
        progress?: number;
        texts?: string[];
      };
      if (d.type === "status") onStatus(d.message ?? "", d.progress);
      else if (d.type === "result") resolve(d.texts ?? []);
      else if (d.type === "error") reject(new Error(d.message));
    };
    w.onerror = (e) => reject(new Error(e.message || "Worker error"));
    w.postMessage({
      type: "translate",
      texts: sourceTexts,
      target: TARGET_CODE[target],
    });
  });

  const { setManyTexts } = useEditorStore.getState();
  setManyTexts(
    texts.map((t, i) => ({ id: t.id, text: translated[i] ?? t.text }))
  );
  return texts.length;
}
