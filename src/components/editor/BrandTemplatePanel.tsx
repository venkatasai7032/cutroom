"use client";

import { useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useBrandStore } from "../../store/brandStore";
import { TEMPLATES, type Template } from "../../lib/templates";

const FONTS = [
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Impact", value: "Impact, sans-serif" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Trebuchet MS", value: "'Trebuchet MS', sans-serif" },
  { label: "Courier New", value: "'Courier New', monospace" },
  { label: "Telugu / Nirmala", value: "'Noto Sans Telugu', 'Nirmala UI', sans-serif" },
  { label: "Hindi / Nirmala", value: "'Noto Sans Devanagari', 'Nirmala UI', sans-serif" },
  { label: "Tamil (Noto)", value: "'Noto Sans Tamil', sans-serif" },
  { label: "Kannada (Noto)", value: "'Noto Sans Kannada', sans-serif" },
  { label: "Malayalam (Noto)", value: "'Noto Sans Malayalam', sans-serif" },
  { label: "Bengali (Noto)", value: "'Noto Sans Bengali', sans-serif" },
] as const;

function readLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 512;
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(2, Math.round(img.width * s));
      c.height = Math.max(2, Math.round(img.height * s));
      const ctx = c.getContext("2d");
      if (ctx) ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image."));
    };
    img.src = url;
  });
}

