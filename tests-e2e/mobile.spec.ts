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
  const out = join(dir, "mobile-test.mp4");
  execSync(
    `ffmpeg -y -loglevel error -f lavfi -i testsrc=size=640x360:rate=30 -f lavfi -i sine=frequency=440:duration=10 -t 10 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest "${out}"`,
    { stdio: "pipe" }
  );
  return out;
}

async function importVideo(page: Page, fixture: string) {
  // Single hidden <input type=file> shared by all mobile import entry points.
  await page.locator('input[type=file]').first().setInputFiles(fixture);
  await expect(page.getByRole("button", { name: "smoke-test.mp4" })).toBeVisible({
    timeout: 10_000,
  });
}

async function assertNoHorizontalOverflow(page: Page) {
  const innerWidth = page.viewportSize()!.width;
  // document.documentElement.scrollWidth <= innerWidth
  await expect(
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  ).toBe(true);
  // document.body.getBoundingClientRect().width <= innerWidth
  await expect(
    page.evaluate(
      () => document.body.getBoundingClientRect().width <= window.innerWidth
    )
  ).toBe(true);
  // Every direct child of the root has getBoundingClientRect().right <= innerWidth
  await expect(
    page.evaluate(() => {
      const root = document.querySelector(
        'div[class*="grid-rows-[48px_minmax(0,1fr)_200px_auto]"]'
      )!;
      return Array.from(root.children).every(
        (c) => c.getBoundingClientRect().right <= window.innerWidth
      );
    })
  ).toBe(true);
}

test.describe("Cutroom mobile editor (390x844)", () => {
  let dir: string;
  let fixture: string;

  test.beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "cutroom-mobile-e2e-"));
    if (hasFfmpeg()) fixture = generateFixtureVideo(dir);
  });

  test.afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("opens the editor with an import placeholder", async ({ page }) => {
    await page.goto("/editor");
    await assertNoHorizontalOverflow(page);

    // Mobile top bar: close (X), resolution dropdown, Export.
    await expect(page.getByRole("button", { name: "Close", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Export" })).toBeVisible();
    // Empty state shows an import prompt with a big + button.
    await expect(page.getByRole("button", { name: "Import video", exact: true })).toBeVisible();
  });

  test("imports a video, shows the preview, and splits the clip", async ({
    page,
  }) => {
    test.skip(!hasFfmpeg(), "ffmpeg not available");

    await page.goto("/editor");
    await importVideo(page, fixture);
    await assertNoHorizontalOverflow(page);

    // Preview canvas should be visible and at least 40% of screen height (>250px at 844px).
    const preview = page.locator("video").first();
    await expect(preview).toBeVisible();
    await expect
      .poll(() => preview.boundingBox(), { timeout: 10_000 })
      .toMatchObject({ height: expect.anything() });
    const box = await preview.boundingBox();
    expect(box?.height).toBeGreaterThan(250);

    // Tap the clip on the timeline to select it.
    // The clip name text appears on the timeline strip.
    await expect(page.getByText("mobile-test.mp4").first()).toBeVisible();
    await page.getByText("mobile-test.mp4").first().click();

    // Clip toolbar should show Split, Volume, Speed, Delete.
    await expect(page.getByRole("button", { name: "Split", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Volume", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Speed", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete", exact: true })).toBeVisible();

    // Tap Split and assert two clips appear.
    await page.getByRole("button", { name: "Split", exact: true }).click();
    await expect(page.getByText("mobile-test.mp4")).toHaveCount(2);
  });
});
