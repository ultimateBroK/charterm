import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

const STORAGE_KEY = "aurora:drawings:v1:XAUUSD";

test("drawings persist across reload via localStorage and undo cleanly", async ({ page }) => {
  const api = await installMockApi(page);
  await page.goto("/");
  await expect(page.locator("canvas").first()).toBeVisible();

  const initialStored = await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY);
  expect(initialStored).toBeNull();

  const drawingToggle = page.getByRole("button", {
    name: /Công cụ vẽ biểu đồ|Chart drawing tools/i,
  });
  await expect(drawingToggle).toBeVisible();
  await drawingToggle.click();

  const leftRail = page.getByTestId("drawing-left-rail");
  await expect(leftRail).toBeVisible();

  await page.getByTestId("drawing-group-lines").hover();
  await page.getByTestId("drawing-group-expand-lines").click();
  await expect(page.getByTestId("drawing-flyout-lines")).toBeVisible();
  await page.getByTestId("drawing-flyout-tool-horizontal").click();

  const canvas = page.locator("canvas").first();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.click(box!.x + box!.width * 0.4, box!.y + box!.height * 0.45);

  await expect
    .poll(() =>
      page.evaluate((k) => {
        const raw = localStorage.getItem(k);
        return raw ? (JSON.parse(raw) as Array<{ id: string; type: string }>) : [];
      }, STORAGE_KEY),
    )
    .toHaveLength(1);

  const created = await page.evaluate((k) => {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as Array<{ id: string; type: string }>) : [];
  }, STORAGE_KEY);
  expect(created[0]?.type).toBe("horizontal");
  const createdId = created[0]?.id;
  expect(createdId).toBeTruthy();

  const objectManagerBtn = page.getByTestId("drawing-object-manager-btn");
  await expect(objectManagerBtn).toHaveAttribute("aria-label", /\(1\)/);

  const undoBtn = page.getByRole("button", { name: /Hoàn tác|Undo/i });
  await expect(undoBtn).toBeEnabled();
  await undoBtn.click();
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY))
    .toBeNull();
  await expect(objectManagerBtn).toHaveAttribute("aria-label", /\(0\)/);

  const redoBtn = page.getByRole("button", { name: /Làm lại|Redo/i });
  await expect(redoBtn).toBeEnabled();
  await redoBtn.click();
  await expect
    .poll(() =>
      page.evaluate((k) => {
        const raw = localStorage.getItem(k);
        return raw ? (JSON.parse(raw) as Array<{ id: string; type: string }>) : [];
      }, STORAGE_KEY),
    )
    .toHaveLength(1);
  await expect(objectManagerBtn).toHaveAttribute("aria-label", /\(1\)/);

  await page.reload();
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect(leftRail).toBeVisible();

  const afterReload = await page.evaluate((k) => {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as Array<{ id: string; type: string }>) : [];
  }, STORAGE_KEY);
  expect(afterReload).toHaveLength(1);
  expect(afterReload[0]?.id).toBe(createdId);
  await expect(objectManagerBtn).toHaveAttribute("aria-label", /\(1\)/);

  expect(api.unmocked).toEqual([]);
});
