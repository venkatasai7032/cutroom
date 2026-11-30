"use client";

import { useEffect } from "react";
import { useUiStore } from "../../store/uiStore";
import { UI_LANGS } from "../../lib/i18n";

/** English / తెలుగు switch — the choice sticks across sessions. */
export default function LangToggle() {
  const lang = useUiStore((s) => s.lang);
  const setLang = useUiStore((s) => s.setLang);
  const hydrate = useUiStore((s) => s.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <div className="flex shrink-0 overflow-hidden rounded border border-neutral-700 text-[11px]">
      {UI_LANGS.map((l) => (
        <button
          key={l.id}
          onClick={() => setLang(l.id)}
          className={`px-1.5 py-1 ${
            lang === l.id
              ? "bg-cyan-400 font-semibold text-black"
              : "bg-neutral-900 text-neutral-400 hover:text-neutral-200"
          }`}
          title={`Language: ${l.label}`}
        >
          {l.id === "te" ? "తె" : "EN"}
        </button>
      ))}
    </div>
  );
}
