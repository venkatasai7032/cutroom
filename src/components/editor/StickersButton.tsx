"use client";

import { useEffect, useRef, useState } from "react";
import { STICKERS, stickerUrl } from "../../lib/stickers";
import { useEditorStore } from "../../store/editorStore";

/** One-click CapCut-style sticker pack — overlays land at the playhead. */
export default function StickersButton() {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const addOverlay = useEditorStore((s) => s.addOverlay);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  function pick(id: string) {
    const s = STICKERS.find((x) => x.id === id);
    if (!s) return;
    addOverlay({
      id: crypto.randomUUID(),
      name: `sticker-${s.id}.svg`,
      url: stickerUrl(s),
      kind: "image",
      width: 256,
      height: 256,
      duration: 0,
    });
    setOpen(false);
  }

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={!hasTimeline}
        className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-40"
        title={hasTimeline ? "CapCut-style sticker pack (offline, no downloads)" : "Import a video first"}
      >
        Stickers
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          className="absolute z-40 mt-1 grid w-64 grid-cols-6 gap-1 rounded-lg border border-neutral-700 bg-neutral-900 p-2 shadow-xl"
        >
          {STICKERS.map((s) => (
            <button
              key={s.id}
              role="menuitem"
              title={s.label}
              aria-label={`Add ${s.label} sticker`}
              onClick={() => pick(s.id)}
              className="rounded p-1 hover:bg-neutral-800"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- data-URI SVG sticker */}
              <img
                src={stickerUrl(s)}
                alt={s.label}
                width={36}
                height={36}
                className="pointer-events-none h-9 w-9 object-contain"
                draggable={false}
              />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
