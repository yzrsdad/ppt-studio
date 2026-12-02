import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1550, height: 1050 },
  });
  await tab.goto("http://localhost:5183/");
  const iframe = tab.locator("iframe").first(),
    f = iframe.contentFrame();
  await f.getByRole("button", { name: /手动创建/ }).click();
  const title = f.getByRole("textbox", { name: "页面标题" });
  const thumbs = f.locator(".slides-pane .thumb");
  const button = (i) => thumbs.nth(i).locator(".thumb-button");
  const menu = f.getByRole("menu", { name: "幻灯片操作" });
  for (const label of ["产品发布计划", "目标与受众", "后续安排"]) {
    if (label !== "产品发布计划")
      await f.getByRole("button", { name: "新建幻灯片" }).click();
    await title.fill(label);
  }
  assert.equal(await thumbs.count(), 3);
  assert.equal(await f.locator(".thumb-caption").count(), 0);
  assert.equal(await f.locator(".slides-pane .thumb-preview").count(), 3);
  await button(0).click({ button: "right" });
  await menu.getByRole("menuitem", { name: "复制幻灯片" }).click();
  assert.equal(await thumbs.count(), 4);
  assert.equal(await title.inputValue(), "产品发布计划");
  assert.match(await button(1).getAttribute("aria-label"), /产品发布计划/);
  await button(1).click({ button: "right" });
  await menu.getByRole("menuitem", { name: "向下移动" }).click();
  assert.match(await button(2).getAttribute("aria-label"), /产品发布计划/);
  await button(2).click({ button: "right" });
  await menu.getByRole("menuitem", { name: "删除幻灯片" }).click();
  assert.equal(await thumbs.count(), 3);
  await button(0).click({ button: "right" });
  await menu.getByRole("menuitem", { name: "在此页后插入" }).click();
  assert.equal(await thumbs.count(), 4);
  assert.match(await button(1).getAttribute("aria-label"), /新页面/);
  await button(3).press("Control+d");
  assert.equal(await thumbs.count(), 5);
  await button(4).press("Delete");
  assert.equal(await thumbs.count(), 4);
  await button(0).click();
  await f.locator("body").evaluate(() => window.scrollTo(0, 0));
  await iframe.screenshot({
    path: "tests/output/showcase/Slide-Studio-缩略图侧栏.png",
  });
  console.log(
    "Preview-only sidebar: duplicate, insert, move, delete, and keyboard actions passed.",
  );
} catch (e) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(0, 850));
  throw e;
} finally {
  await browser.close();
}
