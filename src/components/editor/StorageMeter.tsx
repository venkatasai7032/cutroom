"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { storageUsage } from "../../engine/persist";
import { formatBytes } from "../../lib/projects";
import { useUiStore } from "../../store/uiStore";

/** Warns before the browser refuses to save, and points at the project list. */
export default function StorageMeter() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null);

  useEffect(() => {
    let alive = true;
    storageUsage().then((u) => alive && u.quota > 0 && setUsage(u));
    return () => {
      alive = false;
    };
  }, []);

  if (!usage) return null;
  const pct = Math.min(100, (usage.used / usage.quota) * 100);
  if (pct < 75) return null;

  return (
    <div className="rounded border border-amber-400/30 bg-amber-400/5 p-2">
      <p className="text-[11px] font-semibold text-amber-200">
        {te ? "స్టోరేజ్ నిండుతోంది" : "Storage is filling up"} · {formatBytes(usage.used)} /{" "}
        {formatBytes(usage.quota)}
      </p>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-neutral-800">
        <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
      </div>
      <Link
        href="/projects"
        className="mt-1 inline-block text-[11px] text-amber-200 underline hover:text-amber-100"
      >
        {te ? "ప్రాజెక్ట్‌లను నిర్వహించండి" : "Manage projects"}
      </Link>
    </div>
  );
}
