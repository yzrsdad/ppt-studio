import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage();
  await tab.goto("http://localhost:5180");
  const f = tab.frameLocator("iframe").first();
  const card = f
    .locator('.cards article:has(h3:text-is("周末活动方案比较"))')
    .first();
  await card.getByRole("button", { name: "复制", exact: true }).click();
  const copy = f
    .locator(".cards article")
    .filter({ hasText: "周末活动方案比较 副本" })
    .first();
  await copy.getByRole("button", { name: "打开", exact: true }).click();
  const body = f.getByRole("textbox", { name: "页面正文" });
  const original = "前缀保留｜活动举行地点位于市中心广场｜后缀保留";
  await body.fill(original);
  await body.press("Control+Home");
  for (let i = 0; i < 5; i++) await body.press("ArrowRight");
  await body.press("Shift+ArrowRight");
  await body.evaluate((el) => {
    el.setSelectionRange(5, originalEnd(el.value));
    function originalEnd(value) {
      return value.lastIndexOf("｜");
    }
  });
  await tab.waitForTimeout(150);
  const [start, end] = await body.evaluate((el) => [
    el.selectionStart,
    el.selectionEnd,
  ]);
  assert.ok(start > 0 && end < original.length);
  assert.equal(await f.locator("aside select").first().inputValue(), "text");
  await f
    .getByRole("textbox", { name: "修改要求" })
    .fill(
      "将选中文字准确替换为：活动在市中心广场举行。texts 中只写“活动在市中心广场举行”这 11 个字。",
    );
  await f.getByRole("button", { name: "生成修改建议" }).click();
  await f.getByRole("button", { name: "应用修改" }).click({ timeout: 120000 });
  const updated = await body.inputValue();
  if (updated === original)
    console.error(await f.locator("aside").last().innerText());
  assert.notEqual(updated, original);
  assert.ok(updated.startsWith(original.slice(0, start)));
  assert.ok(updated.endsWith(original.slice(end)));
  await f.getByRole("button", { name: "撤销", exact: true }).click();
  assert.equal(await body.inputValue(), original);
  await f.getByText("已保存", { exact: true }).waitFor({ timeout: 30000 });
  console.log("真实模型只修改实际选中文字，选区外内容保留，撤销还原");
} finally {
  await browser.close();
}
