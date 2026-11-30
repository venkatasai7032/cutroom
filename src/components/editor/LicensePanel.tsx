"use client";

import { useState } from "react";
import { useLicenseStore } from "../../store/licenseStore";
import { useUiStore } from "../../store/uiStore";

/** Paste an offline licence key; no account, no network call. */
export default function LicensePanel() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const status = useLicenseStore((s) => s.status);
  const label = useLicenseStore((s) => s.label);
  const activate = useLicenseStore((s) => s.activate);
  const deactivate = useLicenseStore((s) => s.deactivate);
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setBusy(true);
    const res = await activate(draft);
    setMsg(res.message);
    if (res.ok) setDraft("");
    setBusy(false);
  }

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">
        {te ? "🔑 లైసెన్స్" : "🔑 Licence"}
        {status === "active" && (
          <span className="ml-2 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-black">
            PRO
          </span>
        )}
      </summary>
      {status === "active" ? (
        <div className="mt-2 space-y-1.5 text-xs">
          <p className="text-amber-200">{label}</p>
          <p className="text-[11px] text-neutral-500">
            {te
              ? "ఈ పరికరంలో మాత్రమే నిల్వ ఉంటుంది — ఇతర పరికరాల్లో అదే కీ పేస్ట్ చేయండి."
              : "Stored on this device only — paste the same key on your other devices."}
          </p>
          <button
            onClick={deactivate}
            className="w-full rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
          >
            {te ? "లైసెన్స్ తీసివేయండి" : "Remove licence"}
          </button>
        </div>
      ) : (
        <div className="mt-2 space-y-1.5">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            spellCheck={false}
            placeholder="CR1.…"
            className="w-full resize-none rounded border border-neutral-700 bg-neutral-950 px-2 py-1.5 font-mono text-[11px]"
          />
          <button
            onClick={() => void submit()}
            disabled={busy || !draft.trim()}
            className="w-full rounded bg-amber-400 px-2 py-1.5 text-xs font-semibold text-black hover:bg-amber-300 disabled:opacity-50"
          >
            {busy
              ? te
                ? "చెక్ చేస్తోంది…"
                : "Checking…"
              : te
                ? "లైసెన్స్ యాక్టివేట్ చేయండి"
                : "Activate licence"}
          </button>
          <p className="text-[11px] leading-snug text-neutral-500">
            {msg ||
              (te
                ? "కీ మీ పరికరంలోనే వెరిఫై అవుతుంది. ఇంటర్నెట్ అవసరం లేదు."
                : "The key is verified on your device — no account and no network needed.")}
          </p>
        </div>
      )}
    </details>
  );
}
