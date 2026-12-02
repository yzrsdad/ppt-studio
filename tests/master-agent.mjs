import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1450, height: 1040 },
    acceptDownloads: true,
  });
  const calls = [];
  const skillCalls = [];
  tab.on("request", (r) => {
    if (
      r.method() === "POST" &&
      new URL(r.url()).pathname === "/api/session/call"
    ) {
      const { ns, method, args } = r.postDataJSON() || {};
      if (ns) calls.push([ns, method]);
      if (ns === "agent" && method === "session.run")
        skillCalls.push(
          /PPT Master phase reference/.test(args?.systemPrompt) &&
            /## Strategist/.test(args?.systemPrompt) &&
            /## Executor/.test(args?.systemPrompt) &&
            /## Checker/.test(args?.systemPrompt),
        );
    }
  });
  tab.on("dialog", (d) => d.accept());
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  const f = tab.frameLocator("iframe").first();
  await f.getByRole("button", { name: "＋ 新建演示" }).click();
  await f
    .getByPlaceholder("输入主题、一段话或已有正文…")
    .fill(
      "创建一份3页的中文市场复盘，虚构数据：晴岚咖啡2025年4月、5月、6月到店订单分别为120、165、210单。第一页做简短封面，并在封面使用 PPT Master 的 coffee 咖啡图标。第二页必须用原生折线图展示这三个月的实际订单，单位为单。第三页给出下一步建议，用两种可以尝试的方法，不添加未来预测数据。每页写讲稿。",
    );
  const count = f.getByPlaceholder("自动", { exact: true });
  if (!(await count.isVisible()))
    await f.getByText("文稿设置与图片", { exact: true }).click();
  await count.fill("3");
  await f.getByRole("button", { name: "生成演示", exact: true }).click();
  await f.locator(".thumb").nth(2).waitFor({ timeout: 140000 });
  for (let i = 0; i < 3; i++) {
    const slide = f.locator(".thumb").nth(i);
    await slide
      .locator("small")
      .filter({ hasText: /就绪|失败/ })
      .waitFor({ timeout: 160000 });
    const state = await slide.locator("small").innerText();
    if (state !== "就绪") {
      await slide.locator(".thumb-button").click();
      throw Error(await f.locator(".stage .message").innerText());
    }
    console.log("ready", i + 1);
  }
  await f.locator(".thumb").first().locator(".obj-asset-image").waitFor();
  await f.locator(".thumb").nth(1).locator(".thumb-button").click();
  await f.locator(".slide-chart").waitFor();
  await f.getByText("编辑图表数据", { exact: true }).click();
  const july = f.getByRole("spinbutton", { name: "数值 3" });
  assert.equal(await july.inputValue(), "210");
  await july.fill("215");
  assert.match(
    await f.locator(".slide-chart").getAttribute("aria-label"),
    /215/,
  );
  await july.fill("210");
  assert.match(
    await f.locator(".slide-chart").getAttribute("aria-label"),
    /210/,
  );
  const path = "tests/output/showcase/PPT-Master-Agent-晴岚咖啡.pptx";
  await mkdir("tests/output/showcase", { recursive: true });
  const dl = tab.waitForEvent("download");
  await f.getByRole("button", { name: "导出 PPTX" }).click();
  await (await dl).saveAs(path);
  await f.getByText("已保存", { exact: true }).waitFor({ timeout: 40000 });
  assert.ok(
    calls.filter(([ns, method]) => ns === "agent" && method === "session.run")
      .length >= 4,
    JSON.stringify(calls),
  );
  assert.ok(
    skillCalls.length >= 4 && skillCalls.every(Boolean),
    "PPT Master guidance should reach every generation turn",
  );
  console.log(
    JSON.stringify({
      calls: calls.filter(([ns]) => ns === "agent"),
      path,
      manualChartEdit: true,
      pptMasterOnEveryTurn: true,
    }),
  );
} catch (error) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(0, 1700));
  throw error;
} finally {
  await browser.close();
}
