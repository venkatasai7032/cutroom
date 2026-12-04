# Cutroom audio licenses

All sound effects in `public/audio/sfx/` are **CC0 / public domain**. They were
procedurally generated at build time by `scripts/gen-sfx.mjs` — no third-party
samples were used, no downloads are performed, and no network access is
required.

## Sound effects (bundled)

| File | Title | License | Source | Author |
|------|-------|---------|--------|--------|
| `public/audio/sfx/whoosh.wav` | Whoosh | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/pop.wav` | Pop | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/click.wav` | Click | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/ding.wav` | Ding | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/riser.wav` | Riser | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/swoosh.wav` | Swoosh | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/bass-drop.wav` | Bass Drop | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/notification.wav` | Notification | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/typing.wav` | Typing | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/applause.wav` | Applause | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/camera-shutter.wav` | Camera Shutter | CC0 | `scripts/gen-sfx.mjs` | Cutroom |
| `public/audio/sfx/glitch.wav` | Glitch | CC0 | `scripts/gen-sfx.mjs` | Cutroom |

## Music (not bundled)

`public/audio/library.json` ships with an empty `music` array. No music files
are downloaded, fabricated, or included by default. Users may add their own
music files; each added file must be CC0 or public domain, with a per-file
source + license entry recorded in `library.json` before it appears in the
library panel.

No stock footage downloads, AI avatars, text-to-video, or paid APIs are used
anywhere in the audio pipeline.
