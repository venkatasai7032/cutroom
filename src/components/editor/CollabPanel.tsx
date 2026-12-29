"use client";

import { useEffect, useState } from "react";
import { collabActive, startCollab, stopCollab } from "../../engine/collab";

export default function CollabPanel() {
  const [on, setOn] = useState(false);
  const [peers, setPeers] = useState(0);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    return () => {
      if (collabActive()) stopCollab();
    };
  }, []);

  function toggle(next: boolean) {
    if (next) {
      startCollab({
        onPeers: setPeers,
        onSync: setMsg,
      });
      setOn(true);
      setMsg("Session started — open the editor in another tab to co-edit.");
    } else {
      stopCollab();
      setOn(false);
      setPeers(0);
      setMsg("Session ended.");
    }
  }

  return (
    <div className="rounded-xl border border-white/10 p-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Live session</p>
        <span
          className={`text-[10px] uppercase ${
            peers > 0 ? "text-emerald-400" : "text-neutral-500"
          }`}
        >
          {on ? (peers > 0 ? `${peers} connected` : "waiting") : "off"}
        </span>
      </div>
      <button
        onClick={() => toggle(!on)}
        className={`mt-2 w-full rounded px-2 py-1.5 text-xs font-semibold ${
          on
            ? "bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
            : "bg-white/[0.06] hover:bg-white/[0.1]"
        }`}
      >
        {on ? "Leave session" : "Start live session"}
      </button>
      {msg && <p className="mt-1 text-[11px] leading-snug text-neutral-500">{msg}</p>}
      <p className="mt-1 text-[10px] leading-snug text-neutral-600">
        Tabs on this device share the edit list through your browser and the local
        media cache. Nothing is uploaded.
      </p>
    </div>
  );
}
