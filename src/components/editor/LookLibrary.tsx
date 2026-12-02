"use client";

import StylePackPanel from "./StylePackPanel";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useEditorStore } from "../../store/editorStore";
import {
  hydratePresets,
  listFxPresets,
  presetSnapshot,
  registerFxPreset,
  subscribePresets,
  unregisterFxPreset,
} from "../../lib/plugins";

export default function LookLibrary() {
  const segId = useEditorStore((s) => s.selectedSegmentId);
  const seg = useEditorStore((s) =>
    s.timeline.find((x) => x.id === s.selectedSegmentId)
  );
  const setFx = useEditorStore((s) => s.setFx);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const [name, setName] = useState("");
  const snap = useSyncExternalStore(
    subscribePresets,
    presetSnapshot,
    () => "[]"
  );
  const presets = useMemo(
    () => JSON.parse(snap) as ReturnType<typeof listFxPresets>,
    [snap]
  );

  useEffect(() => {
    hydratePresets();
  }, []);

  function save() {
    if (!seg?.fx) return;
    registerFxPreset({ name: name || "My look", fx: seg.fx, plugin: false });
    setName("");
  }

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer text-xs font-semibold">Look library</summary>
      <div className="mt-2 flex gap-1">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name this look"
          className="min-w-0 flex-1 rounded bg-neutral-800 px-1.5 py-1 text-[11px] outline-none"
        />
        <button
          onClick={save}
          disabled={!seg?.fx}
          className="rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700 disabled:opacity-40"
        >
          Save
        </button>
      </div>
      <ul className="mt-2 space-y-1">
        {presets.length === 0 && (
          <li className="text-[11px] text-neutral-500">
            Saved looks and plugin looks appear here.
          </li>
        )}
        {presets.map((p) => (
          <li
            key={p.id}
            className="flex items-center justify-between gap-1 rounded border border-neutral-800 px-1.5 py-1 text-[11px]"
          >
            <span className="min-w-0 truncate">
              {p.name}
              {p.plugin ? (
                <span className="ml-1 rounded bg-fuchsia-400/15 px-1 text-[9px] text-fuchsia-300">
                  plugin
                </span>
              ) : null}
            </span>
            <span className="flex shrink-0 gap-1">
              <button
                onClick={() => {
                  if (!segId) return;
                  beginEdit();
                  setFx(segId, p.fx);
                }}
                disabled={!segId}
                className="rounded bg-neutral-800 px-1.5 py-0.5 hover:bg-neutral-700 disabled:opacity-40"
              >
                Apply
              </button>
              <button
                onClick={() => unregisterFxPreset(p.id)}
                className="text-neutral-500 hover:text-red-400"
                title="Remove look"
              >
                ✕
              </button>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[10px] leading-snug text-neutral-600">
        Plugin hook: <code>window.Cutroom.registerLook({"{ name, fx }"})</code> adds
        a look from any script or the browser console.
      </p>
      <div className="mt-2">
        <StylePackPanel />
      </div>
    </details>
  );
}
