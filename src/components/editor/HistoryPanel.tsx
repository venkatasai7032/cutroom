"use client";

import { useMemo } from "react";
import { labelHistory } from "../../lib/history";
import { useEditorStore } from "../../store/editorStore";
import { useUiStore } from "../../store/uiStore";

/** Named undo history: see what each step did and jump straight to it. */
export default function HistoryPanel() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const past = useEditorStore((s) => s.past);
  const timeline = useEditorStore((s) => s.timeline);
  const texts = useEditorStore((s) => s.texts);
  const overlays = useEditorStore((s) => s.overlays);
  const audio = useEditorStore((s) => s.audio);
  const adjustments = useEditorStore((s) => s.adjustments);
  const travelTo = useEditorStore((s) => s.travelTo);

  const steps = useMemo(
    () =>
      labelHistory(past, {
        timeline: timeline as never,
        texts: texts as never,
        overlays: overlays as never,
        audio: audio as never,
        adjustments,
      }),
    [past, timeline, texts, overlays, audio, adjustments]
  );

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">
        {te ? "🕘 చరిత్ర" : "🕘 History"}
        <span className="ml-1 text-[11px] font-normal text-neutral-500">{past.length}</span>
      </summary>
      {past.length === 0 ? (
        <p className="mt-1 text-[11px] text-neutral-500">
          {te ? "ఇంకా మార్పులు లేవు." : "No edits yet."}
        </p>
      ) : (
        <ol className="mt-2 max-h-56 space-y-0.5 overflow-y-auto">
          <li className="flex items-center justify-between rounded bg-cyan-400/10 px-2 py-1 text-[11px] text-cyan-200">
            <span>{te ? "ఇప్పుడు" : "Now"}</span>
            <span className="text-neutral-500">−0</span>
          </li>
          {[...steps].reverse().map((step) => {
            const undos = past.length - step.index;
            return (
              <li key={step.index}>
                <button
                  onClick={() => travelTo(step.index)}
                  className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[11px] text-neutral-300 hover:bg-neutral-800"
                  title={te ? "ఈ స్టెప్‌కి వెళ్లండి" : "Jump to this step"}
                >
                  <span className="truncate">{step.label}</span>
                  <span className="shrink-0 text-neutral-600">−{undos}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-1 text-[10px] leading-snug text-neutral-600">
        {te
          ? "50 స్టెప్స్ దాకా గుర్తుంచుకుంటుంది. ఏదైనా స్టెప్ నొక్కితే అక్కడికి వెళ్తుంది."
          : "Keeps 50 steps. Click any step to jump back (or forward) to it."}
      </p>
    </details>
  );
}
