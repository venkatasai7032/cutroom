# Cutroom mobile editor — feature matrix

Status of every tool listed in the mobile editor spec, based on reading the current source
(`src/components/editor/`, `src/store/editor/`, `src/store/projectStore.ts`, `src/lib/`).

Legend: `exists` = a store action and/or UI panel already implements it and can be reused;
`partial` = the underlying data/action exists but no dedicated mobile UI control yet;
`missing` = not implemented at all (hidden, not shown disabled, per spec).

## Root tools (bottom toolbar, always shown when nothing is selected)

| Tool | Status | Implements / file | Notes |
|------|--------|-------------------|-------|
| Edit | exists | `src/components/editor/PropertiesPanel.tsx` | Clip/text/audio/overlay properties panel |
| Audio | exists | `src/components/editor/AudioMixTools.tsx`, `AudioPlayback.tsx` | Audio track tools |
| Text | exists | `src/components/editor/TextEditButton.tsx` + `addText` action | Add text overlay |
| Effects | exists | `src/components/editor/FxControls.tsx` | WebGL FX + beauty sliders |
| Overlay | exists | `src/components/editor/OverlayLayer.tsx`, `OverlayVideoControls.tsx`, `addOverlay` | Image/video overlays |
| Captions | exists | `src/components/editor/CaptionsButton.tsx`, `SubtitleTools.tsx` | Caption / subtitle tools |
| Filters | exists | `src/components/editor/LookLibrary.tsx`, `PRESETS` in `FxControls.tsx` | Look / filter presets |
| Adjust | exists | `src/components/editor/FxControls.tsx` (BASIC / COLOUR sections) | Brightness, contrast, saturation, temperature, tint, highlights, shadows |
| Stickers | exists | `src/components/editor/StickerPanel.tsx` | Sticker overlay assets |
| Aspect ratio | exists | `src/components/editor/AspectSelect.tsx` | `setAspect` in projectStore |
| Background | exists | `src/components/editor/BackgroundPanel.tsx` | `setBackground` in projectStore |

## Clip tools (toolbar switches when a video segment is selected)

