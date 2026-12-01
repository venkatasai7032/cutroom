# Cutroom roadmap — beating CapCut one release at a time

CapCut is an entire team. We can't copy all of it in one commit, but we can be
better on the things that matter: privacy, price, export quality and editing
speed. This is the plan.

## Shipped (v0.2 “Pro pack”)

- [x] Canvas based text engine with outlines, plates, letter spacing, shadows,
      alignment, UPPERCASE and 10 presets — identical in preview and export
- [x] Karaoke captions with real Whisper word level timestamps
- [x] “Apply style to all captions” / “Apply look to all clips”
- [x] 20 cinematic looks with visual swatches
- [x] Real waveforms in the timeline
- [x] Audio fade in / fade out for music and video clips
- [x] Auto cut silence (keeps looks, speed and transitions)
- [x] Timeline zoom (Ctrl/Cmd + wheel), fit, snapping, playhead follow
- [x] Copy / paste / duplicate, ripple delete, arrow key nudging
- [x] Overlay blend modes, X/Y controls for text and overlays
- [x] MP4 **or** WebM, 480p → 4K, 24/30/60 fps, four quality levels, size estimate
- [x] Free tier raised to 1080p export (CapCut free is 1080p, ours has no watermark)

## Next (v0.3 — motion)

- [x] **Speed curves / speed ramps.** Draggable curve editor, source ⇄ output
      time mapping through a cached LUT, per-frame `playbackRate` in the preview
      and a `setValueCurveAtTime` envelope in the export audio graph.
- [x] **Freeze frame** — hold any frame for N seconds, exported as real frames
      (`FreezeFrameButton` + `engine/freeze.ts`).
- [x] **Motion keyframe curve types** — smooth / ease in / ease out / linear
      per keyframe (custom bezier handles still to come).
- [x] **Adjustment layer** — one look that affects every clip below it
      (`AdjustmentPanel`, `lib/adjust.ts`, drawn by the preview and the export).

## v0.4 — edit by transcript

- [x] **Export pause/resume** — pause a render between frames and resume without
      starting over.
- [x] **Keyframe copy/paste** — copy camera moves and overlay animations between
      clips, rescaled to the target length.
- [x] **Version history** — auto and manual snapshots in IndexedDB, restore any
      of the last 12.
- [x] **Collaboration (local live session)** — tabs share the edit list over
      BroadcastChannel with peer count, no server and no upload.
- [x] **Mobile & touch** — responsive sheets, touch-sized controls, pinch zoom,
      safe-area insets and a proper mobile viewport.
- [x] **One-click highlight reel** — scene detection + speech envelope + beats
      score every shot and cut the rest automatically.
- [x] **Transition-time masking** — cutout and shape masks are composited on both
      sides of a transition.
- [x] **Look library + plugin hook** — saved grades in localStorage and a small
      `window.Cutroom.registerLook` API.
- [x] **Stabilisation** — 96px luma motion estimation, smoothed camera path and
      correction keyframes, with a Remove motion button.
- [x] **Split-screen presets** — one click lays the clip and a layer out as
      side-by-side, stacked or picture-in-picture.
- [x] **GIF export** — a built-in GIF89a/LZW encoder with a 3-3-2 palette renders
      the timeline to a looping animation.
- [x] **Preview softness** — an extra preview-only blur plus a software mask
      feather fallback for Safari.
- [x] **Proxy preview** — a fast low-resolution preview that skips heavy effects
      while the export stays full quality.
- [x] **Telugu UI** — English ⇄ తెలుగు switch for the editor chrome, remembered
      between sessions.
- [x] **Shortcut editor** — record new key combos for the main editing actions,
      stored locally.
- [x] **Speed bezier curves** — per-ramp easing handles (linear / smooth /
      ease-in / ease-out) that survive splits and slicing.
- [x] **Compound clips (nesting)** — grouped clips show as one named bar and act
      as a single unit.
- [x] **Track drag** — drag a clip's grip to reorder the timeline.
- [x] **Pen mask** — click a freeform polygon in the preview; the same path clips
      the export.
