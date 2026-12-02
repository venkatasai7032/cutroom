"use client";

import { langDef } from "../lib/langs";

let worker: Worker | null = null;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./translateWorker.ts", import.meta.url), {
      type: "module",
    });
  }
  return worker;
}

export type TranslateOptions = {
  from: string;
  to: string;
  onStatus: (message: string, progress?: number) => void;
};

/** Translates subtitle lines with NLLB-200, fully inside the browser. */
export function translateLines(
  lines: string[],
  opts: TranslateOptions
): Promise<string[]> {
  const w = getWorker();
  const src = langDef(opts.from).nllb;
  const tgt = langDef(opts.to).nllb;
  return new Promise((resolve, reject) => {
    const onMessage = (e: MessageEvent) => {
      const d = e.data as {
        type: string;
        message?: string;
        progress?: number;
        done?: number;
        total?: number;
        lines?: string[];
      };
      if (d.type === "status") {
        opts.onStatus(d.message ?? "", d.progress);
      } else if (d.type === "progress") {
        opts.onStatus(
          `Translating ${d.done}/${d.total} lines`,
          d.total ? (d.done ?? 0) / d.total : undefined
        );
      } else if (d.type === "result") {
        w.removeEventListener("message", onMessage);
        resolve(d.lines ?? []);
      } else if (d.type === "error") {
        w.removeEventListener("message", onMessage);
        reject(new Error(d.message ?? "Translation failed"));
      }
    };
    w.addEventListener("message", onMessage);
    w.postMessage({ type: "translate", lines, src, tgt });
  });
}
