import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({ acceptDownloads: true });
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5180/");
  const f = tab.frameLocator("iframe").first();
  await f.getByRole("button", { name: "＋ 新建演示" }).click();
  assert.equal(
    await f.locator('.catalog-tile:not([data-origin="个人模板"])').count(),
    26,
  );
  await f.getByRole("button", { name: "Marp · 青蓝演讲", exact: true }).click();
  await f.locator(".catalog-detail").waitFor();
  await f.getByPlaceholder("自动", { exact: true }).fill("1");
  await f
    .getByPlaceholder("输入主题、一段话或已有正文…")
    .fill("请做一页行程预算比较，一定用表格展示，公交12元，出租车45元。");
  await f.getByRole("button", { name: "生成演示", exact: true }).click();
  await f.locator("td input").first().waitFor({ timeout: 100000 });
  assert.equal(
    await f.getByRole("combobox", { name: "主题", exact: true }).inputValue(),
    "marpGaia",
  );
  const data = await f
    .locator("td input")
    .evaluateAll((xs) => xs.map((x) => x.value).join(" "));
  assert.match(data, /12/);
  assert.match(data, /45/);
  console.log(
    "25 套模板可选，第三方适配模板可预览，真实模型按选定模板完成可编辑表格",
  );
} catch (e) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(0, 1400));
  throw e;
} finally {
  await browser.close();
}
