import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const tab = await b.newPage({
    viewport: { width: 1550, height: 1050 },
    acceptDownloads: true,
  });
  tab.on("dialog", (d) => d.accept());
  const frame = tab.locator("iframe").first(),
    f = frame.contentFrame();
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  await f.getByRole("button", { name: /手动创建/ }).click();
  await f
    .getByRole("textbox", { name: "项目名称" })
    .fill("PowerPoint 功能区验收");
  await f.getByRole("textbox", { name: "页面标题" }).fill("从计划到执行");
  await f
    .getByRole("textbox", { name: "页面正文" })
    .fill("三个阶段按顺序展开。");
  const bar = f.getByRole("navigation", { name: "演示文稿功能区" });
  await bar.getByRole("button", { name: "插入", exact: true }).click();
  await bar.getByText("形状", { exact: true }).click();
  assert.ok((await bar.locator(".shape-grid button").count()) >= 20);
  await tab.mouse.move(1140, 260);
  await frame.screenshot({
    path: "tests/output/showcase/Slide-Studio-形状图库.png",
  });
  await bar.getByRole("button", { name: "插入右箭头", exact: true }).click();
  assert.equal(await f.locator(".stage .obj").count(), 1);
  await bar.getByRole("button", { name: "插入", exact: true }).click();
  await bar.getByText("图示", { exact: true }).click();
  await bar.getByRole("button", { name: "三步流程图" }).click();
  assert.equal(await f.locator(".stage .obj").count(), 9);
  await bar.getByRole("button", { name: "动画", exact: true }).click();
  await bar
    .getByRole("combobox", { name: "页面切换效果" })
    .selectOption("fade");
  await bar
    .getByRole("combobox", { name: "进入动画对象" })
    .selectOption("title");
  await bar
    .getByRole("combobox", { name: "对象进入动画" })
    .selectOption("fade");
  await bar
    .getByRole("combobox", { name: "进入动画对象" })
    .selectOption("body");
  await bar.getByRole("combobox", { name: "对象进入动画" }).selectOption("fly");
  await bar.getByRole("button", { name: "预览动画" }).click();
  const show = f.locator(".play .canvas");
  assert.equal(
    await show
      .locator(".title")
      .evaluate((el) => getComputedStyle(el).visibility),
    "hidden",
  );
  await f.getByRole("button", { name: "播放下一动画" }).click();
  assert.equal(
    await show
      .locator(".title")
      .evaluate((el) => getComputedStyle(el).visibility),
    "visible",
  );
  assert.equal(
    await show
      .locator(".body")
      .evaluate((el) => getComputedStyle(el).visibility),
    "hidden",
  );
  await f.getByRole("button", { name: "播放下一动画" }).click();
  assert.equal(
    await show
      .locator(".body")
      .evaluate((el) => getComputedStyle(el).visibility),
    "visible",
  );
  await f.getByRole("button", { name: "退出放映" }).click();
  await frame.screenshot({
    path: "tests/output/showcase/Slide-Studio-动画功能区.png",
  });
  assert.ok(
    await f.locator(".slide-properties").getByText("标题与正文字体").count(),
  );
  assert.ok(
    await f.locator(".slide-properties").getByText("文本框与形状").count(),
  );
  const dl = tab.waitForEvent("download");
  await f.getByRole("button", { name: "导出 PPTX" }).click();
  await (await dl).saveAs("tests/output/showcase/Slide-Studio-形状与动画.pptx");
  console.log(
    "Shape gallery, native diagram objects, side formatting, two staged entrances and PPTX export passed",
  );
} catch (e) {
  const f = b.contexts()[0]?.pages()[0]?.frames()[1];
  if (f) console.error((await f.locator("body").innerText()).slice(-1000));
  throw e;
} finally {
  await b.close();
}
