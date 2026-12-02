import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1520, height: 1000 },
  });
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  const f = tab.frameLocator("iframe").first();
  await f
    .getByRole("combobox", { name: "模板来源" })
    .selectOption("PPT Master");
  const templates = f.locator('.catalog-tile[data-origin="PPT Master"]');
  assert.equal(await templates.count(), 7);
  await f.getByRole("button", { name: "竖版故事", exact: true }).click();
  assert.equal(
    await f.getByRole("combobox", { name: "幻灯片比例" }).inputValue(),
    "9:16",
  );
  await f.getByAltText("PPT Master 版式 1", { exact: true }).waitFor();
  await f.getByRole("button", { name: /手动创建/ }).click();
  const bar = f.getByRole("navigation", { name: "演示文稿功能区" });
  const open = async () => {
    await bar.getByRole("button", { name: "插入", exact: true }).click();
    await bar.getByRole("button", { name: "更多插入", exact: true }).click();
    await bar
      .getByRole("button", { name: "素材库", exact: true })
      .click();
  };
  await open();
  const library = f.getByRole("dialog", { name: "素材库" });
  await library.getByRole("button", { name: "图表示例", exact: true }).click();
  await library.getByLabel("搜索素材").fill("area chart");
  await library
    .getByRole("button", { name: "area chart", exact: true })
    .click();
  const screenshot = "tests/output/showcase";
  await mkdir(screenshot, { recursive: true });
  await library.locator(".master-selected img").waitFor();
  await library.screenshot({
    path: screenshot + "/Slide-Studio-PPT-Master-素材库.png",
  });
  await library.getByRole("button", { name: "插入当前页" }).click();
  await f.locator(".stage .obj-asset-image").waitFor();
  await open();
  await library.getByRole("button", { name: "音效", exact: true }).click();
  await library.locator(".master-assets-grid button").first().click();
  await library.locator(".master-selected audio").waitFor();
  await library.getByRole("button", { name: "插入当前页" }).click();
  await f.locator(".stage .slide-media audio").waitFor();
  console.log(
    "Seven native template presets, SVG chart artwork and audio library insert passed",
  );
} finally {
  await browser.close();
}