- [x] **Multi-select and groups** — shift-click, group/ungroup, block duplicate
      and block delete, all undoable.
- [x] **Adjustment layers** — timed grade spans on the ruler that grade every
      clip beneath them; presets, sliders, undo, saved with the project.
- [x] **Caption translation** — NLLB-200 runs locally and rewrites every caption
      in place, keeping timings; undo restores the original.
- [x] **Offline TTS narration** — MMS voice models read a script onto the audio
      track at the playhead.
- [x] **Voice enhance** — broadcast-style EQ + levelling on dialogue, shared by
      the preview and the export.
- [x] **Scene detection** — frame-difference scanning drops scene markers on
      the ruler and can cut the timeline at every shot.
- [x] **LUT import** — `.cube` (1D / 3D) looks applied per clip with a WebGL2
      pass in both preview and export, stored in the browser library.
- [x] **Auto ducking** — on-device speech envelope lowers music under
      dialogue in both preview and export.
- [x] **Templates & brand kit** — aspect + look + caption style + transitions
      presets, plus a saved logo / colour / font kit.
- [x] **Text-based editing** — Whisper transcribes the timeline in the browser;
      deleting words removes those ranges from the video, audio, captions and
      layers. Includes a one-click filler-word selector.

## Layers & AI (v0.5)

- [x] **Second video track** — full-frame video layers with cover / contain /
      stretch framing, own audio, blend modes and layer ordering.
- [x] **Freeze frame** — captures the frame under the playhead as a still layer.
- [x] **Reverse clip** — reverse-aware seeking in the preview and the exporter.
- [x] **SRT import / export** — subtitles round-trip with the caption editor.
- [x] **Project backup** — one `.json` with the edit list and the media.
- [x] **Audio-only export** — MP3 / M4A / WAV from the mixed timeline.
- [x] **Stickers & shapes** — emoji stickers and vector shapes added as image
      layers, keyframeable and maskable like any other layer.
- [x] **Auto reframe** — on-device subject tracking builds the pan keyframes
      that keep the subject centred in a new aspect ratio.
- [x] **Masks** — circle / box / linear masks with feather, invert, rotation
      and keyframed animation on clips and layers.
- [x] **Background removal** — on-device MODNet segmentation
      (`@huggingface/transformers`) for clips, images and video layers; the
      mask is applied in the preview and re-applied for every exported frame.
- [x] **Auto reframe** — track the subject and keep it centred when switching
      from 16:9 to 9:16 (`AutoReframeButton` + `engine/reframe.ts`).
- [x] **Beat detection** — markers on the timeline, snap cuts to the beat and
      “cut timeline at beats” (BPM shown, persists with the project).
- [x] **Auto ducking** — music automatically dips under the voice
      (`AutoDuckButton`, `lib/duck.ts`; also available as an editable volume
      line in `lib/duckLine.ts`).

## Later (v1.0 — platform)

- [x] **Android app (Capacitor)** — the static export (`out/`) is wrapped in a
      WebView (`capacitor.config.ts`, `com.cutroom.app`): Cutroom launcher
      icons at every density plus adaptive icons, media read permissions for
      importing video/images/audio, and `MOBILE.md` with the APK build steps.
      The same code runs in the browser as an installable PWA, so phone and
      desktop share one build.

- [x] Template gallery (“start from a reel template”): `RecipePanel`,
      `BrandTemplatePanel`, `LookLibrary` and `StickerPanel`.
- [x] Project manager with thumbnails, duplicate and rename
      (`src/app/projects`, `engine/projectThumbs.ts`, `duplicateProject`).
- [x] Shareable project files (`.cutroom`) with linked media
      (`ProjectBackup`, `exportProjectFile` / `importProjectFile`; media that a
      backup cannot carry survives as an offline placeholder, see relinking).
- [x] Subtitles: import / export SRT, burn-in and sidecar tracks
      (`lib/srt.ts`, `SubtitleTools`).
