import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({ acceptDownloads: true });
  tab.on("dialog", (d) => d.accept());
  tab.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await tab.goto("http://localhost:5180");
  const ui = tab.frameLocator("iframe").first();
  await ui
    .locator(".cards article")
    .filter({ hasText: "周末活动方案比较" })
    .first()
    .getByRole("button", { name: "打开", exact: true })
    .click();
  const image = Buffer.from(
    await tab.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 32;
      c.height = 24;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#197848";
      ctx.fillRect(0, 0, 32, 24);
      return c.toDataURL().split(",")[1];
    }),
    "base64",
  );
  await ui
    .locator("input[type=file]")
    .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: image });
  await ui.getByAltText("页面插图").waitFor();
  await ui
    .getByRole("textbox", { name: "演讲者备注" })
    .fill("预算对照页讲稿。");
  await ui.getByText("文本框与形状", { exact: true }).click();
  await ui.getByRole("button", { name: "添加矩形" }).click();
  await ui.getByRole("button", { name: "添加文本框" }).click();
  await ui
    .getByRole("textbox", { name: "文本框内容" })
    .last()
    .fill("原生文本框");
  await ui.getByText("已保存", { exact: true }).waitFor({ timeout: 45000 });
  const name = await ui.getByRole("textbox", { name: "项目名称" }).inputValue();
  await tab.reload();
  await ui
    .locator(".cards article")
    .filter({ has: ui.getByRole("heading", { name, exact: true }) })
    .first()
    .getByRole("button", { name: "打开", exact: true })
    .click();
  await ui.getByAltText("页面插图").waitFor();
  assert.ok(
    await ui
      .getByAltText("页面插图")
      .evaluate((i) => i.complete && i.naturalWidth === 32),
  );
  assert.equal(
    await ui.getByRole("textbox", { name: "演讲者备注" }).inputValue(),
    "预算对照页讲稿。",
  );
  const ppt = tab.waitForEvent("download");
  await ui.getByRole("button", { name: "导出 PPTX" }).click();
  await (await ppt).saveAs("tests/output/staging-assets.pptx");
  const md = tab.waitForEvent("download");
  await ui.getByRole("button", { name: "导出讲稿" }).click();
  await (await md).saveAs("tests/output/staging-assets.md");
  assert.match(
    await readFile("tests/output/staging-assets.md", "utf8"),
    /预算对照页讲稿/,
  );
  console.log("APS 图片重开、形状、PPTX 与 Markdown 讲稿通过");
} catch (e) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(-1400));
  throw e;
} finally {
  await browser.close();
}
