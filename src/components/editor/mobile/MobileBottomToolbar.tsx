"use client";

import { useEditorStore } from "../../../store/editorStore";
import { useProjectStore } from "../../../store/projectStore";
import { useUiStore } from "../../../store/uiStore";
import { MobileIcon } from "./MobileIcons";

function labels(lang: "en" | "te") {
  return {
    edit: lang === "te" ? "ఎడిట్" : "Edit",
    audio: lang === "te" ? "ఆడియో" : "Audio",
    text: lang === "te" ? "టెక్స్ట్" : "Text",
    effects: lang === "te" ? "ఎఫెక్ట్స్" : "Effects",
    overlay: lang === "te" ? "ఓవర్‌లే" : "Overlay",
    captions: lang === "te" ? "క్యాప్షన్స్" : "Captions",
    filters: lang === "te" ? "ఫిల్టర్స్" : "Filters",
    adjust: lang === "te" ? "అడ్జస్ట్" : "Adjust",
    stickers: lang === "te" ? "స్టికర్స్" : "Stickers",
    aspect: lang === "te" ? "asaratio" : "Aspect ratio",
    background: lang === "te" ? "pakka ground" : "Background",
    split: lang === "te" ? "కత్తిరించు" : "Split",
    volume: lang === "te" ? "శబ్దం" : "Volume",
    speed: lang === "te" ? "వేగం" : "Speed",
    animations: lang === "te" ? "అనిమేషన్స్" : "Animations",
    delete: lang === "te" ? "తొలగించు" : "Delete",
    duplicate: lang === "te" ? "నకిలీ" : "Duplicate",
    mute: lang === "te" ? "మూట్" : "Mute",
    unmute: lang === "te" ? "అన్‌మూట్" : "Unmute",
    replace: lang === "te" ? "మర్చు" : "Replace",
    crop: lang === "te" ? "క్రాప్" : "Crop",
    reverse: lang === "te" ? "రివర్స్" : "Reverse",
    opacity: lang === "te" ? "ఒపాసిటీ" : "Opacity",
    removebg: lang === "te" ? "bgi teesiveyu" : "Remove BG",
    autoreframe: lang === "te" ? "auto reframe" : "Auto reframe",
    beauty: lang === "te" ? "biyty" : "Beauty",
    editText: lang === "te" ? "Texth edit" : "Edit text",
    style: lang === "te" ? "stail" : "Style",
    animation: lang === "te" ? "animeshan" : "Animation",
    fade: lang === "te" ? "feyid" : "Fade",
    lock: lang === "te" ? "లాక్" : "Lock",
    unlock: lang === "te" ? "అన్‌లాక్" : "Unlock",
  } as Record<string, string>;
}

const ROOT_TOOL_IDS: string[] = [
  "edit",
  "audio",
  "text",
  "effects",
  "overlay",
  "captions",
  "filters",
  "adjust",
  "stickers",
  "aspect",
  "background",
];

const ROOT_ICONS: Record<string, string> = {
  edit: "edit",
  audio: "audio",
  text: "text",
  effects: "effects",
  overlay: "overlay",
  captions: "captions",
  filters: "filters",
  adjust: "adjust",
  stickers: "stickers",
  aspect: "aspect",
  background: "background",
};

const CLIP_TOOL_IDS: string[] = [
  "split",
  "mute",
  "volume",
  "speed",
  "animations",
  "effects",
  "delete",
  "duplicate",
  "replace",
  "crop",
  "reverse",
  "filters",
  "adjust",
  "opacity",
  "removebg",
  "autoreframe",
  "beauty",
];

const CLIP_ICONS: Record<string, string> = {
  split: "split",
  volume: "volume",
  speed: "speed",
  animations: "animations",
  effects: "effects",
  delete: "delete",
  duplicate: "duplicate",
  replace: "replace",
  crop: "crop",
  reverse: "reverse",
  filters: "filters",
  adjust: "adjust",
  opacity: "opacity",
  removebg: "removebg",
  autoreframe: "autoreframe",
  beauty: "beauty",
};

const TEXT_TOOL_IDS: string[] = ["editText", "style", "animation", "split", "duplicate", "delete"];

const TEXT_ICONS: Record<string, string> = {
  editText: "text",
  style: "adjust",
  animation: "animations",
  split: "split",
  duplicate: "duplicate",
  delete: "delete",
};

const AUDIO_TOOL_IDS: string[] = ["volume", "fade", "split", "delete"];

const AUDIO_ICONS: Record<string, string> = {
  volume: "volume",
  fade: "speed",
  split: "split",
  delete: "delete",
};

// Tools that have no backing action yet are hidden per spec (not shown disabled).
const HIDDEN_TOOLS = new Set(["fonts"]);