- [x] Multi-select, grouping and track locking (`selectedSegmentIds`,
      `groupId`, `locks` in `projectStore`).
- [ ] ~~Team review links with timecoded comments~~ — needs a server, so it is
      out of scope for the on-device app (see “Not possible offline”).

## Not possible offline

These are the only things this app will not do, because they need somebody
else's server: team review links with timecoded comments, cloud collaboration,
downloading stock clips and music from a library, direct upload to a platform,
and cloud speech/LLM APIs. Everything else — cutout, captions, translation,
TTS, scene detection, reframing, silence detection — runs on the device.

## Product principles

1. **Nothing leaves the device.** AI runs in a worker; media stays in IndexedDB.
2. **No watermark, no login, no surprise limits** on the free tier.
3. **Preview == export.** Every new effect lands in both renderers, or it ships
   behind a flag until it does.
4. **Undo for everything.** Every destructive action goes through the store’s
   history snapshot.

---

## తెలుగులో సారాంశం

Cutroom ఇప్పుడు CapCut లాంటి ప్రధాన ఫీచర్లను ఇస్తుంది, కొన్ని విషయాల్లో ముందుంది:

- **కారవోక్ క్యాప్షన్స్** — పదం పదం హైలైట్, Whisper word timestamps తో.
- **టెక్స్ట్ స్టైల్స్** — అవుట్లైన్, బ్యాక్గ్రౌండ్ ప్లేట్, షాడో, 10 ప్రీసెట్లు.
- **20 సినిమాటిక్ లుక్స్**, ఒక క్లిక్తో అన్ని క్లిప్పులకు వర్తించవచ్చు.
- **ఆటో సైలెన్స్ కట్** — మాట్లాడే వీడియోల్లో నిశ్శబ్దాన్ని తొలగిస్తుంది.
- **వేవ్ఫార్మ్స్, ఫేడ్ ఇన్/అవుట్, బ్లెండ్ మోడ్స్, టైమ్లైన్ జూమ్/స్నాపింగ్**.
- **MP4 లేదా WebM, 4K వరకు ఎక్స్పోర్ట్, వాటర్మార్క్ లేదు, ఉచితంగా 1080p**.

తదుపరి: **స్పీడ్ ర్యాంప్స్, రెండో వీడియో ట్రాక్, బ్యాక్గ్రౌండ్ రిమూవల్,
బీట్ డిటెక్షన్, ఆటో రీఫ్రేమ్**. ఏది ముందు కావాలో చెప్పండి.

- [x] **Loudness normalisation & audio pro pack** — BS.1770 integrated loudness
      (`src/lib/loudness.ts`, 400 ms blocks, absolute + relative gating) brings
      exports to a chosen LUFS target with a true-peak ceiling; spectral denoise
      (`src/lib/denoise.ts`, STFT + quiet-frame noise profile) cleans clip audio;
      cuts get automatic 60 ms crossfades; dialogue and music export as stems
      with one shared gain so their balance is untouched.

- [x] **Command palette** — `src/lib/palette.ts` ranks actions by title,
      keyword and subsequence match; ⌘K opens it on desktop and mobile.
- [x] **Colour scopes, WB eyedropper, LUT strength** — `src/lib/scopes.ts`
      builds RGB histograms and a luma waveform in pure code, maps a picked
      neutral to temperature/tint (`combineBalance`) and the LUT shader mixes
      the look by strength.
- [x] **Portrait blur** — `src/lib/portrait.ts` converts strength to a radius
      from the frame height; the MODNet matte keeps the subject sharp while the
      background is blurred, in the preview and in the export.
- [x] **Subtitle presets + auto-fit** — `src/lib/subtitles.ts` holds six caption
      styles, greedy and DP line breaking, and `autoFitSize`; the text renderer
      shrinks long captions until they fit three lines inside the safe area.
- [x] **Installable PWA** — manifest, maskable icon and a service worker that
      caches the editor shell for offline use, with an install button.

