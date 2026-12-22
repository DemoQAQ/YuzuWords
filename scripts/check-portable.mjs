import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log(e.message));
  page.setDefaultTimeout(4000);
  await page.goto(new URL("../portable/YumeWords.html", import.meta.url).href);
  assert.equal(await page.locator("h2").innerText(), "allocate");
  await page.getByText("查看答案").click();
  await page.getByRole("button", { name: "记得" }).click();
  await page.getByText("mitigate", { exact: true }).waitFor();
  await page.reload();
  assert.equal(await page.locator("h2").innerText(), "mitigate");
  console.log("portable OK");
} finally {
  await browser.close();
}
