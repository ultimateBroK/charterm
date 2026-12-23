import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test.use({ viewport: { width: 390, height: 844 } });

test("mobile terminal toggles cockpit drawer with Escape and avoids horizontal overflow", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const api = await installMockApi(page);
  await page.goto("/");
  await expect(page.locator("canvas").first()).toBeVisible();

  const initialOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(initialOverflow).toBeLessThanOrEqual(2);

  const mobileNav = page.locator('[data-shell-chrome="mobile-nav"]');
  await expect(mobileNav).toBeVisible();
  await expect(mobileNav.locator("a").first()).toBeVisible();

  const cockpitTrigger = page.getByRole("button", {
    name: /Mở Thanh Ngữ Cảnh & Khiên Quỹ|Open Trading Cockpit/i,
  });
  await expect(cockpitTrigger).toBeVisible();
  await cockpitTrigger.click();

  const drawer = page.getByRole("dialog", {
    name: /Thanh Ngữ Cảnh Giao Dịch|Trading Cockpit/i,
  });
  await expect(drawer).toBeVisible();
  const openOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(openOverflow).toBeLessThanOrEqual(2);

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();

  const closedOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(closedOverflow).toBeLessThanOrEqual(2);

  expect(api.unmocked).toEqual([]);
  expect(errors).toEqual([]);
  api.close();
});
