import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const b = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await b.newContext({
    viewport: { width: 1560, height: 1050 },
    acceptDownloads: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const tab = await ctx.newPage(),
    iframe = tab.locator("iframe").first(),
    f = iframe.contentFrame();
  const dialog = f.getByRole("dialog");
  const answer = async (value, button = "确定") => {
    await dialog.getByRole("textbox").fill(value);
    await dialog.getByRole("button", { name: button, exact: true }).click();
  };
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  await f.getByRole("button", { name: /手动创建/ }).click();
  const body = f.getByRole("textbox", { name: "页面正文" });
  await body.fill("季度回顾\n下期计划");
  const bar = f.getByRole("navigation", { name: "演示文稿功能区" });
  const click = (name) =>
    bar.getByRole("button", { name, exact: true }).click();
  await click("编号列表");
  assert.equal(await body.inputValue(), "1. 季度回顾\n2. 下期计划");
  await bar.getByRole("combobox", { name: "段落行距" }).selectOption("1.5");
  await body.focus();
  const more = bar.getByRole("button", { name: "更多编辑", exact: true });
  const editMore = async (name) => {
    await more.click();
    await click(name);
    assert.equal(await more.getAttribute("aria-expanded"), "false");
  };
  await editMore("增大字号");
  assert.match(await body.getAttribute("style"), /font-size/);
  await editMore("清除格式");
  await editMore("替换文字");
  await answer("季度");
  await answer("月度");
  await dialog.getByRole("button", { name: "替换", exact: true }).click();
  for (
    let i = 0;
    i < 24 && !(await body.inputValue()).includes("月度回顾");
    i++
  )
    await tab.waitForTimeout(100);
  assert.match(await body.inputValue(), /月度回顾/);
  await body.focus();
  await body.evaluate((el) => el.setSelectionRange(3, 7));
  await tab.waitForTimeout(100);
  await click("复制文字");
  await body.evaluate((el) =>
    el.setSelectionRange(el.value.length, el.value.length),
  );
  await tab.waitForTimeout(100);
  await click("粘贴");
  assert.match(await body.inputValue(), /月度回顾/);
  await f.getByRole("textbox", { name: "页面标题" }).fill("产品发布工作计划");
  await body.fill(
    "1. 月度回顾：确认交付与上线状态\n2. 下期计划：完成试点与数据复盘",
  );
  await editMore("设置节标题");
  await answer("开场");
  await tab.mouse.move(1180, 260);
  await iframe.screenshot({
    path: "tests/output/showcase/Slide-Studio-开始功能区.png",
  });
  await click("插入");
  const moreInsert = bar.getByRole("button", { name: "更多插入", exact: true });
  await moreInsert.click();
  await click("插入超链接");
  await answer("https://example.com/");
  await answer("查看主页");
  await click("插入");
  await moreInsert.click();
  await click("页脚与页码");
  await answer("项目组 · 2026");
  await dialog.getByRole("button", { name: "显示页码" }).click();
  if (existsSync("tests/output/voice-smoke.wav")) {
    await moreInsert.click();
    const choice = tab.waitForEvent("filechooser");
    await click("插入音频");
    await (await choice).setFiles("tests/output/voice-smoke.wav");
    await f.locator(".stage .slide-media audio").waitFor();
  }
  await f.locator("body").evaluate(() => window.scrollTo(0, 0));
  await iframe.screenshot({
    path: "tests/output/showcase/Slide-Studio-插入功能区.png",
  });
  const dl = tab.waitForEvent("download");
  await f.getByRole("button", { name: "导出 PPTX" }).click();
  await (
    await dl
  ).saveAs("tests/output/showcase/Slide-Studio-开始与插入功能区.pptx");
  await click("开始");
  await more.click();
  await more.press("Escape");
  assert.equal(await more.getAttribute("aria-expanded"), "false");
  const resizeFrame = (width) =>
    iframe.evaluate((el, width) => {
      for (const key of ["width", "min-width", "max-width"]) {
        el.style.setProperty(key, width + "px", "important");
      }
    }, width);
  await more.click();
  const desktop = await bar.locator(".consolidated-menu").boundingBox();
  assert.ok(desktop.width < 540, "Desktop menu groups stack their commands");
  await more.press("Escape");
  await resizeFrame(760);
  await more.click();
  const fits = (el) => {
    const bounds = el.getBoundingClientRect();
    return {
      left: bounds.left,
      right: bounds.right,
      width: innerWidth,
      navWidth: el.closest("nav").getBoundingClientRect().width,
      leftCSS: getComputedStyle(el).left,
      rightCSS: getComputedStyle(el).right,
    };
  };
  const assertFit = ({ left, right, width, ...metrics }) => {
    assert.ok(
      left >= 0 && right <= width,
      JSON.stringify({ left, right, width, ...metrics }),
    );
  };
  const midsize = await bar.locator(".consolidated-menu").evaluate(fits);
  assert.equal(midsize.width, 760);
  assertFit(midsize);
  await click("插入");
  await resizeFrame(420);
  await moreInsert.click();
  const narrow = await bar.locator(".consolidated-menu").evaluate(fits);
  assert.equal(narrow.width, 420);
  assertFit(narrow);
  console.log(
    "Editing, overflow dismissal, narrow layouts, clipboard, hyperlink and slide footer passed",
  );
} catch (e) {
  const frame = b.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(-1100));
  throw e;
} finally {
  await b.close();
}