- [x] **Motion tracking** — `src/lib/track.ts` does grayscale extraction,
      normalised cross-correlation template matching with a coarse-to-fine
      search and path smoothing; `pinOverlayToSubject` turns the path into
      keyframes so a logo or caption follows the subject.
- [x] **On-device CLIP media search** — `src/engine/clipSearch.ts` embeds a
      poster frame and the query with `Xenova/clip-vit-base-patch32`, caches
      vectors in IndexedDB, and ranks with `rankItems` (cosine + filename), with
      a graceful filename-only fallback.
- [x] **WebCodecs editing proxies** — `src/engine/proxy.ts` transcodes a 480p
      copy with mediabunny's `Conversion`, stores it in IndexedDB and the
      preview plays it while exports keep the original.

- [x] **Background export** — the render moved into `src/store/exportStore.ts`,
      so closing the export dialog no longer stops it; `ExportMonitor` keeps a
      floating progress pill with pause, cancel and download.

- [x] **Roll edits and ripple maths** — `src/lib/roll.ts` moves the shared edge
      between two clips (Alt-drag), keeps the sequence length, respects speeds
      and minimum durations, and exposes `rippleGap` for range deletes.
- [x] **Colour bookmarks and clip context menu** — bookmarks snap, seek and
      delete; right-clicking a clip opens split / duplicate / copy / bookmark /
      delete.

- [x] **Privacy blur** — `clipShapeMask` clips a blurred copy of the frame to
      the shape mask, so the shape hides instead of cuts; works on clips and
      layers, preview and export, with a face/plate preset.
- [x] **Beat-matched speed ramps** — `src/lib/beatRamp.ts` bisects the speed
      that makes a clip land on the next beat, easing in from normal speed;
      exposed as “Match next beat” in the speed panel.

- [x] **Multicam audio sync** — `src/lib/sync.ts` builds 20 ms peak envelopes
      and finds the best cross-correlation shift; the clip inspector's
      “Sync audio with previous clip” bakes the offset into the in/out points.
- [x] **Style packs** — `src/lib/stylePack.ts` exports looks + aspect, loudness,
      denoise and ducking settings to a JSON file and merges them back in.
- [x] **Crash recovery** — a session marker plus one-minute autosnapshots:
      an unclean exit is detected on the next visit and the work is restored.
- [x] **Shortcut tooltips** — timeline buttons show the live binding.

- [x] **Project library** — projects live under `proj:<id>` with an id pointer
      in localStorage; `/projects` lists them with rename / duplicate / delete
      and a storage meter, and media blobs are garbage collected when no
      project references them.

- [x] **Templates / recipes** — `src/lib/recipes.ts` holds six recipes as data
      (aspect, look, transition, caption preset, audio defaults) and
      `src/engine/recipes.ts` applies them in one undo step; validated by an
      18-case harness.
- [x] **Demo project + first-run checklist** — `src/engine/demo.ts` records
      three canvas clips on-device, adds a title and applies a recipe; the
      checklist in the media panel tracks add → style → caption → export.

- [x] **Share sheet** — the export monitor hands the finished file to
      `navigator.share`, so no upload or server is involved.
- [x] **Storage guard** — `StorageMeter` shows usage from 75 % and links to the
      project list; a quota failure during autosave says what to do.

- [x] **Magic edit** — `src/engine/magicEdit.ts` chains silence removal,
      transcription, captions and the matching recipe, reporting each step and
      skipping what the plan does not include.

- [x] **Offline Pro licence** — `src/lib/license.ts` parses and verifies an
      ECDSA P-256 signed key with WebCrypto; `scripts/license.mjs` does keygen /
      sign / verify; `LicensePanel` activates it and flips the plan to premium.
      24/24 harness cases including tampering, expiry and foreign signatures.
- [x] **Help drawer + pricing/FAQ on the landing page** — `HelpButton` shows
      the tour, the live bindings cheat sheet and where the data lives.

- [x] **House style** — the brand kit now stores a look (`BrandKit.look`) and
      “Apply house style” puts the look, brand colours and font on the project.