| Tool | Status | Implements / file | Notes |
|------|--------|-------------------|-------|
| Split | exists | `splitAtPlayhead` / `applySplit` (`src/store/editor/playbackActions.ts`, `clipActions.ts`) | Split at playhead |
| Volume | exists | `setVolume` + `VolumeCurveEditor.tsx` | Clip volume + volume curve |
| Speed | exists | `setSpeed` / `setSpeedKeys` + `SpeedControls.tsx` | Clip speed + ramps |
| Animations | exists | `KeyframeControls.tsx`, `TextAnimControls.tsx` | Keyframe animation controls |
| Effects | exists | `src/components/editor/FxControls.tsx` | WebGL FX + beauty |
| Delete | exists | `deleteSelected` (`clipActions.ts`) | Remove selected clip |
| Duplicate | exists | `duplicateSelected` (`clipboardActions.ts`) | Duplicate selected clip |
| Replace | exists | `switchSegmentClip` (`clipActions.ts`) | Swap a segment's source clip |
| Crop/Transform | exists | `src/components/editor/ClipTransformControls.tsx` | Scale, position, rotation, xf keys |
| Reverse | exists | `seg.reverse` toggle in `MobileToolPanel.tsx` (Edit + Reverse tools), `beginEdit` for undo | Plays backwards, audio muted |
| Filters | exists | `src/components/editor/LookLibrary.tsx` | Look presets applied via `setFx` |
| Adjust | exists | `src/components/editor/FxControls.tsx` (BASIC / COLOUR) | Colour grading sliders |
| Opacity | exists | `Segment.opacity` + `segOpacity` (`src/lib/timeline.ts`), slider in `PropertiesPanel.tsx` | Per-clip opacity in preview and export |
| Remove BG | exists | `toggleCutout` + `CutoutControl.tsx` | On-device background removal |
| Magic erase | exists | `MagicEraseControls.tsx` + `src/lib/erase.ts`, `src/engine/erase.ts`, `src/engine/eraseTrack.ts`; mobile "Erase" clip tool in `MobileBottomToolbar.tsx`/`MobileToolPanel.tsx` | Tap points around an object/logo on the preview; filled from surroundings in preview + export. **Tracked (v2)**: "Track movement" follows the area through the clip via on-device template matching, storing interpolated keyframes |
| Auto reframe | exists | `src/components/editor/AutoReframeButton.tsx` | Subject / face tracking modes |
| Beauty | exists | `beauty`/`setBeauty` in `src/store/projectStore.ts`, sliders in `FxControls.tsx` | Skin smooth, brighten, teeth whiten |
| Freeze frame | exists | `FreezeFrameButton.tsx` + `src/engine/freeze.ts`; mobile "Freeze" clip tool | Captures the playhead frame as a still layer |
| Stabilize | exists | `StabilizeButton.tsx` + `src/engine/stabilize.ts`; mobile "Stabilize" clip tool | On-device shake reduction |
| Mask (shape + pen) | exists | `MaskControls.tsx`, `PenMaskControls.tsx`; mobile "Mask" clip tool | Shape/pen mask with blur inside (privacy) |
| Transition | exists | `TransitionControls.tsx`; mobile "Transition" clip tool | Transition into the selected clip |
| Cinematic LUT pack | exists | `scripts/gen-luts.mjs` → `public/luts/*.cube` + `index.json`; builtin registration in `src/store/lutStore.ts`; `LutPanel.tsx` (desktop MediaPanel + mobile Effects) | 12 built-in film looks (Teal & Orange, Blockbuster, Noir, Bleach Bypass, Cross Process…) applied per clip with strength, downloadable `.cube` for Premiere/DaVinci; custom `.cube` import still supported |
| Long video → Shorts wizard | exists | `src/lib/shorts.ts` (planShorts + buildShortsTimeline) + `src/engine/shorts.ts` + `LongShortsPanel.tsx` (MediaPanel tools tab, mobile Effects) | Analyzes the timeline on-device (scene cuts, speech envelope, beats), ranks the strongest moments as 30/45/60s windows (top 3/5/10), builds them into a 9:16 Reels template timeline with subject/face tracking + Whisper captions, exports each short as its own MP4 (1080p30), then restores the original long timeline untouched |
| Guided editor tour | exists | `src/components/editor/EditorTour.tsx` + `src/lib/tour.ts`; anchors via `data-tour` on MediaPanel / PreviewPlayer stage / Timeline / PropertiesPanel / ExportButton; entry points in `OnboardingCard` + `HelpButton` | First-run 10-step spotlight tour (auto-opens once, localStorage seen flag) walking users through import, preview, timeline, templates/LUTs, VFX overlays, Roto Brush, Shorts wizards and export; replayable from Get started or the ? help dialog, which also lists all recent tools |
| Editor tool research (2026) | exists | `docs/TOOL_RESEARCH.md` | Deep-research report on what editors, filmmakers and influencers use most (CapCut/Premiere/Resolve feature data, retention-editing science, AI feature wave) with a verified Cutroom gap analysis and prioritised on-device recommendations |
| Procedural VFX overlays | exists | `src/lib/vfx.ts` engines + `VfxPanel.tsx` (MediaPanel Overlays tab, mobile Stickers tool) + `VfxCanvas.tsx` preview; exporter `drawOverlayLayers` in `src/engine/exporter.ts` | 42 film VFX styles in 6 per category (Fire, Lightning, Smoke & Dust, Explosions, Blood & Hits, Magic, Weather) — campfire/inferno/ember rise, bolt strikes, ground fog, fireball boom, splatter hits, portals, rain/snow/hail… Deterministic canvas engines render the same frame in preview and export, drag/resize/blend/trim like any layer |
| Roto Brush | exists | `src/lib/roto.ts` (stroke rasterize/time-weighted mask combine) + `RotoBrushControls.tsx` + `RotoPaintOverlay.tsx`; preview in `EffectVideoCanvas.tsx`, export in `drawSegComposited` (`exporter.ts`) | Paint + subject / − background strokes over the preview to correct the on-device MODNet subject mask; strokes are time-weighted (fade ±seconds from where painted), mask follows the subject per frame; background modes: remove, blur, solid colour, image. Mask-view tint toggle. Same math in preview and export |
| Loop playback | exists | `src/lib/loop.ts`, `loopEnabled` in `exportStore.ts`, `LoopToggleButton.tsx` (Timeline transport + mobile top bar) | Loops whole timeline or the marked I/O range in preview |
| Auto enhance | exists | `src/lib/autoEnhance.ts`, `src/engine/autoEnhance.ts`, button in `FxControls.tsx` (desktop + mobile) | Histogram-based brightness/contrast/saturation suggestion from the playhead frame |

