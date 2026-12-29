"use client";

import { useRef, type ChangeEvent } from "react";
import { useEditorStore } from "../../store/editorStore";
import { fmtTime } from "../../lib/timeline";
import CaptionsButton from "./CaptionsButton";
import NewProjectButton from "./NewProjectButton";
import AddImageButton from "./AddImageButton";
import OnboardingCard from "./OnboardingCard";
import RecipePanel from "./RecipePanel";
import StorageMeter from "./StorageMeter";
import MagicEditButton from "./MagicEditButton";
import MakeShortPanel from "./MakeShortPanel";
import LongShortsPanel from "./LongShortsPanel";
import BatchExportPanel from "./BatchExportPanel";
import RecordMediaButton from "./RecordMediaButton";
import HistoryPanel from "./HistoryPanel";
import { styleLatestSegment } from "../../engine/recipes";
import StoryboardPanel from "./StoryboardPanel";
import SequencePanel from "./SequencePanel";
import SnapCutsPanel from "./SnapCutsPanel";
import FitLengthPanel from "./FitLengthPanel";
import PunchCutsPanel from "./PunchCutsPanel";
import TranscriptPanel from "./TranscriptPanel";
import RetentionPanel from "./RetentionPanel";
import SfxPanel from "./SfxPanel";
import FaceBlurPanel from "./FaceBlurPanel";
import CaptionPresetsPanel from "./CaptionPresetsPanel";
import StudioVoicePanel from "./StudioVoicePanel";
import ThumbnailPanel from "./ThumbnailPanel";
import ReviewCommentsPanel from "./ReviewCommentsPanel";
import AutoBrollPanel from "./AutoBrollPanel";
import HealthPanel from "./HealthPanel";
import BackgroundPanel from "./BackgroundPanel";
import MulticamPanel from "./MulticamPanel";
import AddVideoOverlayButton from "./AddVideoOverlayButton";
import AutoTools from "./AutoTools";
import BeatTools from "./BeatTools";
import AddVideoLayerButton from "./AddVideoLayerButton";
import StickerPanel from "./StickerPanel";
import SubtitleTools from "./SubtitleTools";
import FreezeFrameButton from "./FreezeFrameButton";
import TextEditButton from "./TextEditButton";
import BrandTemplatePanel from "./BrandTemplatePanel";
import LibraryPanel from "./LibraryPanel";
import AudioMixTools from "./AudioMixTools";
import LutPanel from "./LutPanel";
import VfxPanel from "./VfxPanel";
import ScenePanel from "./ScenePanel";
import VoiceTools from "./VoiceTools";
import AdjustmentPanel from "./AdjustmentPanel";
import PreviewQuality from "./PreviewQuality";
import ShortcutEditor from "./ShortcutEditor";
import CollabPanel from "./CollabPanel";
import VersionPanel from "./VersionPanel";
import LookLibrary from "./LookLibrary";
import HighlightButton from "./HighlightButton";
import ProjectBackup from "./ProjectBackup";
import MediaSearch from "./MediaSearch";

type Meta = { duration: number; width: number; height: number };

function readMeta(url: string): Promise<Meta> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () =>
      resolve({
        duration: v.duration || 0,
        width: v.videoWidth,
        height: v.videoHeight,
      });
    v.onerror = () => resolve({ duration: 0, width: 0, height: 0 });
    v.src = url;
  });
}

function readAudioDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const a = document.createElement("audio");
    a.preload = "metadata";
    a.onloadedmetadata = () =>
      resolve(Number.isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => resolve(0);
    a.src = url;
  });
}

export default function MediaPanel() {
  const videoInput = useRef<HTMLInputElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);
  const clips = useEditorStore((s) => s.clips);
  const addClip = useEditorStore((s) => s.addClip);
  const addAudio = useEditorStore((s) => s.addAudio);
  const removeClip = useEditorStore((s) => s.removeClip);
  const addToTimeline = useEditorStore((s) => s.addToTimeline);

  async function onVideos(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const meta = await readMeta(url);
      addClip({ id: crypto.randomUUID(), name: file.name, url, ...meta });
      styleLatestSegment();
    }
    e.target.value = "";
  }

  async function onMusic(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const duration = await readAudioDuration(url);
      if (!duration) {
        alert("Could not read this audio file. Try mp3, wav or m4a.");
        continue;
      }
      addAudio({ id: crypto.randomUUID(), name: file.name, url, duration });
    }
    e.target.value = "";
  }

  return (
    <div data-tour="media" className="flex h-full flex-col gap-3 overflow-y-auto min-h-0">
      <input
        ref={videoInput}
        type="file"
        accept="video/*"
        multiple
        onChange={onVideos}
        className="hidden"
      />
      <input
        ref={audioInput}
        type="file"
        accept="audio/*"
        onChange={onMusic}
        className="hidden"
      />
      <button
        onClick={() => videoInput.current?.click()}
        className="rounded bg-cyan-400 px-3 py-2 text-sm font-semibold text-black hover:bg-cyan-300"
      >
        + Import video
      </button>
      <button
        onClick={() => audioInput.current?.click()}
        className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700"
      >
        + Add music
      </button>
      <LibraryPanel />
      <StorageMeter />
      <MagicEditButton />
      <MakeShortPanel />
      <LongShortsPanel />
      <OnboardingCard />
      <RecordMediaButton />
      <AddImageButton />
      <AddVideoOverlayButton />
      <AddVideoLayerButton />
      <RecipePanel />
      <BrandTemplatePanel />
      <AudioMixTools />
      <LutPanel />
      <ScenePanel />
      <VoiceTools />
      <HighlightButton />
      <LookLibrary />
      <AdjustmentPanel />
      <PreviewQuality />
      <ShortcutEditor />
      <VfxPanel />
      <StickerPanel />
      <FreezeFrameButton />
      <SubtitleTools />
      <CaptionsButton />
      <TextEditButton />
      <AutoTools />
      <AutoBrollPanel />
      <BeatTools />
      <CollabPanel />
      <MulticamPanel />
      <BackgroundPanel />
      <SequencePanel />
      <SnapCutsPanel />
      <FitLengthPanel />
      <PunchCutsPanel />
      <TranscriptPanel />
      <RetentionPanel />
      <SfxPanel />
      <FaceBlurPanel />
      <CaptionPresetsPanel />
      <StudioVoicePanel />
      <ThumbnailPanel />
      <ReviewCommentsPanel />
      <HealthPanel />
      <StoryboardPanel />
      <HistoryPanel />
      <VersionPanel />
      <BatchExportPanel />
      <ProjectBackup />
      <NewProjectButton />
      <MediaSearch />
      <ul className="flex-1 space-y-2 overflow-y-auto">
        {clips.map((c) => (
          <li
            key={c.id}
            className="flex items-center justify-between rounded-xl border border-white/10 px-2 py-2 text-sm"
          >
            <span className={`truncate ${c.offline ? "text-amber-300" : ""}`}>
              {c.offline ? "🔗 " : ""}
              {c.name}
            </span>
            <span className="ml-2 flex items-center gap-2 text-neutral-400">
              {fmtTime(c.duration)}
              <button
                title="Add to timeline"
                onClick={() => addToTimeline(c.id)}
                className="rounded bg-neutral-800 px-2 hover:text-cyan-400"
              >
                +
              </button>
              <button
                title="Remove"
                onClick={() => removeClip(c.id)}
                className="hover:text-red-400"
              >
                x
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}