- [x] **Batch export** — `src/engine/batchExport.ts` renders the project once
      per aspect (9:16, 1:1, 4:5, 16:9), restoring the project aspect afterwards;
      bitrate and file naming moved to `src/lib/exportQuality.ts` (11 cases).
- [x] **Record + drop import** — `RecordMediaButton` records camera or screen
      through MediaRecorder into the timeline; `DropImport` accepts dropped
      video, audio and images anywhere in the editor.

- [x] **Named history** — `src/lib/history.ts` diffs neighbouring snapshots into
      labels (“Trimmed a clip”, “Changed the look”); `travelTo(index)` jumps the
      undo stack and `HistoryPanel` lists the steps (26 cases).
- [x] **Auto colour match** — `src/lib/colorMatch.ts` turns two frame averages
      into brightness / temperature / tint / saturation nudges, and
      `matchToPreviousClip` samples both clips on-device (19 cases).

- [x] **Preview guides** — rule-of-thirds and title-safe lines over the preview,
      switched from the preview panel and stored in `uiStore.guides`.

- [x] **Teleprompter** — the record panel scrolls a saved script over the live
      camera preview; the text is DOM only, so it never lands in the capture.
- [x] **Storyboard** — `src/engine/thumbs.ts` caches poster frames and
      `StoryboardPanel` arranges them as draggable cards wired to `moveSegment`.

- [x] **Templates at project creation** — `projectStore.recipeId` persists with
      the project; imports call `styleLatestSegment()` so new clips inherit the
      look, speed and transitions, and the library offers “Start from a template”.
- [x] **Background colour** — `bgKind` / `bgColor` on the project paints the
      letterbox area in the preview and in the export.

- [x] **Project posters** — `src/engine/projectThumbs.ts` reads the first clip's
      blob and renders a 480px poster for each library card, one at a time.

- [x] **Multicam switcher** — `src/lib/multicam.ts` maps a segment's source
      range between camera clocks (14 cases); `buildAngles` syncs each angle's
      loudness envelope to the master and `switchAngle` splits at the playhead
      and repoints the following segment, with 1-9 shortcuts while playing.

- [x] **Project search and sort** — filter by name with recent / oldest / A-Z
      ordering in the library.

- [x] **Auto cut on speaker change** — `src/lib/speakerCut.ts` normalises and
      smooths each angle's loudness envelope, picks the dominant camera with
      hysteresis and a minimum shot length (12 cases); `autoCutMulticam` maps
      those master-time cuts onto the timeline and applies them as undoable edits.

- [x] **Custom templates** — `src/lib/customRecipes.ts` validates and caps
      saved recipes in localStorage (16 cases); `captureRecipe` reads the look,
      transition, speed and audio defaults from the open project, and both the
      editor and the project library list them.

- [x] **Recording countdown and pause** — the capture starts after a 3-2-1
      countdown and can be paused; the timer only counts recorded time.
- [x] **Template thumbnails** — a saved template keeps a 320 px poster of the
      project it came from (`cleanPoster` only accepts inline JPEG/PNG/WebP
      under 400 kB, so storage can never hold an SVG or a `javascript:` URL).
- [x] **J / L cuts** — `src/lib/jlCut.ts` maps a clip's sound window against its
      picture, limited by the handles that really exist in the file (19 cases);
      `AudioMixPlayback` mixes the soundtrack with Web Audio whenever an overlap
      is set, and `renderAudio` schedules the same windows so the export matches.
- [x] **J / L presets** — four one-tap joins plus "apply to every cut" (12 cases);
      the timeline marks each offset with a J or L badge so the state is visible
      without opening the properties panel.
- [x] **Reusable sequences** — `src/lib/sequencePlan.ts` copies a project's
      segments under fresh ids, keeps trims, speed, looks and volume and marks
      the run as one named group (14 cases); `insertProjectSequence` reuses clip
      ids and blobs when they are free, so inserting costs no extra storage in
      the common case.
