import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "public", "models");
mkdirSync(OUT, { recursive: true });

const MODELS = [
  {
    url:
      "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    dest: join(OUT, "face_landmarker.task"),
  },
];

async function fetchFile(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
  console.log(`fetched ${dest} (${buf.length} bytes)`);
}

(async () => {
  for (const m of MODELS) {
    if (existsSync(m.dest)) {
      console.log(`skipping ${m.dest} (already exists)`);
      continue;
    }
    await fetchFile(m.url, m.dest);
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
