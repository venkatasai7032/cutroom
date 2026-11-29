"use client";

import { useRef, useState } from "react";
import { parseSrt, toSrt } from "../../lib/srt";
import { useEditorStore, type TextOverlay } from "../../store/editorStore";

function download(text: string, name: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export default function SubtitleTools() {
  const texts = useEditorStore((s) => s.texts);
  const addCaptions = useEditorStore((s) => s.addCaptions);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");

  async function onFile(file: File) {
    try {
      const raw = await file.text();
      const cues = parseSrt(raw);
      if (cues.length === 0) {
        setMsg("No cues found in that file.");
        return;
      }
      const items: Omit<TextOverlay, "id">[] = cues.map((c) => ({
        text: c.text,
        start: c.start,
        duration: Math.max(0.2, c.end - c.start),
        x: 50,
        y: 84,
        size: 6,
        color: "#ffffff",
        bold: true,
        font: "Arial, sans-serif",
        strokeColor: "#000000",
      }));
      addCaptions(items);
      setMsg(`Imported ${cues.length} cues.`);
    } catch {
      setMsg("Could not read that file.");
    }
  }

  return (
    <div className="rounded border border-neutral-800 p-2">
      <p className="font-semibold">Subtitles (.srt)</p>
      <div className="mt-2 grid grid-cols-2 gap-1">
        <button
          onClick={() => {
            if (texts.length === 0) {
              setMsg("No text or captions to export yet.");
              return;
            }
            download(
              toSrt(texts),
              "cutroom-captions.srt",
              "application/x-subrip"
            );
            setMsg(`Exported ${texts.length} cues.`);
          }}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
        >
          Export .srt
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
        >
          Import .srt
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".srt,.vtt,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onFile(f);
          e.target.value = "";
        }}
      />
      {msg && (
        <p className="mt-1 text-[11px] leading-snug text-neutral-500">{msg}</p>
      )}
    </div>
  );
}