export default function MobileBottomToolbar({
  activeTool,
  setActiveTool,
  setPanelCollapsed,
  pickVideo,
  pickAudio,
}: {
  activeTool: string | null;
  setActiveTool: (id: string | null) => void;
  setPanelCollapsed: (v: boolean) => void;
  pickVideo: () => void;
  pickAudio: () => void;
}) {
  const lang = useUiStore((s) => s.lang);
  const lbl = labels(lang);
  const locks = useProjectStore((s) => s.locks);
  const toggleLock = useProjectStore((s) => s.toggleLock);
  const selectedSegmentId = useEditorStore((s) => s.selectedSegmentId);
  const selectedTextId = useEditorStore((s) => s.selectedTextId);
  const selectedAudioId = useEditorStore((s) => s.selectedAudioId);
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const setVolume = useEditorStore((s) => s.setVolume);
  const timeline = useEditorStore((s) => s.timeline);
  const seg = selectedSegmentId
    ? timeline.find((x) => x.id === selectedSegmentId)
    : undefined;
  const isMuted = seg ? (seg.volume ?? 1) === 0 : false;

  let toolIds: string[];
  let icons: Record<string, string>;
  if (selectedTextId) {
    toolIds = TEXT_TOOL_IDS;
    icons = TEXT_ICONS;
  } else if (selectedAudioId) {
    toolIds = AUDIO_TOOL_IDS;
    icons = AUDIO_ICONS;
  } else if (selectedSegmentId) {
    toolIds = CLIP_TOOL_IDS;
    icons = CLIP_ICONS;
  } else {
    toolIds = ROOT_TOOL_IDS;
    icons = ROOT_ICONS;
  }

  return (
    <nav className="safe-bottom shrink-0 border-t border-neutral-800 bg-neutral-950">
      <div className="flex shrink-0 items-center gap-1 px-2 py-1.5 overflow-x-auto">
        {(selectedSegmentId || selectedTextId || selectedAudioId) && (
          <button
            onClick={() => {
              useEditorStore.getState().selectSegment(null);
              useEditorStore.getState().selectText(null);
              useEditorStore.getState().selectAudio(null);
              setActiveTool(null);
              setPanelCollapsed(true);
            }}
            className="shrink-0 rounded bg-neutral-800 px-2.5 py-1.5 text-[11px] text-neutral-300 hover:bg-neutral-700 flex items-center gap-1"
            aria-label="Back"
          >
            <MobileIcon name="back" size={14} className="text-neutral-400" />
            <span className="text-neutral-400">Back</span>
          </button>
        )}
        <div className="flex shrink-0 gap-1.5 min-w-0">
          {toolIds.map((id) => {
            if (HIDDEN_TOOLS.has(id)) return null;
            // Instant actions run the store directly and never open the bottom
            // panel: Split, Delete, Duplicate, Mute. Everything else
            // (Volume, Speed, Effects, Filters, Adjust, …) opens the panel.
            const active = id === "mute" ? isMuted : activeTool === id;
            const iconName: string =
              id === "mute" ? (isMuted ? "unmute" : "mute") : icons[id];
            const label: string =
              id === "mute" ? (isMuted ? lbl.unmute : lbl.mute) : lbl[id] ?? id;
            return (
              <button
                key={id}
                onClick={() => {
                  if (id === "split") {
                    splitAtPlayhead();
                  } else if (id === "delete") {
                    deleteSelected();
                  } else if (id === "duplicate") {
                    duplicateSelected();
                  } else if (id === "mute") {
                    if (seg) setVolume(seg.id, isMuted ? 1 : 0);
                  } else {
                    setActiveTool(active ? null : id);
                  }
                }}
                className={`shrink-0 flex flex-col items-center gap-1 px-2 py-1.5 rounded min-w-[56px] ${
                  active
                    ? "bg-cyan-900/40 border border-cyan-500/30"
                    : "bg-neutral-800/50 border border-transparent"
                } text-[10px] leading-tight`}
                aria-pressed={active}
              >
                <MobileIcon
                  name={iconName as Parameters<typeof MobileIcon>[0]["name"]}
                  size={24}
                  className={`${active ? "text-cyan-400" : "text-neutral-400"} ${
                    active ? "animate-pulse" : ""
                  }`}
                />
                <span className={active ? "text-cyan-300" : "text-neutral-400"}>
                  {label}
                </span>
              </button>
            );
          })}
          {/* Import entry points on the root toolbar */}
          {!selectedSegmentId && !selectedTextId && !selectedAudioId && (
            <>
              <button
                onClick={pickVideo}
                className="shrink-0 flex flex-col items-center gap-1 px-2 py-1.5 rounded min-w-[56px] bg-neutral-800/50 border border-transparent text-[10px] leading-tight"
                aria-label="Import video"
              >
                <MobileIcon name="add" size={24} className="text-neutral-400" />
                <span className="text-neutral-400">Import</span>
              </button>
              <button
                onClick={pickAudio}
                className="shrink-0 flex flex-col items-center gap-1 px-2 py-1.5 rounded min-w-[56px] bg-neutral-800/50 border border-transparent text-[10px] leading-tight"
                aria-label="Add audio"
              >
                <MobileIcon name="audio" size={24} className="text-neutral-400" />
                <span className="text-neutral-400">Audio</span>
              </button>
            </>
          )}
          {/* Lock toggles in an overflow menu (not on the timeline) */}
          <div className="shrink-0 ml-2 flex items-center gap-1">
            <button
              onClick={() => toggleLock("video")}
              className="rounded bg-neutral-800 px-2 py-1.5 text-[10px] text-neutral-300 hover:bg-neutral-700"
              title={locks.video ? lbl.unlock : lbl.lock}
              aria-label={locks.video ? "Unlock video" : "Lock video"}
            >
              {locks.video ? "🔓" : "🔒"}
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