export default function BrandTemplatePanel() {
  const kit = useBrandStore((s) => s.kit);
  const setKit = useBrandStore((s) => s.setKit);
  const resetKit = useBrandStore((s) => s.resetKit);
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const applyTemplate = useEditorStore((s) => s.applyTemplate);

  function applyTemplateToTimeline(t: Template) {
    const st = useEditorStore.getState();
    if (st.timeline.length === 0) {
      setMsg("Import a video first.");
      return;
    }
    // One undo step: aspect + colour look + transition + text overlays.
    applyTemplate(t.id);
    setMsg(`${t.name} applied. Undo brings the old look back.`);
  }

  function saveHouseStyle() {
    const st = useEditorStore.getState();
    const seg = st.timeline.find((x) => x.fx);
    if (!seg?.fx) {
      setMsg("Apply a look to a clip first, then save it as your house style.");
      return;
    }
    setKit({ look: seg.fx });
    setMsg("House look saved — “Apply house style” puts it on every clip.");
  }

  function applyHouseStyle() {
    const st = useEditorStore.getState();
    if (st.timeline.length === 0) {
      setMsg("Import a video first.");
      return;
    }
    st.beginEdit();
    if (kit.look) st.setAllFx(kit.look);
    if (st.texts.length > 0) {
      st.updateAllText({
        color: kit.primary,
        strokeColor: kit.secondary,
        font: kit.bodyFont,
      });
    }
    setMsg(
      kit.look
        ? "House style applied: look, brand colours and font."
        : "Brand colours and font applied (no house look saved yet)."
    );
  }

  function applyBrandToCaptions() {
    const st = useEditorStore.getState();
    if (st.texts.length === 0) {
      setMsg("No captions or text yet — add some with Auto captions or Text.");
      return;
    }
    st.updateAllText({
      color: kit.primary,
      strokeColor: kit.secondary,
      font: kit.bodyFont,
    });
    setMsg("Brand colours and font applied to all text.");
  }

  function addLogo() {
    if (!kit.logoUrl) {
      setMsg("Upload a logo first.");
      return;
    }
    const st = useEditorStore.getState();
    if (st.timeline.length === 0) {
      setMsg("Import a video first.");
      return;
    }
    const assetId = crypto.randomUUID();
    st.addOverlay({
      id: assetId,
      name: "Brand logo",
      url: kit.logoUrl,
      kind: "image",
      width: 512,
      height: 512,
      duration: 0,
    });
    const item = useEditorStore
      .getState()
      .overlays.find((o) => o.assetId === assetId);
    if (item) {
      useEditorStore.getState().updateOverlay(item.id, {
        x: 82,
        y: 12,
        scale: 0.16,
        fit: "contain",
      });
    }
    setMsg("Logo added as a layer (drag it where you want).");
  }

  return (
    <div className="rounded border border-neutral-800">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-neutral-800"
      >
        <span>Templates &amp; brand kit</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-neutral-800 p-3">
          <div className="space-y-1">
            {TEMPLATES.map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-2 rounded bg-neutral-900/60 px-2 py-1.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">
                    {t.name}
                  </p>
                  <p className="truncate text-[11px] text-neutral-500">
                    {t.aspect} • {t.caption.animIn} in
                  </p>
                </div>
                <button
                  onClick={() => applyTemplateToTimeline(t)}
                  disabled={!hasTimeline}
                  className="rounded bg-cyan-400 px-2 py-1 text-[11px] font-semibold text-black hover:bg-cyan-300 disabled:opacity-40"
                >
                  Apply
                </button>
              </div>
            ))}
          </div>

          <div className="border-t border-neutral-800 pt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">
              Brand kit
            </p>
            <div className="flex items-center gap-2">
              {kit.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={kit.logoUrl}
                  alt="logo"
                  className="h-10 w-10 rounded bg-neutral-800 object-contain p-1"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded bg-neutral-800 text-[10px] text-neutral-500">
                  logo
                </div>
              )}
              <button
                onClick={() => fileRef.current?.click()}
                className="rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
              >
                Upload logo
              </button>
              <button
                onClick={addLogo}
                className="rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
              >
                Add to video
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  setKit({ logoUrl: await readLogo(f) });
                  setMsg("Logo saved in this browser.");
                } catch (err) {
                  setMsg(err instanceof Error ? err.message : "Logo failed.");
                }
              }}
            />

            <div className="mt-2 grid grid-cols-3 gap-2">
              {(["primary", "secondary", "accent"] as const).map((key) => (
                <label key={key} className="text-[10px] capitalize text-neutral-500">
                  {key}
                  <input
                    type="color"
                    value={kit[key]}
                    onChange={(e) => setKit({ [key]: e.target.value })}
                    className="mt-1 h-7 w-full cursor-pointer rounded bg-transparent"
                  />
                </label>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="text-[10px] text-neutral-500">
                Heading font
                <select
                  value={kit.headingFont}
                  onChange={(e) => setKit({ headingFont: e.target.value })}
                  className="mt-1 w-full rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-[11px]"
                >
                  {FONTS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[10px] text-neutral-500">
                Caption font
                <select
                  value={kit.bodyFont}
                  onChange={(e) => setKit({ bodyFont: e.target.value })}
                  className="mt-1 w-full rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-[11px]"
                >
                  {FONTS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-2 flex gap-1">
              <button
                onClick={applyBrandToCaptions}
                className="flex-1 rounded bg-neutral-800 px-2 py-1.5 text-[11px] hover:bg-neutral-700"
              >
                Apply brand to text
              </button>
              <button
                onClick={() => {
                  resetKit();
                  setMsg("Brand kit reset.");
                }}
                className="rounded bg-neutral-800 px-2 py-1.5 text-[11px] hover:bg-neutral-700"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1">
            <button
              onClick={saveHouseStyle}
              className="rounded bg-neutral-800 px-2 py-1.5 text-[11px] hover:bg-neutral-700"
              title="Save the look on the selected clip as your brand look"
            >
              Save house look
            </button>
            <button
              onClick={applyHouseStyle}
              className="rounded bg-neutral-800 px-2 py-1.5 text-[11px] hover:bg-neutral-700"
              title="Apply the saved look, colours and font to this project"
            >
              Apply house style
            </button>
          </div>

          {msg && (
            <p className="text-[11px] leading-snug text-neutral-500">{msg}</p>
          )}
        </div>
      )}
    </div>
  );
}
