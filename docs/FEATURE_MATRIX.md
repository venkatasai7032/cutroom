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
| Text-based editing | exists | `src/lib/transcript.ts` + `TranscriptPanel.tsx` (MediaPanel tools tab, mobile Effects) | Transcript as editable text: tap words/sentences to mark, Delete cuts the matching video/audio (`deleteRanges`); one-click filler-word removal + long-silence shortening. Uses Whisper word timings |
| Retention pass | exists | `src/lib/retention.ts` + `RetentionPanel.tsx` | Hook checker (speech onset → dead-intro trim), SFX pattern-interrupt accents on cuts/text pops (`planAccents`), punch-zoom every cut (`punchPlan`) |
| SFX library (40) | exists | `scripts/gen-sfx.mjs` → `public/audio/sfx/` (40 wavs) + `src/lib/sfx.ts` + `SfxPanel.tsx` | 40 generated sounds in 8 categories (original 13 + 27 new: whoosh variants, risers, hits, UI, sparkle, ambience…); preview ▶ + drop at playhead; also used by Retention pass accents |
| Tracked face blur | exists | `src/lib/faceBlur.ts` (patch track + `drawBlurPatch`) + `FaceBlurPanel.tsx`; store `trackFaceBlur`/`clearFaceBlur` in `speedActions.ts`; preview overlay in `PreviewPlayer.tsx`, export in `exporter.ts` | On-device FaceLandmarker tracks the face through the selected clip; a smoothed pixelated patch follows it in preview and export |
| Caption style presets | exists | `src/lib/captionPresets.ts` + `CaptionPresetsPanel.tsx`; styles in `src/lib/textStyles.ts` | 6 trending looks (Viral Pop, Hormozi Blocks, MrBeast, Boxed, Highlight, Minimal) applied to all captions at once, parked in the platform safe zone per aspect |
| Telugu neural voice (Piper) | exists | `src/engine/piper.ts` + `piperWorker.ts` (onnxruntime-web, `te_IN-google-medium` on HF) + vendored `public/piper/phonemize-worker.js` (piper-tts-web bundle); `src/lib/piperTe.ts`; VoiceTools third engine tab (తెలుగు Piper), gated by `useModelConsent("piper-te")` (~95 MB incl. phonemizer assets) | 39 Google-dataset Telugu speakers (24F/15M) synthesized fully on-device: real piper-phonemize (espeak-ng "te") in a nested worker produces exact phoneme ids, VITS runs in onnxruntime-web; model+assets download once from HF/jsDelivr with Cache API + progress, then offline |
| Neural voice (Kokoro) | exists | `src/engine/kokoro.ts` + `kokoroWorker.ts` (kokoro-js, `onnx-community/Kokoro-82M-v1.0-ONNX` q8) + `src/lib/kokoroVoices.ts`; VoiceTools engine toggle; model gated by `useModelConsent("kokoro")` (~95 MB) | Phase 1 of `docs/AI_IDEAS.md`: 28 American/British English neural voices with quality grades + speed control, synthesized fully on-device in a worker and dropped at the playhead; MMS regional voices remain the multilingual option |
| Tenglish captions | exists | `src/lib/tenglish.ts` (`toTenglish`/`hasTeluguScript`) used by `CaptionsButton` (Tenglish language option → Whisper `te` + transliteration) and `CaptionPresetsPanel` convert action | Roman-Telugu caption mode: Telugu-script runs transliterated to informal Roman (English words/punctuation untouched, anusvara nasal assimilation); deterministic, no model download |
| Ads (AdSense web + AdMob app) | exists | Export dialog only (`ExportAd.tsx`): AdMob banner in the Capacitor Android app (consent-gated, `src/lib/admob.ts`), AdSense slot on web; big progress % + ETA shown alongside; off until AdMob/AdSense env vars set (`docs/MONEY_SETUP.md` owner process) |
| Premium ($1/month) | exists | `src/lib/premium.ts` + `src/store/premiumStore.ts` (monthly $1 / 6-month $5 / yearly $9 on-device passes, renewals stack) + `PremiumModal.tsx`/`PremiumButton.tsx`; checkout via `NEXT_PUBLIC_PREMIUM_CHECKOUT_URL` (Lemon Squeezy/Stripe payment link returning to `/editor?premium=success`) | Basic editing stays free forever; Premium unlocks Long→Shorts wizard, batch export, Roto Brush, auto captions (+Tenglish), neural voices, effect presets/VFX overlays and Pro caption styles ("PRO" chip + upgrade sheet at the gate). v1 entitlement is client-side; server-verified receipts (provider webhook → signed pass) are the planned upgrade once a provider account exists |
| Studio voice | exists | `StudioVoicePanel.tsx` over `denoise`/`voiceEnhance`/`normalizeAudio`/`targetLufs` in `src/store/projectStore.ts` | One-click export chain: spectral denoise + broadcast dialogue EQ/levelling + loudness (−14 creator / −16 podcast / −23 broadcast) |
| Transcript-aware Shorts scoring | exists | `hookScore` in `src/lib/shorts.ts`, threaded via `collectWords` in `src/engine/shorts.ts` | Long→Shorts ranking now blends a transcript hook score (questions, numbers, power/list words) and anchors windows at hook words |
| Thumbnail maker | exists | `ThumbnailPanel.tsx` | Captures the playhead frame, cover-fits to 1280×720 / 1080×1920 / 1080×1080, stamps a big 2–4 word headline with outline + gradient, downloads PNG |
| Review comments | exists | `comments` in `src/store/projectStore.ts` + `ReviewCommentsPanel.tsx` | Time-stamped feedback pinned at the playhead (author remembered), tap to jump, resolve/delete, export as shareable `review-notes.md` |

| AI ideas research (in-app vs BYOK/local GPU) | exists | `docs/AI_IDEAS.md` | Verified GitHub/HF research (Kokoro 11.2k★, ComfyUI 153k★, Wan2.1, LTX-Video, MoneyPrinterTurbo, transformers.js) on connecting open AI repos to Cutroom: what runs in-browser for free vs what needs a GPU (BYOK/local ComfyUI), with a phased roadmap and decision checklist |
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
