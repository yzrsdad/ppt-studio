import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1500, height: 1100 },
    acceptDownloads: true,
  });
  tab.on("dialog", (d) => d.accept());
  tab.on("pageerror", (e) => console.error("UI error", e.message));
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5182");
  const f = tab.frameLocator("iframe").first();
  const generate = f.getByRole("button", { name: "生成演示", exact: true });
  await f.locator(".catalog-tile").nth(32).waitFor({ timeout: 30000 });
  assert.equal(
    await f.locator('.catalog-tile:not([data-origin="个人模板"])').count(),
    33,
  );
  await f.getByRole("combobox", { name: "模板行业" }).selectOption("旅行");
  assert.equal(await f.locator(".catalog-tile").count(), 2);
  await f.getByRole("button", { name: "旅行与行程计划", exact: true }).click();
  await f.getByAltText("封面原版样张").waitFor();
  assert.equal(await f.locator(".catalog-detail figure").count(), 4);
  const ok = await f
    .getByAltText("封面原版样张")
    .evaluate((img) => img.complete && img.naturalWidth > 0);
  assert.ok(ok);
  await f.getByRole("combobox", { name: "模板行业" }).selectOption("");
  await f.getByRole("button", { name: "收起预览" }).click();
  await mkdir("tests/output/showcase", { recursive: true });
  await f.locator("body").evaluate(() => window.scrollTo(0, 0));
  await tab
    .locator("iframe")
    .first()
    .screenshot({ path: "tests/output/showcase/Slide-Studio-首页模板库.png" });
  const original = resolve("vendor/presentation/slideforge/SF-114.pptx");
  await f.getByLabel("导入已有 PPT", { exact: true }).setInputFiles(original);
  await f.getByRole("textbox", { name: "项目名称", exact: true }).waitFor();
  assert.equal(await f.locator(".thumb").count(), 19);
  assert.ok(
    (await f.getByRole("textbox", { name: "页面标题" }).inputValue()).length >
      0,
  );
  await f.getByRole("button", { name: "← 项目" }).click();
  await f.getByRole("button", { name: "纵向", exact: true }).click();
  await f.getByRole("button", { name: /手动创建/ }).click();
  await f.getByRole("textbox", { name: "页面标题" }).fill("竖版海报");
  const tall = tab.waitForEvent("download");
  await f.getByRole("button", { name: "导出 PPTX" }).click();
  await (await tall).saveAs("tests/output/showcase/手动创建-竖版.pptx");
  await f.getByRole("button", { name: "← 项目" }).click();
  await f.getByRole("button", { name: "横向", exact: true }).click();
  await f
    .getByLabel("上传个人 PPT 模板", { exact: true })
    .setInputFiles(original);
  const personal = f.getByRole("button", { name: "SF-114", exact: true });
  await personal.waitFor({ timeout: 25000 });
  assert.equal(await personal.getAttribute("aria-pressed"), "true");
  await f.getByLabel("上传资料", { exact: true }).setInputFiles({
    name: "项目要点.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("青露计划在3月15日启动，明确预算731元。"),
  });
  await f.getByText("项目要点.txt", { exact: true }).waitFor();
  await f
    .getByPlaceholder("输入主题、一段话或已有正文…")
    .fill(
      "制作两页演示。封面为青露计划，第二页明确展示附件中的启动日期和预算，用两列表格。",
    );
  await f.getByText("文稿设置与图片", { exact: true }).click();
  await f.getByPlaceholder("自动", { exact: true }).fill("2");
  await generate.click();
  await f.getByText("2/2", { exact: true }).waitFor({ timeout: 180000 });
  const dl = tab.waitForEvent("download");
  await f.getByRole("button", { name: "导出 PPTX" }).click();
  await (await dl).saveAs("tests/output/showcase/上传模板与附件-真实模型.pptx");
  const data = await f.locator(".thumb button").allTextContents();
  if (process.env.SLIDE_STUDIO_TEST_URL) {
    await f.getByText("已保存", { exact: true }).waitFor({ timeout: 45000 });
    await tab.reload();
    await f
      .getByRole("button", { name: "SF-114", exact: true })
      .first()
      .waitFor({ timeout: 45000 });
    console.log("个人模板跨刷新恢复");
  }
  console.log(
    JSON.stringify({
      catalog: 25,
      personal: true,
      importedPages: 19,
      manualPortrait: true,
      realModel: data,
    }),
  );
} catch (e) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(0, 1800));
  throw e;
} finally {
  await browser.close();
}
