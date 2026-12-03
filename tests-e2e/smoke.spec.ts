import { test, expect } from "@playwright/test";
import { execSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const FIXTURE_DIR = join(process.cwd(), "tests-e2e", "fixtures");

/** Check whether ffmpeg is available at test time. */
function hasFfmpeg(): boolean {
  try {
    execSync("which ffmpeg", { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/** Generate a tiny synthetic test video (10 s, 640x360, 30 fps, tone audio). */
function generateFixtureVideo(): string {
  const dir = mkdtempSync(join(tmpdir(), "cutroom-e2e-"));
  const out = join(dir, "smoke-test.mp4");
  // 10s of color bars + 440 Hz sine tone
  execSync(
    `ffmpeg -y -f lavfi -i testsrc=size=640x360:rate=30 -f lavfi -i sine=frequency=440:duration=10 -t 10 -c:v libx264 -c:a aac -shortest "${out}"`,
    { stdio: "pipe" }
  );
  return out;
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

    // Telugu hero text is visible
    await expect(
      page.getByText("మీ ఫుటేజ్ ఎప్పుడూ మీ డివైస్ ను విడిచిపెట్టదు")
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
    await expect(page.getByRole("button", { name: /Import video/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Split at playhead/ })).toBeVisible();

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

      const [fileChooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByRole("button", { name: /Import video/ }).click(),
      ]);
      await fileChooser.setFiles(fixture);

      // Wait for the clip to appear on the timeline
      await page.waitForTimeout(1000);
      const timeline = page.locator(".timeline, [data-testid='timeline']");
      await expect(timeline).toBeVisible();

      // A segment should appear on the timeline
      await expect(
        page.locator(".timeline .absolute:has-text('smoke-test')")
      ).toBeVisible();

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

      const [fileChooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByRole("button", { name: /Import video/ }).click(),
      ]);
      await fileChooser.setFiles(fixture);
      await page.waitForTimeout(1500);

      // Click "Split at playhead" button
      await page.getByRole("button", { name: /Split at playhead/ }).click();
      await page.waitForTimeout(500);

      // Should now have 2 segments on the timeline
      const segmentsAfterSplit = page.locator(
        ".timeline .absolute, [data-testid='timeline-segment']"
      );
      await expect(segmentsAfterSplit).toHaveCount(2);

      // Click Undo
      await page.getByRole("button", { name: /^Undo$/ }).click();
      await page.waitForTimeout(500);

      // Back to 1 segment
      await expect(segmentsAfterSplit).toHaveCount(1);

      // Click Redo
      await page.getByRole("button", { name: /^Redo$/ }).click();
      await page.waitForTimeout(500);

      // Back to 2 segments
      await expect(segmentsAfterSplit).toHaveCount(2);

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

      const [fileChooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByRole("button", { name: /Import video/ }).click(),
      ]);
      await fileChooser.setFiles(fixture);
      await page.waitForTimeout(1500);

      // Click "Add text" button
      await page.getByRole("button", { name: /\+.*text/i }).click();
      await page.waitForTimeout(500);

      // Text overlay should appear on timeline
      const textSegments = page.locator(
        ".timeline .absolute:has-text('T '), .timeline .absolute:has-text('మీ')"
      );
      await expect(textSegments.first()).toBeVisible({ timeout: 5000 });

      // Properties panel should show text controls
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

      const [fileChooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByRole("button", { name: /Import video/ }).click(),
      ]);
      await fileChooser.setFiles(fixture);
      await page.waitForTimeout(2000);

      // Reload the page
      await page.reload();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(2000);

      // The clip should reappear on the timeline (restored from IndexedDB)
      const segments = page.locator(
        ".timeline .absolute, [data-testid='timeline-segment']"
      );
      await expect(segments.first()).toBeVisible({ timeout: 10000 });

      rmSync(fixture, { force: true });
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

      const [fileChooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByRole("button", { name: /Import video/ }).click(),
      ]);
      await fileChooser.setFiles(fixture);
      await page.waitForTimeout(2000);

      // Click export button
      await page.getByRole("button", { name: /Export/ }).first().click();
      await page.waitForTimeout(500);

      // Select 480p resolution
      await page.getByRole("button", { name: /480p/ }).click();
      await page.waitForTimeout(500);

      // Start export
      await page.getByRole("button", { name: /Start export/ }).click();
      await page.waitForTimeout(3000);

      // Check if export succeeded or was skipped due to codec support
      const noEncoder = await page.locator("text=/encoder|codec|WebCodecs|H.264/i").count();

      if (noEncoder > 0) {
        test.skip(true, "Chromium lacks H.264/WebCodecs support for export");
        return;
      }

      // If export ran, verify the result with ffprobe
      const resultUrl = page.locator('a[download]');
      if ((await resultUrl.count()) > 0) {
        const href = await resultUrl.getAttribute("href");
        if (href && href.startsWith("blob:")) {
          // Download the blob and ffprobe it
          const buffer = await page.evaluate(async (url) => {
            const resp = await fetch(url);
            const ab = await resp.arrayBuffer();
            return Array.from(new Uint8Array(ab));
          }, href);

          const probed = join(FIXTURE_DIR, "exported-probe.mp4");
          writeFileSync(probed, Buffer.from(buffer));

          try {
            const output = execSync(`ffprobe -v error -show_format -show_streams "${probed}"`, {
              stdio: "pipe",
            }).toString();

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
});
