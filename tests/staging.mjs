import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const tab = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    acceptDownloads: true,
  });
  tab.on("pageerror", (e) => console.error("UI error", e.message));
  await tab.goto("http://localhost:5180");
  await tab.waitForSelector("iframe");
  const ui = tab.frameLocator("iframe").first();
  await ui
    .getByRole("button", { name: "＋ 新建演示" })
    .click({ timeout: 25000 });
  await ui
    .getByPlaceholder("输入主题、一段话或已有正文…")
    .fill(
      "请制作一页中文比较表给活动组织者。周末活动有两个方案：A 骑行原定预算 120 元，B 徒步预算 80 元。表格列出方案和预算，以便现场选择。",
    );
  await ui.getByPlaceholder("自动", { exact: true }).fill("1");
  await ui.getByRole("button", { name: "商务提案" }).click();
  await ui.getByRole("button", { name: "生成演示", exact: true }).click();
  const cell = ui.locator("td input").first();
  await cell.waitFor({ timeout: 180000 });
  const amount = ui.locator("td input");
  let edited;
  for (let i = 0; i < (await amount.count()); i++) {
    const v = await amount.nth(i).inputValue();
    if (v.includes("120")) {
      edited = v.replace("120", "135");
      await amount.nth(i).fill(edited);
      break;
    }
  }
  assert.ok(edited, "模型输出缺少预算 120");
  const title = ui.getByRole("textbox", { name: "页面标题" });
  const oldTitle = await title.inputValue();
  await title.fill("周末方案预算比较");
  await title.evaluate((el) => {
    el.focus();
    el.setSelectionRange(0, 4);
    el.dispatchEvent(new Event("select", { bubbles: true }));
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  });
  await ui.locator("aside select").first().selectOption("field");
  await ui.locator("aside select").nth(1).selectOption("title");
  await ui
    .getByRole("textbox", { name: "修改要求" })
    .fill("把标题改为“活动预算对照”，仅返回这个标题");
  await ui.getByRole("button", { name: "生成修改建议" }).click();
  await ui.getByRole("button", { name: "应用修改" }).click({ timeout: 120000 });
  assert.match(await title.inputValue(), /活动预算对照/);
  assert.ok(
    (await amount.evaluateAll((xs) => xs.map((x) => x.value))).includes(edited),
  );
  const filename = "tests/output/staging-comparison.pptx";
  await mkdir("tests/output", { recursive: true });
  const download = tab.waitForEvent("download", { timeout: 30000 });
  await ui.getByRole("button", { name: "导出 PPTX" }).click();
  await (await download).saveAs(filename);
  await ui.getByText("已保存", { exact: true }).waitFor({ timeout: 30000 });
  await tab.reload();
  await ui.getByRole("button", { name: "打开", exact: true }).first().click();
  assert.equal(await title.inputValue(), "活动预算对照");
  assert.ok(
    (await amount.evaluateAll((xs) => xs.map((x) => x.value))).includes(edited),
  );
  console.log(
    JSON.stringify({
      oldTitle,
      edited,
      title: await title.inputValue(),
      restored: true,
      file: filename,
    }),
  );
} catch (e) {
  const tab = browser.contexts()[0]?.pages()[0];
  for (const frame of tab?.frames()?.slice(1) || [])
    console.error((await frame.locator("body").innerText()).slice(-1600));
  throw e;
} finally {
  await browser.close();
}
