import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test.use({ viewport: { width: 390, height: 844 } });

test("mobile terminal avoids horizontal overflow and keeps nav accessible", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const api = await installMockApi(page);
  await page.goto("/");
  await expect(page.locator("canvas").first()).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(2);

  const mobileNav = page.locator('[data-shell-chrome="mobile-nav"]');
  await expect(mobileNav).toBeVisible();
  await expect(mobileNav.locator("a").first()).toBeVisible();

  await page.keyboard.press("Escape");
  expect(api.unmocked).toEqual([]);
  expect(errors).toEqual([]);
  api.close();
});
