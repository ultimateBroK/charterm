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

  // Open object manager and edit label, visibility, and lock on the horizontal line
  await objectManagerBtn.click();
  const manager = page.getByTestId("drawing-object-manager");
  await expect(manager).toBeVisible();

  await manager.getByRole("button", { name: /Ngang|Horizontal/i }).click();
  const editLabelBtn = page.getByRole("button", { name: /Sửa nhãn chữ|Edit label/i });
  await expect(editLabelBtn).toBeVisible();
  await editLabelBtn.click();
  const labelInput = page.getByPlaceholder(/Nhãn\.\.\.|Label\.\.\./i);
  await expect(labelInput).toBeVisible();
  await labelInput.fill("Key Support E2E");
  await page.getByRole("button", { name: /Lưu nhãn|Save label/i }).click();
  // Selecting a drawing from Object Tree intentionally closes the tree; re-open to verify label and edit visibility/lock
  await objectManagerBtn.click();
  await expect(manager).toBeVisible();
  await expect(manager).toContainText("Key Support E2E");

  await manager.getByRole("button", { name: /Ẩn hình vẽ|Hide drawing/i }).click();
  await expect(
    manager.getByRole("button", { name: /Hiện hình vẽ|Show drawing/i }),
  ).toBeVisible();

  await manager.getByRole("button", { name: /^(Khóa|Lock)$/i }).click();
  await expect(
    manager.getByRole("button", { name: /^(Mở khóa|Unlock)$/i }),
  ).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate((k) => {
        const raw = localStorage.getItem(k);
        return raw
          ? (JSON.parse(raw) as Array<{
              id: string;
              type: string;
              label?: string;
              visible?: boolean;
              locked?: boolean;
            }>)
          : [];
      }, STORAGE_KEY),
    )
    .toMatchObject([
      {
        id: createdId,
        type: "horizontal",
        label: "Key Support E2E",
        visible: false,
        locked: true,
      },
    ]);

  await page.reload();
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect(leftRail).toBeVisible();

  const afterReload = await page.evaluate((k) => {
    const raw = localStorage.getItem(k);
    return raw
      ? (JSON.parse(raw) as Array<{
          id: string;
          type: string;
          label?: string;
          visible?: boolean;
          locked?: boolean;
        }>)
      : [];
  }, STORAGE_KEY);
  expect(afterReload).toHaveLength(1);
  expect(afterReload[0]).toMatchObject({
    id: createdId,
    type: "horizontal",
    label: "Key Support E2E",
    visible: false,
    locked: true,
  });
  await expect(objectManagerBtn).toHaveAttribute("aria-label", /\(1\)/);

  await objectManagerBtn.click();
  await expect(manager).toBeVisible();
  await expect(manager).toContainText("Key Support E2E");
  await expect(
    manager.getByRole("button", { name: /Hiện hình vẽ|Show drawing/i }),
  ).toBeVisible();
  await expect(
    manager.getByRole("button", { name: /^(Mở khóa|Unlock)$/i }),
  ).toBeVisible();

  expect(api.unmocked).toEqual([]);
  api.close();
});
