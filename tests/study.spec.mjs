import { test, expect } from "@playwright/test";
test("review, reload, switch modes, mobile search and spell", async ({
  page,
}) => {
  const click = (text) =>
    page.getByRole("button", { name: text, exact: true }).click();
  await page.goto("/");
  await expect(page.locator("h2")).toHaveText("allocate", { timeout: 20000 });
  await page.screenshot({ path: "test-results/desktop.png" });
  await click("查看答案");
  await expect(page.locator("h3")).toContainText("分配");
  await click("记得");
  await expect(page.locator("h2")).toHaveText("mitigate");
  await page.reload();
  await expect(page.locator("h2")).toHaveText("mitigate");
  await page.setViewportSize({ width: 360, height: 780 });
  await click("听音辨义");
  await expect(page.locator("h2")).toHaveCount(0);
  await click("我的词库");
  await page.locator("input").fill("photosynthesis");
  await click("练习");
  await click("查看答案");
  await expect(page.locator("h3")).toContainText("光合作用");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.screenshot({ path: "test-results/mobile.png" });
  await click("拼写练习");
  await page.locator("input").fill("wrong");
  await click("查看答案");
  await expect(page.getByRole("button", { name: "轻松" })).toBeDisabled();
  await click("忘记");
  await expect(page.locator("form")).toBeVisible();
});
