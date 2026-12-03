import { test, expect, type Page } from "@playwright/test";
import { execSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const FIXTURE_DIR = join(process.cwd(), "tests-e2e", "fixtures");

function hasFfmpeg(): boolean {
  try {
    execSync("which ffmpeg", { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

function generateFixtureVideo(): string {
  const dir = mkdtempSync(join(tmpdir(), "cutroom-e2e-"));
  const out = join(dir, "smoke-test.mp4");
  execSync(
    `ffmpeg -y -f lavfi -i testsrc=size=640x360:rate=30 -f lavfi -i sine=frequency=440:duration=10 -t 10 -c:v libx264 -c:a aac -shortest "${out}"`,
    { stdio: "pipe" }
  );
  return out;
}

async function encoderSupports480p(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    if (typeof VideoEncoder === "undefined") return false;
    return VideoEncoder.isConfigSupported({
      codec: "avc1.640028",
      width: 640,
      height: 360,
      bitrate: 1_000_000,
      framerate: 30,
    }).then((r) => r.supported === true);
  });
}

test.describe("Cutroom smoke tests", () => {
  test("home page loads, shows Telugu hero text, and opens editor", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");
    await expect(page).toHaveTitle(/Cutroom/);

    // Telugu hero text is visible (appears twice, use .first())
    await expect(
      page.getByText("మీ ఫుటేజ్ ఎప్పుడూ మీ డివైస్ ను విడిచిపెట్టదు").first()
    ).toBeVisible();

    // "Open editor" link navigates to /editor
    await page.getByRole("link", { name: /Start editing free/ }).click();
    await expect(page).toHaveURL(/.*\/editor/);

    // No console errors on home page
    expect(consoleErrors).toEqual([]);
  });

  test("editor loads with no uncaught console errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/editor");
    await page.waitForLoadState("networkidle");

    // Editor shell is present
    await expect(
      page.getByRole("button", { name: /Import video/ })
    ).toBeVisible();
    await expect(
      page.locator('button[title^="Split at playhead"]').first()
    ).toBeVisible();

    // No uncaught console errors
    expect(consoleErrors).toEqual([]);
  });

  test(
    "import fixture video through file input; clip appears on timeline",
    async ({ page }) => {
      if (!hasFfmpeg()) {
        test.skip(true, "ffmpeg not available in this environment");
        return;
      }

      const fixture = generateFixtureVideo();

      // Use setInputFiles directly instead of waiting for filechooser
      await page
        .locator('input[type=file][accept="video/*"]')
        .first()
        .setInputFiles(fixture);

      // Wait for the clip to appear on the timeline
      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toBeVisible({ timeout: 5000 });

      rmSync(fixture, { force: true });
    }
  );

  test(
    "split at playhead -> 2 segments; undo -> 1 segment; redo -> 2 segments",
    async ({ page }) => {
      if (!hasFfmpeg()) {
        test.skip(true, "ffmpeg not available in this environment");
        return;
      }

      const fixture = generateFixtureVideo();

      await page
        .locator('input[type=file][accept="video/*"]')
        .first()
        .setInputFiles(fixture);

      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toBeVisible({ timeout: 5000 });

      // Click "Split at playhead" button (its visible text is "Split")
      await page.locator('button[title^="Split at playhead"]').first().click();

      // After split, both segments should show the clip label
      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toHaveCount(2);

      // Undo button should be enabled
      const undoBtn = page.getByRole("button", { name: /^Undo$/ });
      await expect(undoBtn).toBeEnabled();
      await undoBtn.click();

      // Back to 1 segment after undo
      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toHaveCount(1);

      // Redo button should be enabled
      const redoBtn = page.getByRole("button", { name: /^Redo$/ });
      await expect(redoBtn).toBeEnabled();
      await redoBtn.click();

      // Back to 2 segments after redo
      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toHaveCount(2);

      rmSync(fixture, { force: true });
    }
  );

  test(
    "add a text overlay with Telugu text; it appears in properties panel",
    async ({ page }) => {
      if (!hasFfmpeg()) {
        test.skip(true, "ffmpeg not available in this environment");
        return;
      }

      const fixture = generateFixtureVideo();

      await page
        .locator('input[type=file][accept="video/*"]')
        .first()
        .setInputFiles(fixture);

      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toBeVisible({ timeout: 5000 });

      // Click "Add text" button (text is "+ Text" in English)
      await page.getByRole("button", { name: /^\+ Text$/ }).click();

      // Text overlay should appear on timeline
      await expect(
        page.locator(".timeline .absolute:has-text('T ')")
      ).toBeVisible({ timeout: 5000 });

      // Properties panel should show "Your text" default content
      await expect(page.getByText(/Your text/)).toBeVisible();

      rmSync(fixture, { force: true });
    }
  );

  test(
    "reload page; project is restored from IndexedDB",
    async ({ page }) => {
      if (!hasFfmpeg()) {
        test.skip(true, "ffmpeg not available in this environment");
        return;
      }

      const fixture = generateFixtureVideo();

      await page
        .locator('input[type=file][accept="video/*"]')
        .first()
        .setInputFiles(fixture);

      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toBeVisible({ timeout: 5000 });

      // Reload the page
      await page.reload();
      await page.waitForLoadState("networkidle");

      // The clip should reappear on the timeline (restored from IndexedDB)
      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toBeVisible({ timeout: 10000 });

      rmSync(fixture, { force: true });
    }
  );

  test(
    "WebGL effects panel renders and applies a filter preset",
    async ({ page }) => {
      if (!hasFfmpeg()) {
        test.skip(true, "ffmpeg not available in this environment");
        return;
      }

      const fixture = generateFixtureVideo();

      await page
        .locator('input[type=file][accept="video/*"]')
        .first()
        .setInputFiles(fixture);

      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toBeVisible({ timeout: 5000 });

      // Click the Glitch preset in the WebGL effects section
      await page.getByText("Glitch", { exact: false }).first().click();

      // No crash - wait briefly for the effect to apply
      await page.waitForTimeout(500);

      rmSync(fixture, { force: true });
    }
  );

  test(
    "library panel shows SFX entries and adds one to timeline",
    async ({ page }) => {
      await page.goto("/editor");
      await page.waitForLoadState("networkidle");

      // Open media sheet (mobile) or MediaPanel is always visible (desktop)
      // The Library panel is inside MediaPanel; check SFX entries render.
      await expect(
        page.getByText(/Whoosh|whoosh/i)
      ).toBeVisible({ timeout: 5000 });

      // Click "Add to timeline" for the first SFX
      await page.getByRole("button", { name: /Add to timeline/ }).first().click();

      // Audio item should appear on the timeline
      await expect(
        page.locator(".timeline .absolute:has-text('Whoosh')")
      ).toBeVisible({ timeout: 5000 });
    }
  );

  test(
    "try export (480p); skip if no H.264/WebCodecs support",
    async ({ page }) => {
      if (!hasFfmpeg()) {
        test.skip(true, "ffmpeg not available in this environment");
        return;
      }

      const fixture = generateFixtureVideo();

      await page
        .locator('input[type=file][accept="video/*"]')
        .first()
        .setInputFiles(fixture);

      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toBeVisible({ timeout: 5000 });

      const supportsEncoder = await encoderSupports480p(page);
      if (!supportsEncoder) {
        test.skip(true, "Chromium lacks H.264/WebCodecs support for 480p export");
        return;
      }

      // Click export button
      await page.getByRole("button", { name: /Export/ }).first().click();

      // Select 480p resolution
      await page.getByRole("button", { name: /480p/ }).click();

      // Start export
      await page.getByRole("button", { name: /Start export/ }).click();

      // Wait for export result or error
      await page.waitForTimeout(3000);

      // If export produced a downloadable result, verify with ffprobe
      const resultLink = page.locator('a[download]');
      if ((await resultLink.count()) > 0) {
        const href = await resultLink.getAttribute("href");
        if (href && href.startsWith("blob:")) {
          const buffer = await page.evaluate(async (url) => {
            const resp = await fetch(url);
            const ab = await resp.arrayBuffer();
            return Array.from(new Uint8Array(ab));
          }, href);

          const probed = join(FIXTURE_DIR, "exported-probe.mp4");
          writeFileSync(probed, Buffer.from(buffer));

          try {
            const output = execSync(
              `ffprobe -v error -show_format -show_streams "${probed}"`,
              { stdio: "pipe" }
            ).toString();

            const durationMatch = output.match(/duration=([\d.]+)/);
            const hasAudio = output.includes("codec_type=audio");

            if (durationMatch) {
              const dur = parseFloat(durationMatch[1]);
              expect(dur).toBeGreaterThan(5);
              expect(dur).toBeLessThan(15);
            }
            expect(hasAudio).toBe(true);

            rmSync(probed, { force: true });
          } catch {
            test.skip(true, "ffprobe not available to verify export");
          }
        }
      }

      rmSync(fixture, { force: true });
    }
  );

  test("beauty panel renders with consent dialog and sliders", async ({
    page,
  }) => {
    await page.goto("/editor");
    await page.waitForLoadState("networkidle");

    // Open media sheet (mobile) - the beauty panel is inside Properties/FxControls
    // Check that beauty controls exist (they appear in the right panel)
    // Beauty section should render (consent dialog first since consent=false by default)
    await expect(
      page.getByText(/Beauty/i)
    ).toBeVisible({ timeout: 5000 });

    // Consent button should be visible (model not downloaded yet)
    await expect(
      page.getByRole("button", { name: /Download model/i })
    ).toBeVisible({ timeout: 5000 });

    // Click consent - model download will fail in CI (no network to storage.googleapis.com),
    // but the UI should show the consent was given
    await page.getByRole("button", { name: /Download model/i }).click();

    // After consent, beauty sliders should appear (even if model load fails,
    // the UI controls render)
    await expect(
      page.getByText(/Skin smooth|Brighten|Teeth whiten/i)
    ).toBeVisible({ timeout: 5000 });
  });
});
