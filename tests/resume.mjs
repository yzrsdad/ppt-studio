import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage();
  await tab.goto("http://localhost:5180");
  const f = tab.frameLocator("iframe").first(),
    name = "恢复测试 " + Date.now();
  await f.getByRole("button", { name: "＋ 新建演示" }).click();
  await f.getByPlaceholder("由 AI 拟定").fill(name);
  await f
    .getByPlaceholder("输入主题、一段话或已有正文…")
    .fill("用两页说明做书签的材料和步骤。");
  await f.getByPlaceholder("自动", { exact: true }).fill("2");
  await f.getByRole("button", { name: "创意展示" }).click();
  await f.getByRole("button", { name: "生成演示", exact: true }).click();
  await f
    .getByRole("button", { name: "取消此页" })
    .first()
    .click({ timeout: 120000 });
  await f.getByText("1/2", { exact: true }).waitFor({ timeout: 120000 });
  await f.getByText("已保存", { exact: true }).waitFor({ timeout: 25000 });
  await tab.reload();
  await f
    .locator(".cards article")
    .filter({ hasText: name })
    .getByRole("button", { name: "打开", exact: true })
    .click();
  await f.getByRole("button", { name: "重试此页" }).click();
  await f.getByText("2/2", { exact: true }).waitFor({ timeout: 120000 });
  assert.equal(await f.locator(".thumb").count(), 2);
  await f.getByText("已保存", { exact: true }).waitFor({ timeout: 25000 });
  console.log("取消后保留已生成页，刷新后重试成功，页数保持为 2");
} finally {
  await browser.close();
}
