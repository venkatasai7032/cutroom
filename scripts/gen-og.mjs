import sharp from "sharp";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WIDTH = 1200;
const HEIGHT = 630;
const DARK = "#0a0a0a";
const CYAN = "#22d3ee";
const WHITE = "#ffffff";

const svg = `
<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="${DARK}" />
  <text x="${WIDTH / 2}" y="${HEIGHT / 2 - 40}"
        font-family="Arial, sans-serif" font-size="72" font-weight="bold"
        fill="${CYAN}" text-anchor="middle">Cutroom</text>
  <text x="${WIDTH / 2}" y="${HEIGHT / 2 + 30}"
        font-family="Arial, sans-serif" font-size="28"
        fill="${WHITE}" text-anchor="middle" letter-spacing="0.5">
    Free video editor. Telugu, Hindi &amp; English captions.
  </text>
  <text x="${WIDTH / 2}" y="${HEIGHT / 2 + 66}"
        font-family="Arial, sans-serif" font-size="28"
        fill="${WHITE}" text-anchor="middle" letter-spacing="0.5">
    Private, on your device.
  </text>
</svg>
`;

mkdirSync(join(__dirname, "..", "public"), { recursive: true });
await sharp(Buffer.from(svg))
  .resize(WIDTH, HEIGHT)
  .png()
  .toFile(join(__dirname, "..", "public", "og.png"));

console.log("Generated public/og.png (1200x630)");