## Text clip tools

| Tool | Status | Implements / file | Notes |
|------|--------|-------------------|-------|
| Edit text | exists | `updateText` + `TextEditButton.tsx` | Edit text content |
| Style | exists | `src/components/editor/TextStyleControls.tsx` | Font, size, colour, bold, etc. |
| Animation | exists | `src/components/editor/TextAnimControls.tsx` | Text in/out animation |
| Split | exists | `splitTextAtPlayhead` (`textActions.ts`, `src/lib/splitItems.ts`) | Splits caption words with the text |
| Duplicate | exists | `duplicateSelected` (`clipboardActions.ts`) | Duplicate selected text |
| Delete | exists | `deleteSelected` (`clipActions.ts`) | Remove selected text |

## Audio clip tools

| Tool | Status | Implements / file | Notes |
|------|--------|-------------------|-------|
| Volume | exists | `updateAudio` volume (`audioActions.ts`) | Audio item volume |
| Fade | exists | `fadeIn`/`fadeOut` on `AudioItem` (`audioActions.ts`) | Audio fade in/out |
| Split | exists | `splitAudioAtPlayhead` (`audioActions.ts`, `src/lib/splitItems.ts`) | Splits source offset + volume line |
| Delete | exists | `deleteSelected` (`clipActions.ts`) | Remove selected audio |

## Import (moved to "+" and "Add audio")

| Entry | Status | Implements / file | Notes |
|-------|--------|-------------------|-------|
| Import video | exists | `addClip` + hidden `input[type=file][accept="video/*"]` (`MediaPanel.tsx`) | File picker |
| Add audio | exists | `addAudio` + hidden `input[type=file][accept="audio/*"]` (`MediaPanel.tsx`) | Audio file picker |
| Library (SFX) | exists | `LibraryPanel.tsx` (SFX entries) | Opens from Audio tool |

## Layout / behaviour requirements

| Requirement | Status | Notes |
|-------------|--------|-------|
| Mobile-only layout, desktop untouched | — | `useIsMobile()` (`max-width: 767px`) gates the mobile branch |
| Top bar: close (X → /projects), resolution dropdown, Export | exists | `AspectSelect`, `ExportButton` in mobile `EditorLayout` |
| Preview with play/pause, undo/redo, fullscreen | exists | `togglePlay`, `undo`, `redo` actions; loop toggle next to Play |
| Timeline: ruler, video track, clip strip, "+" at end | exists | `mobile/MobileTimeline.tsx` |
| "Add audio" row, "Add text" row | exists | `addAudio`, `addText` actions via `MobileFileInput` / toolbar |
| "Mute clip" toggle | exists | `mute` clip tool in `MobileBottomToolbar.tsx` |
| Bottom toolbar ~64px, scrollable, icon above label | exists | `mobile/MobileBottomToolbar.tsx` |
| Clip tools with back arrow when segment selected | exists | Toolbar switches to clip tool set on selection |
| Text / audio tool sets | exists | `TEXT_TOOL_IDS` / audio tools in `MobileBottomToolbar.tsx` |
| Tool controls in bottom panel ≤ 35dvh, chevron collapses | exists | `mobile/MobileToolPanel.tsx` |
| Touch targets ≥ 44px, safe-area padding | exists | `min-h-[44px]` on controls, `safe-bottom` padding |
| No horizontal page scroll at 360×800 and 412×915 | exists | Verified layout constraints in mobile CSS |
