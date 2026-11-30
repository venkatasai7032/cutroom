"use client";

import { useRef, useState } from "react";
import { buildPack, mergeLooks, parsePack } from "../../lib/stylePack";
import { listFxPresets, registerFxPreset } from "../../lib/plugins";
import { useProjectStore } from "../../store/projectStore";
import { useEditorStore } from "../../store/editorStore";

/** Export / import looks and project settings as a portable JSON file. */
export default function StylePackPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const project = useProjectStore();

  function save() {
    const pack = buildPack(listFxPresets(), {
      aspect: project.aspect,
      normalizeAudio: project.normalizeAudio,
      targetLufs: project.targetLufs,
      denoise: project.denoise,
      duckMusic: project.duckMusic,
      voiceEnhance: project.voiceEnhance,
      beatSnap: project.beatSnap,
    });
    const blob = new Blob([JSON.stringify(pack, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cutroom-style-pack.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    setMsg(`Exported ${pack.looks.length} look(s) and the project settings.`);
  }

  async function load(file: File) {
    const text = await file.text();
    const { pack, error } = parsePack(text);
    if (!pack) {
      setMsg(error ?? "Could not read that pack.");
      return;
    }
    const merged = mergeLooks(listFxPresets(), pack.looks);
    for (const look of merged) registerFxPreset(look);
    const p = useProjectStore.getState();
    if (pack.settings.aspect) p.setAspect(pack.settings.aspect as typeof p.aspect);
    if (typeof pack.settings.normalizeAudio === "boolean")
      p.setNormalizeAudio(pack.settings.normalizeAudio);
    if (typeof pack.settings.targetLufs === "number") p.setTargetLufs(pack.settings.targetLufs);
    if (pack.settings.denoise) p.setDenoise(pack.settings.denoise);
    if (typeof pack.settings.duckMusic === "boolean") p.setDuckMusic(pack.settings.duckMusic);
    if (typeof pack.settings.voiceEnhance === "boolean") p.setVoiceEnhance(pack.settings.voiceEnhance);
    if (typeof pack.settings.beatSnap === "boolean") p.setBeatSnap(pack.settings.beatSnap);
    useEditorStore.getState().beginEdit();
    setMsg(`Imported ${pack.looks.length} look(s) and applied the settings.`);
  }

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">Style pack</summary>
      <div className="mt-2 space-y-1 text-xs">
        <div className="flex gap-1">
          <button
            onClick={save}
            className="flex-1 rounded bg-neutral-800 px-2 py-1.5 text-[11px] font-semibold hover:bg-neutral-700"
          >
            Export pack
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="flex-1 rounded bg-neutral-800 px-2 py-1.5 text-[11px] font-semibold hover:bg-neutral-700"
          >
            Import pack
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void load(f);
            e.target.value = "";
          }}
        />
        <p className="text-[11px] leading-snug text-neutral-500">
          {msg ||
            "Looks plus aspect, loudness, denoise and ducking settings in one JSON file."}
        </p>
      </div>
    </details>
  );
}
