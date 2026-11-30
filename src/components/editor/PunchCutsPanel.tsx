"use client";

import { useState } from "react";
import { punchPlan } from "../../lib/punchPlan";
import { useEditorStore } from "../../store/editorStore";
import { useUiStore } from "../../store/uiStore";

const AMOUNTS = [
  { pct: 6, label: "6%" },
  { pct: 10, label: "10%" },
  { pct: 16, label: "16%" },
];

/** A short zoom on every cut: normal / tight / normal, in one undo step. */
export default function PunchCutsPanel() {
  const te = useUiStore((s) => s.lang) === "te";
  const timeline = useEditorStore((s) => s.timeline);
  const [amount, setAmount] = useState(10);
  const [style, setStyle] = useState<"alternate" | "in">("alternate");
  const [msg, setMsg] = useState("");

  const apply = () => {
    const st = useEditorStore.getState();
    const plan = punchPlan(st.timeline, { amount: amount / 100, style });
    if (plan.pieces.length === 0) {
      setMsg(
        plan.skipped > 0
          ? te
            ? "ఈ కట్‌లకు ఇప్పటికే కెమెరా మూవ్‌మెంట్ ఉంది."
            : "These cuts already have a camera move."
          : te
            ? "మొదట కనీసం రెండు కట్‌లు కావాలి."
            : "Add at least two cuts first."
      );
      return;
    }
    st.applyXfPlan(plan.pieces);
    setMsg(
      te
        ? `${plan.pieces.length} కట్‌లకు పంచ్ పెట్టాం${plan.skipped ? ` · ${plan.skipped} వదిలేశాం` : ""}.`
        : `Punched ${plan.pieces.length} cut${plan.pieces.length === 1 ? "" : "s"}${
            plan.skipped ? ` · ${plan.skipped} left alone` : ""
          }.`
    );
  };

  return (
    <details className="rounded border border-neutral-800 px-2 py-1.5">
      <summary className="cursor-pointer text-xs font-semibold">
        {te ? "కట్‌లకు పంచ్" : "Punch every cut"}
      </summary>
      <div className="mt-1.5 space-y-1">
        <div className="flex gap-1">
          {AMOUNTS.map((a) => (
            <button
              key={a.pct}
              onClick={() => setAmount(a.pct)}
              className={`flex-1 rounded px-1.5 py-1 text-[11px] ${
                amount === a.pct
                  ? "bg-cyan-400 font-semibold text-black"
                  : "bg-neutral-800 hover:bg-neutral-700"
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {(
            [
              { id: "alternate", en: "alternate", te: "మార్చి మార్చి" },
              { id: "in", en: "every shot", te: "ప్రతి షాట్" },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              onClick={() => setStyle(s.id)}
              className={`flex-1 rounded px-1.5 py-1 text-[10px] ${
                style === s.id
                  ? "bg-neutral-100 font-semibold text-black"
                  : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
              }`}
            >
              {te ? s.te : s.en}
            </button>
          ))}
        </div>
        <button
          onClick={apply}
          disabled={timeline.length < 2}
          className="w-full rounded bg-neutral-800 px-2 py-1 text-[11px] font-semibold hover:bg-neutral-700 disabled:opacity-50"
        >
          {te ? "⚡ అన్ని కట్‌లకు పంచ్" : "⚡ Punch every cut"}
        </button>
        <p className="text-[10px] leading-snug text-neutral-500">
          {te
            ? "ప్రతి కట్‌కు చిన్న జూమ్ — 0.18s లో సెటిల్ అవుతుంది. ఇప్పటికే ఉన్న కెమెరా మూవ్‌లు మారవు."
            : "A quick zoom into each new shot, settled in 0.18 s. Existing camera moves are left alone."}
        </p>
        {msg && <p className="text-[11px] text-cyan-300">{msg}</p>}
      </div>
    </details>
  );
}
