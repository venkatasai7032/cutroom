/**
 * Built-in sticker pack — hand-authored SVG badges, inlined as data URIs.
 * Fully offline, no downloads, crisp at any size. CapCut-style pop captions
 * for thumbnails and reaction moments.
 */

export type Sticker = { id: string; label: string; svg: string };

const badge = (bg: string, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="4" stdDeviation="5" flood-opacity="0.45"/></filter></defs><g filter="url(#s)">${bg}</g>${body}</svg>`;

const burst = (fill: string) =>
  `<polygon fill="${fill}" stroke="#111111" stroke-width="6" stroke-linejoin="round" points="128,6 152,38 190,24 200,62 240,72 226,110 252,136 226,162 240,200 200,210 190,248 152,234 128,266 104,234 66,248 56,210 16,200 30,162 4,136 30,110 16,72 56,62 66,24 104,38"/>`;

const circle = (fill: string) =>
  `<circle cx="128" cy="128" r="112" fill="${fill}" stroke="#111111" stroke-width="8"/>`;

const pill = (fill: string, w = 232, h = 96, y = 80) =>
  `<rect x="${(256 - w) / 2}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" stroke="#111111" stroke-width="8"/>`;

const emoji = (e: string, size = 92, y = 118) =>
  `<text x="128" y="${y}" font-size="${size}" text-anchor="middle" dominant-baseline="middle">${e}</text>`;

const word = (t: string, y: number, size = 40, fill = "#ffffff") =>
  `<text x="128" y="${y}" font-size="${size}" font-weight="900" font-family="Impact, Arial Black, sans-serif" fill="${fill}" stroke="#111111" stroke-width="6" paint-order="stroke" text-anchor="middle">${t}</text>`;

export const STICKERS: Sticker[] = [
  { id: "wow", label: "WOW", svg: badge(burst("#facc15"), word("WOW", 140, 72)) },
  { id: "omg", label: "OMG", svg: badge(burst("#f472b6"), word("OMG", 140, 72)) },
  { id: "fire", label: "FIRE", svg: badge(burst("#fb923c"), emoji("🔥", 64, 108) + word("FIRE", 190, 40)) },
  { id: "hundred", label: "100", svg: badge(burst("#f87171"), emoji("💯", 64, 108) + word("100", 190, 40)) },
  { id: "lol", label: "LOL", svg: badge(circle("#4ade80"), emoji("😂", 80, 108) + word("LOL", 186, 36)) },
  { id: "noway", label: "NO WAY", svg: badge(circle("#c084fc"), emoji("😱", 80, 106) + word("NO WAY", 188, 34)) },
  { id: "like", label: "LIKE", svg: badge(circle("#60a5fa"), emoji("👍", 84, 110) + word("LIKE", 188, 36)) },
  { id: "love", label: "LOVE", svg: badge(circle("#fb7185"), emoji("❤️", 84, 112) + word("LOVE", 190, 34)) },
  { id: "hype", label: "HYPE", svg: badge(burst("#22d3ee"), emoji("✨", 64, 108) + word("HYPE", 190, 42)) },
  { id: "subscribe", label: "SUBSCRIBE", svg: badge(pill("#ef4444"), emoji("🔔", 34, 92) + word("SUBSCRIBE", 141, 34)) },
  { id: "action", label: "ACTION", svg: badge(pill("#111111", 200, 84, 86), emoji("🎬", 34, 97) + word("ACTION", 143, 34, "#fde047")) },
  { id: "arrow", label: "ARROW →", svg: badge(burst("#a3e635"), word("THIS ➜", 140, 56)) },
];

export const stickerUrl = (s: Sticker) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.svg)}`;
