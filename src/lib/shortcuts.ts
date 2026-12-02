/** Editable keyboard shortcuts. Combos look like "mod+d", "shift+Delete". */

export type ActionId =
  | "play"
  | "split"
  | "text"
  | "delete"
  | "undo"
  | "redo"
  | "copy"
  | "paste"
  | "duplicate"
  | "markIn"
  | "markOut"
  | "clearRange";

export type Bindings = Record<ActionId, string>;

export const DEFAULT_BINDINGS: Bindings = {
  play: "space",
  split: "s",
  text: "t",
  delete: "delete",
  undo: "mod+z",
  redo: "mod+shift+z",
  copy: "mod+c",
  paste: "mod+v",
  duplicate: "mod+d",
  markIn: "i",
  markOut: "o",
  clearRange: "shift+x",
};

export const ACTION_LABELS: Record<ActionId, string> = {
  play: "Play / pause",
  split: "Split at playhead",
  text: "Add text",
  delete: "Delete selection",
  undo: "Undo",
  redo: "Redo",
  copy: "Copy",
  paste: "Paste",
  duplicate: "Duplicate",
  markIn: "Mark in",
  markOut: "Mark out",
  clearRange: "Clear in/out",
};

export type KeyLike = {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
};

function keyName(e: KeyLike): string {
  if (e.code === "Space" || e.key === " " || e.key === "Spacebar") return "space";
  return (e.key || "").toLowerCase();
}

type Parsed = {
  key: string;
  mod: boolean;
  shift: boolean;
  alt: boolean;
};

export function parseCombo(combo: string): Parsed {
  const parts = combo.toLowerCase().split("+").map((p) => p.trim());
  return {
    key: parts.filter((p) => !["mod", "shift", "alt"].includes(p)).join("+"),
    mod: parts.includes("mod"),
    shift: parts.includes("shift"),
    alt: parts.includes("alt"),
  };
}

/** True when the key event triggers the combo. `mod` matches Ctrl or Cmd. */
export function matchCombo(e: KeyLike, combo: string): boolean {
  const want = parseCombo(combo);
  const mod = !!(e.ctrlKey || e.metaKey);
  return (
    keyName(e) === want.key &&
    mod === want.mod &&
    !!e.shiftKey === want.shift &&
    !!e.altKey === want.alt
  );
}

export function findAction(e: KeyLike, bindings: Bindings): ActionId | null {
  for (const [action, combo] of Object.entries(bindings) as [ActionId, string][]) {
    if (combo && matchCombo(e, combo)) return action;
  }
  return null;
}

/** Human-readable combo for the shortcut editor ("⌘D" / "Ctrl+D"). */
export function formatCombo(combo: string, mac = false): string {
  const p = parseCombo(combo);
  const parts: string[] = [];
  if (p.mod) parts.push(mac ? "⌘" : "Ctrl");
  if (p.shift) parts.push(mac ? "⇧" : "Shift");
  if (p.alt) parts.push(mac ? "⌥" : "Alt");
  parts.push(p.key === "space" ? "Space" : p.key.toUpperCase());
  return parts.join(mac ? "" : "+");
}

/** Builds a combo string from a keydown event, for recording a new binding. */
export function comboFromEvent(e: KeyLike): string | null {
  const key = keyName(e);
  if (!key || ["control", "meta", "shift", "alt"].includes(key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push("mod");
  if (e.shiftKey) parts.push("shift");
  if (e.altKey) parts.push("alt");
  parts.push(key);
  return parts.join("+");
}
