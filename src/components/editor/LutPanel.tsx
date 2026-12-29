"use client";

import { useEffect, useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useLutStore } from "../../store/lutStore";

export default function LutPanel() {
  const luts = useLutStore((s) => s.luts);
  const ready = useLutStore((s) => s.ready);
  const load = useLutStore((s) => s.load);
  const addLut = useLutStore((s) => s.add);
  const removeLut = useLutStore((s) => s.remove);
  const seg = useEditorStore((s) =>
    s.timeline.find((x) => x.id === s.selectedSegmentId)
  );
  const updateSegment = useEditorStore((s) => s.updateSegment);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-white/[0.05]"
      >
        <span>LUTs (cinema looks)</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-neutral-800 p-3">
          <div className="flex gap-2">
            <button
              onClick={() => ref.current?.click()}
              disabled={busy}
              className="rounded bg-neutral-800 px-2 py-1.5 text-xs font-semibold hover:bg-neutral-700 disabled:opacity-40"
            >
              {busy ? "Reading…" : "Import .cube"}
            </button>
            {seg?.lutId && (
              <button
                onClick={() => {
                  updateSegment(seg.id, { lutId: undefined });
                  setMsg("LUT removed from this clip.");
                }}
                className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
              >
                Remove from clip
              </button>
            )}
          </div>
          {seg?.lutId && (
            <label className="block text-xs text-neutral-400">
              <span className="mb-1 flex justify-between">
                <span>Strength</span>
                <span>{Math.round(seg.lutStrength ?? 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={seg.lutStrength ?? 100}
                onPointerDown={() => beginEdit()}
                onChange={(e) =>
                  updateSegment(seg.id, { lutStrength: Number(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </label>
          )}
          <input
            ref={ref}
            type="file"
            accept=".cube,text/plain"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setBusy(true);
              setMsg("");
              try {
                const entry = await addLut(f);
                setMsg(`${entry.name} imported (${entry.size}³).`);
              } catch (err) {
                setMsg(err instanceof Error ? err.message : "Could not read that LUT.");
              } finally {
                setBusy(false);
              }
            }}
          />

          {!ready && <p className="text-[11px] text-neutral-500">Loading library…</p>}
          {ready && luts.length === 0 && (
            <p className="text-[11px] leading-snug text-neutral-500">
              No LUTs yet. Export one from DaVinci Resolve / Photoshop as a
              `.cube` file and import it here — it stays in this browser.
            </p>
          )}

          <div className="space-y-1">
            {luts.map((l) => {
              const active = seg?.lutId === l.id;
              return (
                <div
                  key={l.id}
                  className="flex items-center gap-2 rounded bg-neutral-900/60 px-2 py-1.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-xs font-semibold">
                      <span className="truncate">{l.name}</span>
                      {l.builtin && (
                        <span className="shrink-0 rounded bg-cyan-400/15 px-1 py-px text-[9px] font-bold text-cyan-300">
                          PACK
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] text-neutral-500">
                      {l.kind.toUpperCase()} · {l.size}
                      {l.kind === "3d" ? "³" : ""}
                      {l.blurb ? ` · ${l.blurb}` : ""}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (!seg) {
                        setMsg("Select a clip on the timeline first.");
                        return;
                      }
                      updateSegment(seg.id, { lutId: l.id });
                      setMsg(`${l.name} applied to the clip.`);
                    }}
                    disabled={!seg || active}
                    className={`rounded px-2 py-1 text-[11px] font-semibold ${
                      active
                        ? "bg-cyan-400 text-black"
                        : "bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40"
                    }`}
                  >
                    {active ? "In use" : "Apply"}
                  </button>
                  <button
                    onClick={() => {
                      if (seg?.lutId === l.id) {
                        updateSegment(seg.id, { lutId: undefined });
                      }
                      void removeLut(l.id);
                      setMsg(`${l.name} deleted.`);
                    }}
                    title="Delete from library"
                    className="text-neutral-500 hover:text-red-400"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>

          {msg && <p className="text-[11px] leading-snug text-neutral-500">{msg}</p>}
          <p className="text-[10px] leading-snug text-neutral-600">
            LUTs are applied on the GPU in the preview and again for every
            exported frame. Only the LUT id is stored in the project, so keep
            the file if you move the project to another browser.
          </p>
        </div>
      )}
    </div>
  );
}
