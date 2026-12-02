import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1550, height: 1050 },
    acceptDownloads: true,
  });
  const f = tab.frameLocator("iframe").first();
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  await f.getByRole("button", { name: /手动创建/ }).click();
  const ribbon = f.getByRole("navigation", { name: "演示文稿功能区" });
  const button = (name) => ribbon.getByRole("button", { name, exact: true });
  const target = f.locator(".stage .canvas");
  const objects = target.locator(".obj");
  async function addIcon() {
    await button("插入").click();
    await button("更多插入").click();
    await button("插入图标").click();
    const library = f.getByRole("dialog", { name: "素材库" });
    await library.getByLabel("素材系列").selectOption("tabler-outline");
    await library.getByLabel("搜索素材").fill("coffee");
    await library.getByRole("button", { name: "coffee", exact: true }).click();
    await library.getByRole("button", { name: "插入当前页" }).click();
    await library.waitFor({ state: "detached" });
  }
  async function drag(el, dx, dy) {
    await el.scrollIntoViewIfNeeded();
    const start = await el.boundingBox();
    await tab.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await tab.mouse.down();
    await tab.mouse.move(
      start.x + start.width / 2 + dx,
      start.y + start.height / 2 + dy,
      { steps: 8 },
    );
    await tab.mouse.up();
  }
  const style = (locator, field) =>
    locator.evaluate((el, field) => parseFloat(el.style[field]), field);
  await addIcon();
  await objects.first().waitFor();
  await tab.keyboard.press("Delete");
  await objects.first().waitFor({ state: "detached" });
  await addIcon();
  await objects.first().click({ button: "right" });
  await f
    .getByRole("menu", { name: "对象操作" })
    .getByRole("menuitem", { name: "删除对象" })
    .click();
  assert.equal(await objects.count(), 0);

  const body = f.getByRole("textbox", { name: "页面正文" });
  await body.fill("重点 普通");
  await body.press("Home");
  await body.press("Shift+ArrowRight");
  await body.press("Shift+ArrowRight");
  await button("开始").click();
  await button("加粗").click();
  const run = target.locator(".field-format-preview span").first();
  assert.equal(await run.innerText(), "重点");
  assert.equal(
    await run.evaluate((el) => getComputedStyle(el).fontWeight),
    "700",
  );

  await button("插入").click();
  await button("插入文本框").click();
  const text = objects.first();
  await text.dblclick();
  const textInput = text.getByRole("textbox");
  await textInput.fill("文本框标题");
  await textInput.press("Home");
  await textInput.press("Delete");
  assert.equal(await textInput.inputValue(), "本框标题");
  await textInput.press("Escape");
  await button("文本框加粗").click();
  await button("文本框斜体").click();
  await button("文本框下划线").click();
  assert.equal(
    await textInput.evaluate((el) => getComputedStyle(el).fontWeight),
    "700",
  );
  assert.equal(
    await textInput.evaluate((el) => getComputedStyle(el).fontStyle),
    "italic",
  );
  assert.match(
    await textInput.evaluate((el) => getComputedStyle(el).textDecorationLine),
    /underline/,
  );
  await button("开始").click();
  await button("加粗").click();
  assert.equal(
    await textInput.evaluate((el) => getComputedStyle(el).fontWeight),
    "400",
  );
  const textX = await style(text, "left");
  const textW = await style(text, "width");
  await drag(text, -70, 25);
  await drag(text.locator(".obj-resize"), 35, 25);
  assert.ok((await style(text, "left")) < textX - 4);
  assert.ok((await style(text, "width")) > textW + 2);

  await button("插入").click();
  await ribbon.getByText("形状", { exact: true }).click();
  await button("插入右箭头").click();
  const arrow = objects.last();
  const arrowX = await style(arrow, "left");
  const arrowW = await style(arrow, "width");
  await drag(arrow, 58, -34);
  await drag(arrow.locator(".obj-resize"), 32, 20);
  assert.ok((await style(arrow, "left")) > arrowX + 5);
  assert.ok((await style(arrow, "width")) > arrowW + 2);

  const png = Buffer.from(
    await tab.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 90;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#237abb";
      ctx.fillRect(0, 0, c.width, c.height);
      return c.toDataURL("image/png").split(",")[1];
    }),
    "base64",
  );
  await f
    .getByLabel("当前页图片", { exact: true })
    .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: png });
  const picture = target.locator(".canvas-picture");
  await picture.waitFor();
  const pictureX = await style(picture, "left");
  const pictureW = await style(picture, "width");
  await drag(picture, -130, -35);
  await drag(picture.locator(".obj-resize"), 35, 25);
  assert.ok((await style(picture, "left")) < pictureX - 8);
  assert.ok((await style(picture, "width")) > pictureW + 2);
  const download = tab.waitForEvent("download");
  await f.getByRole("button", { name: "导出 PPTX", exact: true }).click();
  const zip = await JSZip.loadAsync(
    await readFile(await (await download).path()),
  );
  const slide = await zip.file("ppt/slides/slide1.xml").async("string");
  assert.match(slide, /<p:pic>/);
  assert.match(slide, /prst="rightArrow"/);
  await button("开始").click();
  await button("新建幻灯片").click();
  const title = f.getByRole("textbox", { name: "页面标题" });
  await title.fill("第二页");
  await f.locator(".thumb-button").first().click();

  const play = f.getByRole("dialog", { name: "幻灯片放映" });
  await f.getByRole("button", { name: "放映", exact: true }).click();
  await play.waitFor();
  assert.equal(await play.evaluate((el) => el.matches(":modal")), true);
  await play.getByRole("button", { name: "下一页" }).click();
  await play.getByText("第二页", { exact: true }).waitFor();
  await play.getByRole("button", { name: "结束放映" }).click();
  await play.waitFor({ state: "detached" });
  assert.notEqual(await title.inputValue(), "第二页");
  await f.getByRole("button", { name: "放映", exact: true }).click();
  await tab.keyboard.press("ArrowRight");
  await play.getByText("第二页", { exact: true }).waitFor();
  await tab.keyboard.press("Escape");
  await play.waitFor({ state: "detached" });

  await f.getByRole("button", { name: "← 项目" }).click();
  await f.getByRole("button", { name: "纵向", exact: true }).click();
  await f.getByRole("button", { name: /手动创建/ }).click();
  await f.getByRole("button", { name: "放映", exact: true }).click();
  const portrait = await play.evaluate((el) => {
    const slide = el.querySelector(".canvas").getBoundingClientRect();
    const controls = el.querySelector(".play-controls").getBoundingClientRect();
    return {
      fits:
        slide.top >= 0 &&
        slide.bottom < controls.top &&
        controls.bottom <= innerHeight,
      ratio: slide.width / slide.height,
    };
  });
  assert.ok(
    portrait.fits && Math.abs(portrait.ratio - 9 / 16) < 0.01,
    JSON.stringify(portrait),
  );
  console.log(
    "Icon delete, rich formatting, three object types move and resize, PPTX and portrait slideshow passed",
  );
} finally {
  await browser.close();
}
