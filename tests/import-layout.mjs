import assert from "node:assert/strict";
import pptxgen from "pptxgenjs";
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";

const dir = resolve("tests/output/powerpoint-import");
await mkdir(dir, { recursive: true });
const deck = new pptxgen();
deck.defineLayout({ name: "source", width: 10, height: 7.5 });
deck.layout = "source";
const first = deck.addSlide();
first.background = { color: "F6E9DF" };
first.addShape(deck.ShapeType.rect, {
  x: 0.2,
  y: 0.3,
  w: 8.9,
  h: 1.3,
  fill: { color: "FFC088" },
});
first.addText("原稿标题", {
  x: 5.7,
  y: 0.4,
  w: 3.4,
  h: 0.7,
  fontFace: "KaiTi",
  fontSize: 29,
  color: "512810",
});
first.addText("左下说明", { x: 1.1, y: 5.1, w: 2.7, h: 0.55, fontSize: 18 });
first.addText("右侧独立文本框", {
  x: 6.5,
  y: 3.8,
  w: 2.5,
  h: 0.43,
  fontSize: 13,
});
const second = deck.addSlide();
second.background = { color: "DEEBFD" };
second.addText("第二页标题", { x: 0.8, y: 0.62, w: 6.9, h: 0.8, fontSize: 35 });
await deck.writeFile({ fileName: resolve(dir, "Original-position.pptx") });

const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({ acceptDownloads: true });
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  const f = tab.frameLocator("iframe").first();
  await f
    .getByLabel("导入已有 PPT", { exact: true })
    .setInputFiles(resolve(dir, "Original-position.pptx"));
  const title = f.getByRole("textbox", { name: "页面标题" });
  const body = f.getByRole("textbox", { name: "页面正文" });
  const stage = f.locator(".stage .canvas");
  await title.waitFor();
  const left = (element) => element.evaluate((el) => parseFloat(el.style.left));
  assert.equal(await title.inputValue(), "原稿标题");
  assert.equal(await body.inputValue(), "左下说明");
  assert.ok(Math.abs((await left(title)) - 57) < 0.02);
  assert.ok(Math.abs((await left(body)) - 11) < 0.02);
  assert.match(await title.getAttribute("style"), /KaiTi/);
  const text = stage.getByRole("textbox", { name: "文本框内容" }).first();
  assert.equal(await text.inputValue(), "右侧独立文本框");
  assert.equal(await stage.locator(".obj").count(), 2);
  assert.match(await stage.getAttribute("style"), /F6E9DF/i);
  await f.locator(".thumb-button").nth(1).click();
  assert.ok(Math.abs((await left(title)) - 8) < 0.02);
  assert.match(await stage.getAttribute("style"), /DEEBFD/i);
  const output = tab.waitForEvent("download");
  await f.getByRole("button", { name: "导出 PPTX", exact: true }).click();
  const exported = await JSZip.loadAsync(
    await readFile(await (await output).path()),
  );
  const slideXml = await exported.file("ppt/slides/slide1.xml").async("string");
  assert.match(slideXml, /a:off x="5212080" y="365760"/);
  assert.match(slideXml, /typeface="KaiTi"/);
  assert.ok(slideXml.indexOf('val="FFC088"') < slideXml.indexOf("原稿标题"));
  console.log(
    "Per-slide positions, original size, editable separate text, background, font and layer order retained in editor and export",
  );
} finally {
  await browser.close();
}
