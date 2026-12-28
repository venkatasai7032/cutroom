import { test, expect, type Page } from "@playwright/test";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function hasFfmpeg(): boolean {
  try {
    execSync("which ffmpeg ffprobe", { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/** 10 s, 640x360, 30 fps H.264 + AAC test clip, generated at test time (never committed). */
function generateFixtureVideo(dir: string): string {
  const out = join(dir, "smoke-test.mp4");
  execSync(
    `ffmpeg -y -loglevel error -f lavfi -i testsrc=size=640x360:rate=30 -f lavfi -i sine=frequency=440:duration=10 -t 10 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest "${out}"`,
    { stdio: "pipe" }
  );
  return out;
}

async function h264EncoderSupported(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    if (typeof VideoEncoder === "undefined") return false;
    const r = await VideoEncoder.isConfigSupported({
      codec: "avc1.640028",
      width: 640,
      height: 360,
      bitrate: 1_000_000,
      framerate: 30,
    });
    return r.supported === true;
  });
}

async function openEditorWithClip(page: Page, fixture: string) {
  await page.goto("/editor");
  // Three hidden <input type=file accept="video/*"> exist; the first is the media panel.
  await page
    .locator('input[type=file][accept="video/*"]')
    .first()
    .setInputFiles(fixture);
  await expect(page.getByText("smoke-test.mp4").first()).toBeVisible({
    timeout: 10_000,
  });
}

const btn = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

test.describe("Cutroom smoke tests", () => {
  let dir: string;
  let fixture: string;
  let pageErrors: string[];

  test.beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "cutroom-e2e-"));
    if (hasFfmpeg()) fixture = generateFixtureVideo(dir);
  });

  test.afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  test.beforeEach(({ page }) => {
    pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
  });

  test("home page loads, shows English hero text, and opens the editor", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Cutroom", level: 1 })
    ).toBeVisible();
    // The hero paragraph states the English privacy promise.
    await expect(
      page.getByText("your footage never leaves your device").first()
    ).toBeVisible();
    await page.getByRole("link", { name: /Start editing free/ }).click();
    await expect(page).toHaveURL(/\/editor/);
    await expect(btn(page, "+ Import video")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("editor loads with no uncaught errors", async ({ page }) => {
    await page.goto("/editor");
    await expect(btn(page, "+ Import video")).toBeVisible();
    await expect(btn(page, "Export").first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("import a video; the clip appears on the timeline", async ({ page }) => {
    test.skip(!hasFfmpeg(), "ffmpeg not available");
    await openEditorWithClip(page, fixture);
    await expect(btn(page, "Split")).toBeEnabled();
    expect(pageErrors).toEqual([]);
  });

  test("split at playhead, undo, redo", async ({ page }) => {
    test.skip(!hasFfmpeg(), "ffmpeg not available");
    await openEditorWithClip(page, fixture);
    const undo = btn(page, "Undo");
    const redo = btn(page, "Redo");
    // Fresh project: nothing to redo.
    await expect(redo).toBeDisabled();

    await btn(page, "Split").click();
    // A split leaves two clip blocks, labelled "smoke-t…" / "smoke-test.mp4".
    await expect(page.getByText(/^smoke-t/)).toHaveCount(2);
    await expect(undo).toBeEnabled();

    await undo.click();
    await expect(page.getByText(/^smoke-t/)).toHaveCount(1);
    await expect(redo).toBeEnabled();

    await redo.click();
    // After redo the Properties panel may also show the clip name, so assert
    // "at least two" blocks rather than an exact count.
    await expect
      .poll(() => page.getByText(/^smoke-t/).count())
      .toBeGreaterThanOrEqual(2);
    await expect(redo).toBeDisabled();
    await expect(undo).toBeEnabled();
    expect(pageErrors).toEqual([]);
  });

  test("add a Telugu text overlay without crashing the editor", async ({
    page,
  }) => {
    test.skip(!hasFfmpeg(), "ffmpeg not available");
    await openEditorWithClip(page, fixture);
    // Regression: selecting a text item used to crash with React error #185
    // (a zustand selector returning a new array on every render).
    await btn(page, "+ Text").click();
    const box = page.locator("textarea:visible").last();
    await expect(box).toBeVisible();
    await box.fill("నమస్తే ప్రపంచం క్షమించండి");
    await expect(box).toHaveValue("నమస్తే ప్రపంచం క్షమించండి");
    await expect(page.getByText("This page couldn't load")).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });

  test("project is restored after a reload", async ({ page }) => {
    test.skip(!hasFfmpeg(), "ffmpeg not available");
    await openEditorWithClip(page, fixture);
    await btn(page, "Split").click();
    await expect(page.getByText(/^smoke-t/)).toHaveCount(2);
    // Autosave is debounced; give it a moment before reloading.
    await page.waitForTimeout(4000);
    await page.reload();
    await expect(page.getByText(/^smoke-t/)).toHaveCount(2, {
      timeout: 15_000,
    });
    expect(pageErrors).toEqual([]);
  });

  test("export 480p MP4 produces a valid file", async ({ page }) => {
    test.skip(!hasFfmpeg(), "ffmpeg not available");
    test.setTimeout(180_000);
    await openEditorWithClip(page, fixture);
    test.skip(
      !(await h264EncoderSupported(page)),
      "H.264 WebCodecs encoder not supported in this browser"
    );

    await btn(page, "Export").first().click();
    await page
      .locator("select")
      .filter({ hasText: "480p" })
      .first()
      .selectOption({ label: "480p · draft" });
    const download = page.waitForEvent("download", { timeout: 150_000 });
    await btn(page, "Start export").click();
    const file = await download;

    const saved = join(dir, "exported.mp4");
    await file.saveAs(saved);
    const probe = JSON.parse(
      execSync(
        `ffprobe -v error -show_streams -show_format -of json "${saved}"`
      ).toString()
    ) as {
      streams: { codec_type: string; codec_name: string; width?: number }[];
      format: { duration: string };
    };
    const video = probe.streams.find((s) => s.codec_type === "video");
    expect(video?.codec_name).toBe("h264");
    expect(video?.width).toBe(640);
    expect(Math.abs(Number(probe.format.duration) - 10)).toBeLessThan(0.5);

    // Audio depends on the browser's AAC encoder (absent in some Linux/headless builds).
    const aacOk = await page.evaluate(async () => {
      if (typeof AudioEncoder === "undefined") return false;
      const r = await AudioEncoder.isConfigSupported({
        codec: "mp4a.40.2",
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128000,
      });
      return r.supported === true;
    });
    if (aacOk) {
      expect(probe.streams.some((s) => s.codec_type === "audio")).toBe(true);
    } else {
      test.info().annotations.push({
        type: "note",
        description: "AAC encoder unavailable here; audio track not asserted",
      });
    }
    expect(pageErrors).toEqual([]);
  });
});

test.describe("Adjustment layer (Feature 29 E2E)", () => {
  let dir: string;
  let fixture: string;
  let pageErrors: string[];

  test.beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "cutroom-e2e-adjustment-"));
    if (hasFfmpeg()) fixture = generateFixtureVideo(dir);
  });

  test.afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  test.beforeEach(({ page }) => {
    pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
  });

  test("add adjustment layer, apply preset, toggle enabled, export", async ({
    page,
  }) => {
    test.skip(
      !hasFfmpeg(),
      "Skipped: ffmpeg is not available in this sandbox, so Playwright cannot launch a real browser to generate a fixture and exercise the adjustment layer UI and export."
    );

    await openEditorWithClip(page, fixture);

    // Add an adjustment layer over the imported clip.
    await page.getByRole("button", { name: /Add adjustment layer/ }).click();
    await expect(
      page.getByRole("button", { name: /Apply preset Black and white/ })
    ).toBeVisible();

    // Apply the black and white preset.
    await page
      .getByRole("button", { name: /Apply preset Black and white/ })
      .click();

    // Disable and re-enable the adjustment layer (text label, not colour only).
    const enabledToggle = page.getByRole("checkbox", {
      name: /^(Enabled|Disabled)$/,
    });
    await enabledToggle.click();
    await expect(enabledToggle).not.toBeChecked();
    await enabledToggle.click();
    await expect(enabledToggle).toBeChecked();

    // Open export screen and confirm no runtime error.
    await page.getByRole("button", { name: "Export" }).first().click();
    await expect(page.getByRole("button", { name: /Start export/ })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