- [x] **Cuts on the pause** — `src/lib/cutSnap.ts` reads the on-device speech
      envelope around each boundary and moves the cut only when the pause is at
      most 55 % as loud, keeping order, minimum gaps and the media handles
      (18 cases).
- [x] **Multicam audio lock** — `src/lib/masterAudio.ts` maps the timeline onto
      the chosen camera's clock and clamps it to the media that exists (13
      cases); the preview mixer and the export both play that single track and
      per-clip sound is skipped while the lock is on.
- [x] **Volume line** — `src/lib/volumeCurve.ts` stores hand-drawn points inside
      a clip (0 - 1 across its length), interpolates between them, samples a
      curve for Web Audio and the exporter and re-bases it when a clip is split
      (25 cases); `VolumeCurveEditor` is a small SVG you can drag on.
- [x] **Folded compound clips** — a group can be folded into one bar showing
      its name and clip count; unfolding brings the individual clips back. Pure
      view state, so playback, export and undo are untouched.
- [x] **Volume presets** — six shapes (13 cases) plus "all clips" in one undoable
      step; the editor, the Web Audio mixer and the exporter all read the same
      points, so a preset sounds identical everywhere.
- [x] **Sequences out** — `extractSequence` pulls a run of clips out of the
      timeline with its group markings dropped (6 cases); the media is shared by
      key, so saving a sequence as a project costs no extra storage and leaves
      the open project untouched.
- [x] **Music automation** — the volume line also lives on music and voice-over
      items; the preview multiplies it into the element volume and the exporter
      folds it into the same gain curve as ducking, so both stack cleanly.
- [x] **Auto duck line** — `src/lib/duckLine.ts` turns the speech envelope into
      a music volume line (relative threshold, attack 0.18 s, release 0.35 s,
      at most 32 points — 13 cases); the same auto ducking maths as the mixer,
      but as hand-editable automation.
- [x] **Trim-safe automation** — `trimVolumeKeys` re-bases a drawn line onto the
      shortened clip, pins the new edges to the level that was there and drops
      the points that were trimmed off (10 cases); `splitAtPlayhead` already
      re-bases both halves.
