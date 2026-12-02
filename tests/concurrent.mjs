import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tabs = await Promise.all([browser.newPage(), browser.newPage()]);
  await Promise.all(tabs.map((tab) => tab.goto("http://localhost:5180")));
  const workspaces = tabs.map((tab) => tab.frameLocator("iframe").first());
  const articles = workspaces.map((f) => f.locator(".cards article"));
  await Promise.all(articles.map((x) => x.nth(1).waitFor()));
  const names = await Promise.all(
    articles.map((x, i) => x.nth(i).locator("h3").innerText()),
  );
  assert.notEqual(names[0], names[1]);
  const prefix = "并行保存 " + Date.now();
  await Promise.all(
    workspaces.map(async (f, i) => {
      await articles[i]
        .nth(i)
        .getByRole("button", { name: "打开", exact: true })
        .click();
      await f.getByRole("textbox", { name: "项目名称" }).fill(prefix + " " + i);
      await f.getByText("已保存", { exact: true }).waitFor({ timeout: 30000 });
    }),
  );
  await tabs[0].reload();
  for (let i = 0; i < 2; i++)
    await workspaces[0]
      .getByRole("heading", { name: prefix + " " + i, exact: true })
      .waitFor();
  // Restore the original names through the normal editor.
  for (let i = 0; i < 2; i++) {
    await workspaces[0]
      .locator(".cards article")
      .filter({ hasText: prefix + " " + i })
      .getByRole("button", { name: "打开", exact: true })
      .click();
    await workspaces[0]
      .getByRole("textbox", { name: "项目名称" })
      .fill(names[i]);
    await workspaces[0]
      .getByText("已保存", { exact: true })
      .waitFor({ timeout: 30000 });
    await workspaces[0].getByRole("button", { name: "← 项目" }).click();
  }
  console.log("双窗口分别保存不同项目，刷新后两项均存在");
} catch (error) {
  for (const context of browser.contexts())
    for (const tab of context.pages()) {
      const f = tab.frames()[1];
      if (f) console.error((await f.locator("body").innerText()).slice(0, 850));
    }
  throw error;
} finally {
  await browser.close();
}
