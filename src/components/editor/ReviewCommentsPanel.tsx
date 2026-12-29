"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { fmtTime } from "../../lib/timeline";

/**
 * Review comments: time-stamped notes pinned to moments of the edit
 * (Frame.io-style, fully on-device). Add at the playhead, tap a note
 * to jump to that moment, resolve when fixed, and export the whole
 * list as a shareable .md review sheet.
 */
const AUTHOR_KEY = "cutroom-reviewer-name";

export default function ReviewCommentsPanel() {
  const [open, setOpen] = useState(false);
  const [author, setAuthor] = useState<string>(() => {
    try {
      if (typeof window === "undefined") return "Reviewer";
      return localStorage.getItem(AUTHOR_KEY) || "Reviewer";
    } catch {
      return "Reviewer";
    }
  });
  const [text, setText] = useState("");
  const comments = useProjectStore((s) => s.comments);

  function saveAuthor(name: string) {
    setAuthor(name);
    try {
      localStorage.setItem(AUTHOR_KEY, name);
    } catch {
      // ignore
    }
  }

  function add() {
    const body = text.trim();
    if (!body) return;
    const st = useEditorStore.getState();
    useProjectStore.getState().addComment(st.playhead, author, body);
    setText("");
  }

  function exportNotes() {
    const lines = comments.map((c) => {
      const done = c.resolved ? " ✅ resolved" : "";
      return `- **${fmtTime(c.t)}** · ${c.author}: ${c.text}${done}`;
    });
    const md = `# Review notes\n\n${lines.join("\n")}\n`;
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "review-notes.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  const openCount = comments.filter((c) => !c.resolved).length;

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-white/[0.05]"
      >
        <span>
          💬 Review comments{" "}
          {comments.length ? `(${openCount} open)` : ""}
        </span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-white/[0.07] p-3">
          <p className="text-[11px] leading-snug text-neutral-500">
            Leave feedback pinned to a moment — your client (or future
            you) taps a note to jump right there. Export sends the list
            anywhere.
          </p>
          <input
            value={author}
            onChange={(e) => saveAuthor(e.target.value.slice(0, 30))}
            placeholder="Your name"
            className="min-h-[40px] w-full rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-xs"
            aria-label="Reviewer name"
          />
          <div className="flex gap-1.5">
            <input
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 240))}
              onKeyDown={(e) => {
                if (e.key === "Enter") add();
              }}
              placeholder="Note at the playhead…"
              className="min-h-[40px] min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-xs"
              aria-label="Comment text"
            />
            <button
              onClick={add}
              disabled={!text.trim()}
              className="min-h-[40px] shrink-0 rounded bg-cyan-400 px-3 py-1.5 text-xs font-bold text-neutral-950 hover:bg-cyan-300 disabled:bg-neutral-800 disabled:text-neutral-500"
            >
              Pin here
            </button>
          </div>
          {comments.length ? (
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-start gap-1.5 rounded-lg border p-2 ${
                    c.resolved
                      ? "border-white/[0.06] bg-white/[0.02] opacity-60"
                      : "border-cyan-400/25 bg-cyan-400/[0.06]"
                  }`}
                >
                  <button
                    onClick={() => useEditorStore.getState().setPlayhead(c.t)}
                    className="shrink-0 rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-cyan-300 hover:bg-white/[0.15]"
                    title="Jump to this moment"
                  >
                    {fmtTime(c.t)}
                  </button>
                  <p className="min-w-0 flex-1 text-xs leading-snug text-neutral-200">
                    <b>{c.author}:</b> {c.text}
                  </p>
                  <button
                    onClick={() =>
                      useProjectStore.getState().updateComment(c.id, {
                        resolved: !c.resolved,
                      })
                    }
                    className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[11px] hover:bg-emerald-400/30"
                    title={c.resolved ? "Reopen" : "Mark resolved"}
                    aria-label="Toggle resolved"
                  >
                    {c.resolved ? "↩" : "✓"}
                  </button>
                  <button
                    onClick={() =>
                      useProjectStore.getState().deleteComment(c.id)
                    }
                    className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[11px] hover:bg-rose-400/30"
                    title="Delete comment"
                    aria-label="Delete comment"
                  >
                    🗑
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-neutral-500">
              No comments yet — park the playhead where something needs
              fixing and pin a note.
            </p>
          )}
          {comments.length > 0 && (
            <button
              onClick={exportNotes}
              className="min-h-[40px] rounded bg-white/[0.07] px-2.5 py-1.5 text-xs font-semibold hover:bg-white/[0.12]"
            >
              Export review notes (.md)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
