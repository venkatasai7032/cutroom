/** Singleton bridge to the Kokoro TTS worker. */

export type VoiceOption = {
  id: string;
  label: string;
  gender: "F" | "M";
  accent: "US" | "UK";
};

/** Small curated voice list (Kokoro ships ~50). */
export const VOICES: VoiceOption[] = [
  { id: "af_heart", label: "Heart · US", gender: "F", accent: "US" },
  { id: "af_bella", label: "Bella · US", gender: "F", accent: "US" },
  { id: "af_nicole", label: "Nicole · US", gender: "F", accent: "US" },
  { id: "am_adam", label: "Adam · US", gender: "M", accent: "US" },
  { id: "am_michael", label: "Michael · US", gender: "M", accent: "US" },
  { id: "bf_emma", label: "Emma · UK", gender: "F", accent: "UK" },
  { id: "bf_isabella", label: "Isabella · UK", gender: "F", accent: "UK" },
  { id: "bm_george", label: "George · UK", gender: "M", accent: "UK" },
  { id: "bm_lewis", label: "Lewis · UK", gender: "M", accent: "UK" },
];

let worker: Worker | null = null;
let busy = false;

export async function synthesizeVoiceover(opts: {
  text: string;
  voice: string;
  speed: number;
  onStatus?: (message: string, progress?: number) => void;
}): Promise<{ url: string; duration: number }> {
  const text = opts.text.trim();
  if (!text) throw new Error("Enter some text first (or fill from captions).");
  if (busy) throw new Error("A voiceover is already being generated.");
  busy = true;
  try {
    if (!worker) {
      worker = new Worker(new URL("./ttsWorker.ts", import.meta.url), {
        type: "module",
      });
    }
    return await new Promise((resolve, reject) => {
      const onMessage = (e: MessageEvent) => {
        const msg = e.data as
          | { type: "status"; message: string; progress?: number }
          | { type: "result"; wav: ArrayBuffer; duration: number }
          | { type: "error"; message: string };
        if (msg.type === "status") {
          opts.onStatus?.(msg.message, msg.progress);
        } else if (msg.type === "result") {
          cleanup();
          const blob = new Blob([msg.wav], { type: "audio/wav" });
          resolve({ url: URL.createObjectURL(blob), duration: msg.duration });
        } else if (msg.type === "error") {
          cleanup();
          reject(new Error(msg.message));
        }
      };
      const onError = (e: ErrorEvent) => {
        cleanup();
        reject(new Error(e.message || "TTS worker failed"));
      };
      const cleanup = () => {
        worker?.removeEventListener("message", onMessage);
        worker?.removeEventListener("error", onError);
      };
      worker!.addEventListener("message", onMessage);
      worker!.addEventListener("error", onError);
      worker!.postMessage({
        text,
        voice: opts.voice,
        speed: opts.speed,
      });
    });
  } finally {
    busy = false;
  }
}
