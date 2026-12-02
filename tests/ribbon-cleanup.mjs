import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1550, height: 1050 },
  });
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  const iframe = tab.locator("iframe").first(),
    f = iframe.contentFrame();
  await f.getByRole("button", { name: /手动创建/ }).click();
  const ribbon = f.getByRole("navigation", { name: "演示文稿功能区" });
  const stage = f.locator(".stage");
  const title = f.getByRole("textbox", { name: "页面标题" });
  await title.fill("项目汇报与后续计划");
  assert.equal(
    await stage.getByRole("button", { name: "复制页", exact: true }).count(),
    0,
  );
  assert.equal(
    await stage.getByRole("button", { name: "插入表格", exact: true }).count(),
    0,
  );
  assert.equal(
    await stage.getByRole("button", { name: "插入图片", exact: true }).count(),
    0,
  );
  const menu = f.getByRole("menu", { name: "幻灯片操作" });
  const slideAction = async (index, name) => {
    await f.locator(".thumb-button").nth(index).click({ button: "right" });
    await menu.getByRole("menuitem", { name, exact: true }).click();
  };
  await slideAction(0, "锁定幻灯片");
  assert.equal(await title.isDisabled(), true);
  await slideAction(0, "解锁幻灯片");
  assert.equal(await title.isEnabled(), true);
  await slideAction(0, "复制幻灯片");
  assert.equal(await f.locator(".thumb").count(), 2);
  await slideAction(1, "删除幻灯片");
  assert.equal(await f.locator(".thumb").count(), 1);
  await ribbon.getByRole("button", { name: "设计", exact: true }).click();
  await ribbon.getByRole("combobox", { name: "页版式" }).selectOption("正文");
  await ribbon.getByRole("button", { name: "插入", exact: true }).click();
  await ribbon.getByRole("button", { name: "插入表格", exact: true }).click();
  assert.equal(await stage.locator(".zoom-frame table tr").count(), 2);
  await ribbon.getByText("表格设置", { exact: true }).click();
  await ribbon.getByRole("button", { name: "增加一行", exact: true }).click();
  assert.equal(await stage.locator(".zoom-frame table tr").count(), 3);
  await ribbon.getByText("表格设置", { exact: true }).click();
  const img = await tab.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 24;
    const x = c.getContext("2d");
    x.fillStyle = "#8d79ce";
    x.fillRect(0, 0, 32, 24);
    return c.toDataURL("image/png").split(",")[1];
  });
  const chooser = tab.waitForEvent("filechooser");
  await ribbon.getByRole("button", { name: "插入图片", exact: true }).click();
  await (
    await chooser
  ).setFiles({
    name: "ui-fixture.png",
    mimeType: "image/png",
    buffer: Buffer.from(img, "base64"),
  });
  await stage
    .locator(".zoom-frame")
    .getByAltText("页面插图", { exact: true })
    .waitFor();
  await ribbon.getByText("图片设置", { exact: true }).click();
  await ribbon.getByRole("button", { name: "移除图片", exact: true }).click();
  assert.equal(
    await stage
      .locator(".zoom-frame")
      .getByAltText("页面插图", { exact: true })
      .count(),
    0,
  );
  assert.equal(await f.locator(".thumb-caption").count(), 0);
  await f.locator("body").evaluate((el) => {
    el.ownerDocument.activeElement?.blur();
    window.scrollTo(0, 0);
  });
  await tab.mouse.move(1210, 310);
  await iframe.screenshot({
    path: "tests/output/showcase/Slide-Studio-精简功能区.png",
  });
  console.log(
    "Toolbar-only layout, slide actions, table settings and picture insertion/removal passed.",
  );
} catch (e) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(-1150));
  throw e;
} finally {
  await browser.close();
}