- [x] **Export a portion** — `src/lib/exportRange.ts` slices the timeline to an
      in/out range (source times via the speed map, automation re-based, first
      clip's transition dropped) and moves captions, music, overlays and
      adjustment layers to the new zero (21 cases). The edit stays untouched.
- [x] **In / out marks** — `i`, `o` and `shift+x` (remappable like every other
      shortcut) set and clear the export range, which is shaded on the ruler and
      shared by the export dialog through `exportStore`.
- [x] **Track locks** — per-track locks stored with the project (V / A / T in the
      timeline toolbar); the store refuses trims, rolls, moves, splits and
      deletes while a track is locked, so shortcuts cannot sneak past it.
- [x] **Refusal toast** — `uiStore.notify` shows a short bilingual message
      bottom-centre (a shared `Notice` component) whenever a locked track turns
      an edit down, so a shortcut never fails without an explanation.
- [x] **Platform presets** — six shapes with the size and frame rate each
      platform expects (10 cases); picking one sets the project aspect too, so
      the preview shows the frame the export will have.
- [x] **Fit to a length** — `src/lib/fitDuration.ts` works out one speed factor
      for the picked clips (0.25× – 4×, whole timeline or a selection) and keeps
      speed ramps proportional (15 cases); the panel offers 15 / 30 / 60 / 90 s.
- [x] **Active preset** — the export dialog highlights the platform preset that
      matches the current aspect and size.
- [x] **Range for audio exports** — `renderProjectAudio` takes the same in/out
      range, so the WAV export and both stems match a range video export.
- [x] **Any target length** — the fit panel also takes a typed length next to
      the 15 / 30 / 60 / 90 s chips.
- [x] **Project check** — `src/lib/health.ts` compares the clips an edit needs
      with the media actually in the browser and counts leftovers (8 cases); the
      panel also offers the existing garbage collection, so space can be
      reclaimed without guessing.
- [x] **Offline placeholders** — a project opened in a browser that lacks its
      media no longer loses the cut: `applyRecord` (and the `.cutroom.json`
      import) keep each clip as an offline placeholder with its real name,
      length and place on the timeline, the preview shows "media offline", and
      export refuses with a clear message instead of writing black frames.
- [x] **Relink lost media** — `src/lib/relink.ts` checks a newly picked file
      against the lost slot (kind, readable metadata, real length, frame shape)
      and decides exactly what the edit has to give up: a shorter file trims or
      drops only the cuts it no longer covers, in the same undo step (44 cases).
      Project check lists every lost file with a 🔗 button, a single picker
      writes the blob back under the same id, and "relink all by name" matches a
      whole folder of files in one go.
- [x] **Linked sequences** — an inserted run is tagged with the project it came
      from (`Segment.seqFrom`), so `refreshSequence` can read that project again
      and swap the run back in where it stands, as one undo step. `seqGroups`
      and `replaceRun` in `src/lib/sequenceLink.ts` place the new run, and
      `pruneClips` drops media that only served the old run (27 cases). The
      media is still reused by key, so refreshing costs no extra storage, and
      the panel marks linked runs with ⛓ and refreshes them with ⟳.
- [x] **Speed up pauses** — the silent-gap analysis moved to
      `src/lib/silenceRuns.ts` (shared with auto cut silence, so both agree on
      what a gap is) and `src/lib/pauseRamp.ts` turns those gaps into speed keys:
      flat at the speech speed, a short step up to 2× / 3× / 4× inside each pause
      and back again (33 cases). The clip is never split, so looks, transitions,
      volume lines and xf keys all stay; one `speedRamps` action writes every
      clip in a single undo step, and clips with an authored ramp are left alone.
- [x] **Target file size** — `src/lib/exportSize.ts` turns a size cap into a
      bitrate (audio included, container overhead taken off) and judges the
      result in bits per pixel per frame, so a 16 MB cap on a ten-minute cut is
      refused with the resolution that would fit instead of quietly rendering a
      blurred file (28 cases). The dialog offers 8 / 16 / 25 / 50 MB, shows the
      bitrate it settled on, and applies a suggested smaller side in one tap.
- [x] **Punch every cut** — `src/lib/punchPlan.ts` zooms each new shot (normal
      → tight → normal, or every shot tightening) and settles in 0.18 s, keeping
      the user's base scale, pan and rotation and never touching a shot that
      already has a camera move (24 cases). One `applyXfPlan` action writes every
      cut in a single undo step, and the panel offers 6 / 10 / 16 %.
- [x] **Mirror a clip** — `Segment.flipX` plus `xfScale` / `cssFlip` in
      `src/lib/xform.ts`, so the preview transform and the exported frame take
      the same sign and a mirror can never differ between the two (10 cases).
      `toggleFlip` is one undo step and refuses while the picture track is
      locked; the button sits with the transform sliders.
- [x] **Auto B-roll** — `src/lib/broll.ts` places cutaways on the pauses of a
      talking video: gaps merged and de-duplicated, already-covered moments left
      alone, each run capped by the longer of the pause and the media itself, the
      asset rotation skipping clips that are too short and every item full-frame,
      silent and on the base overlay row (36 cases). The engine reuses the spare
      media — overlay assets nobody used plus library clips the timeline does not
      touch, which become overlay assets sharing the clip id so no file is ever
      copied — and it all lands as one undo step.
- [x] **Custom bezier easing** — `Bezier` / `bezierEase` / `easeWith` /
      `normalizeCurve` in `src/lib/easing.ts` give every camera and layer
      keyframe a real cubic-bezier (Newton solve with a bisection fallback,
      clamped control points, overshoot allowed), and `resolveXf` /
      `resolveOverlay` now share one entry point, so the preview and the export
      follow the identical curve (32 cases). The keyframe row offers four
      presets plus the four numbers, the last keyframe's curve selector is
      disabled because nothing follows it, and the curve always wins over the
      named easing.
