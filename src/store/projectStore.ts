import { create } from "zustand";
import type { AspectId } from "../lib/aspect";
import type { BeautyFx } from "../lib/beauty";
import { DEFAULT_BEAUTY } from "../lib/beauty";
import type { MasterAudio } from "../lib/masterAudio";

export type ReviewComment = {
  id: string;
  /** Output time in seconds the note refers to. */
  t: number;
  author: string;
  text: string;
  resolved: boolean;
  createdAt: number;
};

export type Bookmark = {
  id: string;
  /** Output time in seconds. */
  t: number;
  color: string;
  label?: string;
};

/** Marker colours offered by the timeline. */
export const BOOKMARK_COLORS = ["#f472b6", "#22d3ee", "#facc15", "#4ade80", "#a78bfa"] as const;

type ProjectState = {
  aspect: AspectId;
  setAspect: (a: AspectId) => void;
  /** Detected beat positions in seconds (on the timeline). */
  beats: number[];
  bpm: number;
  beatSnap: boolean;
  /** Scene markers (output seconds) from scene detection. */
  markers: number[];
  setMarkers: (markers: number[]) => void;
  clearMarkers: () => void;
  /** User bookmark markers with colours, snapped to like scenes. */
  bookmarks: Bookmark[];
  comments: ReviewComment[];
  addComment: (t: number, author: string, text: string) => void;
  updateComment: (id: string, patch: Partial<Omit<ReviewComment, "id" | "t" | "createdAt">>) => void;
  deleteComment: (id: string) => void;
  addBookmark: (t: number, color?: string, label?: string) => void;
  removeBookmark: (id: string) => void;
  renameBookmark: (id: string, label: string) => void;
  /** What fills the frame outside the video (letterbox / pillarbox). */
  bgKind: "black" | "colour";
  bgColor: string;
  setBackground: (kind: "black" | "colour", color?: string) => void;
  /** Tracks that refuse edits (a safety catch for finished work). */
  locks: { video: boolean; music: boolean; text: boolean };
  toggleLock: (kind: "video" | "music" | "text") => void;
  /** Multicam: keep one camera's sound while the picture cuts between angles. */
  masterAudio: MasterAudio | null;
  setMasterAudio: (v: MasterAudio | null) => void;
  /** Template (`RECIPES` id) that new clips inherit; null when off. */
  recipeId: string | null;
  setRecipe: (id: string | null) => void;
  /** Lower the music automatically while the main track has speech. */
  duckMusic: boolean;
  voiceEnhance: boolean;
  /** Low-resolution preview that skips heavy effects, export stays full quality. */
  fastPreview: boolean;
  /** Extra blur applied only to the preview (0 - 3 px); export stays sharp. */
  previewSoftness: number;
  /** Bring the mix to the target loudness on export. */
  normalizeAudio: boolean;
  /** Integrated loudness target in LUFS. */
  targetLufs: number;
  /** Spectral noise reduction strength applied to clip audio on export. */
  denoise: "off" | "mild" | "strong";
  /** On-device face beauty settings. */
  beauty: BeautyFx;
  setBeauty: (patch: Partial<BeautyFx>) => void;
  /** User consented to load the beauty model (model may need downloading). */
  beautyConsent: boolean;
  setBeautyConsent: (v: boolean) => void;
  setDuckMusic: (v: boolean) => void;
  /** Broadcast-style dialogue EQ and levelling on clip and overlay audio. */
  setVoiceEnhance: (v: boolean) => void;
  setFastPreview: (v: boolean) => void;
  setPreviewSoftness: (v: number) => void;
  setNormalizeAudio: (v: boolean) => void;
  setTargetLufs: (v: number) => void;
  setDenoise: (v: "off" | "mild" | "strong") => void;
  setBeats: (beats: number[], bpm: number) => void;
  clearBeats: () => void;
  setBeatSnap: (v: boolean) => void;
};

export const useProjectStore = create<ProjectState>((set) => ({
  aspect: "original",
  setAspect: (aspect) => set({ aspect }),
  beats: [],
  bpm: 0,
  beatSnap: true,
  markers: [],
  setMarkers: (markers) => set({ markers }),
  clearMarkers: () => set({ markers: [] }),
  bookmarks: [],
  addBookmark: (t, color, label) =>
    set((s) => ({
      bookmarks: [
        ...s.bookmarks.filter((b) => Math.abs(b.t - t) > 0.05),
        {
          id: `bm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          t: Math.max(0, t),
          color: color ?? BOOKMARK_COLORS[s.bookmarks.length % BOOKMARK_COLORS.length]!,
          label,
        },
      ].sort((a, b) => a.t - b.t),
    })),
  removeBookmark: (id) =>
    set((s) => ({ bookmarks: s.bookmarks.filter((b) => b.id !== id) })),
  renameBookmark: (id, label) =>
    set((s) => ({
      bookmarks: s.bookmarks.map((b) => (b.id === id ? { ...b, label } : b)),
    })),
  comments: [],
  addComment: (t, author, text) =>
    set((s) => ({
      comments: [
        ...s.comments,
        {
          id: `cm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          t: Math.max(0, t),
          author: author.trim() || "Reviewer",
          text: text.trim(),
          resolved: false,
          createdAt: Date.now(),
        },
      ].sort((a, b) => a.t - b.t),
    })),
  updateComment: (id, patch) =>
    set((s) => ({
      comments: s.comments.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    })),
  deleteComment: (id) =>
    set((s) => ({ comments: s.comments.filter((c) => c.id !== id) })),
  bgKind: "black",
  bgColor: "#101014",
  setBackground: (bgKind, color) =>
    set((s) => ({ bgKind, bgColor: color ?? s.bgColor })),
  locks: { video: false, music: false, text: false },
  toggleLock: (kind) =>
    set((s) => ({ locks: { ...s.locks, [kind]: !s.locks[kind] } })),
  masterAudio: null,
  setMasterAudio: (masterAudio) => set({ masterAudio }),
  recipeId: null,
  setRecipe: (recipeId) => set({ recipeId }),
  duckMusic: false,
  voiceEnhance: false,
  fastPreview: false,
  previewSoftness: 0,
  normalizeAudio: true,
  targetLufs: -14,
  denoise: "off",
  beauty: { ...DEFAULT_BEAUTY },
  setBeauty: (patch) =>
    set((s) => ({ beauty: { ...s.beauty, ...patch } })),
  beautyConsent: false,
  setBeautyConsent: (v) => set({ beautyConsent: v }),
  setDuckMusic: (duckMusic) => set({ duckMusic }),
  setVoiceEnhance: (voiceEnhance) => set({ voiceEnhance }),
  setFastPreview: (fastPreview) => set({ fastPreview }),
  setPreviewSoftness: (previewSoftness) =>
    set({ previewSoftness: Math.max(0, Math.min(3, previewSoftness)) }),
  setNormalizeAudio: (normalizeAudio) => set({ normalizeAudio }),
  setTargetLufs: (targetLufs) =>
    set({ targetLufs: Math.max(-30, Math.min(-8, targetLufs)) }),
  setDenoise: (denoise) => set({ denoise }),
  setBeats: (beats, bpm) => set({ beats, bpm }),
  clearBeats: () => set({ beats: [], bpm: 0 }),
  setBeatSnap: (beatSnap) => set({ beatSnap }),
}));
