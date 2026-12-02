import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await tab.goto("http://localhost:5180");
  const f = tab.frameLocator("iframe").first();
  await f.getByRole("button", { name: "＋ 新建演示" }).click();
  await f
    .getByPlaceholder("输入主题、一段话或已有正文…")
    .fill(
      "为新人制作三页周末骑行指南：周六九点东门集合，沿河十二公里，带水和头盔。请清楚说明集合、路线和装备。",
    );
  await f.getByPlaceholder("自动", { exact: true }).fill("3");
  await f.getByRole("button", { name: "生成演示", exact: true }).click();
  const title = f.getByRole("textbox", { name: "页面标题" });
  await title.waitFor({ timeout: 120000 });
  await tab.waitForFunction(() => true);
  for (let i = 0; !(await title.isEnabled()); i++) {
    if (i > 180) throw Error("首页生成超时");
    await tab.waitForTimeout(500);
  }
  const readyAtEdit = await f.locator("aside h2 small").innerText();
  assert.notEqual(readyAtEdit, "3/3");
  await title.fill("手工确认的骑行集合说明");
  await f.getByRole("button", { name: "＋ 添加页面" }).click();
  await title.fill("人工补充页");
  await f.getByText("4/4", { exact: true }).waitFor({ timeout: 180000 });
  await f.locator(".thumb button").first().click();
  assert.equal(await title.inputValue(), "手工确认的骑行集合说明");
  await f.locator("aside select").first().selectOption("field");
  await f.locator("aside select").nth(1).selectOption("title");
  await f.getByRole("textbox", { name: "修改要求" }).fill("把标题改得更简短。");
  await f.getByRole("button", { name: "生成修改建议" }).click();
  await title.fill("保留这个人工新标题");
  await f.getByRole("button", { name: "应用修改" }).click({ timeout: 120000 });
  await f.getByText(/选区内容已变更/).waitFor();
  assert.equal(await title.inputValue(), "保留这个人工新标题");
  await f.getByRole("button", { name: "放弃", exact: true }).click();
  await f.getByRole("checkbox", { name: "选择第2页" }).check();
  await f.getByRole("checkbox", { name: "选择第4页" }).check();
  await f.locator("aside select").first().selectOption("merge");
  await f
    .getByRole("textbox", { name: "修改要求" })
    .fill("合并为一页，保留原文事实。");
  await f.getByRole("button", { name: "生成修改建议" }).click();
  await f.getByRole("button", { name: "应用修改" }).click({ timeout: 120000 });
  assert.equal(await f.locator(".thumb").count(), 3);
  await f.getByRole("button", { name: "撤销", exact: true }).click();
  assert.equal(await f.locator(".thumb").count(), 4);
  await f.getByText("已保存", { exact: true }).waitFor();
  console.log(
    JSON.stringify({
      readyAtEdit,
      manualSlidePreserved: true,
      conflictBlocked: true,
      mergeUndo: true,
    }),
  );
} catch (e) {
  for (const frame of browser.contexts()[0]?.pages()[0]?.frames().slice(1) ||
    [])
    console.error((await frame.locator("body").innerText()).slice(-1800));
  throw e;
} finally {
  await browser.close();
}
