import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    acceptDownloads: true,
  });
  tab.on("dialog", (d) => d.accept());
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5180/");
  const f = tab.frameLocator("iframe").first();
  await f.getByRole("button", { name: "＋ 新建演示" }).click();
  await f.getByPlaceholder("由 AI 拟定").fill("河畔周末 · 城市骑行活动方案");
  await f
    .getByPlaceholder("输入主题、一段话或已有正文…")
    .fill(
      "给活动筹备组制作一份完整中文提案《河畔周末》，共7页。虚构方案：目标是让城市新手完成一次轻松的河畔骑行。周六9:00在东门集合，9:20出发，沿河12公里，河畔驿站短休，11:00回到东门。试办20人，两名领骑和一名收尾。预算：饮水100元、保障物资180元、指引印刷60元，合计340元，不含租车。用封面、目标与活动概览、路线与时间、分工与组织、预算表、天气和安全预案、启动清单作七页。预算页使用原生比较表，路线页用三个短时间点，封面与收尾尽量简洁，每页正文适合投影，保留上述事实。不要为其他数据添加看似确定的数值。每页附口头讲稿。",
    );
  await f.getByPlaceholder("自动", { exact: true }).fill("7");
  await f.getByRole("button", { name: "AI 自定义主题", exact: true }).click();
  await f.getByRole("button", { name: "生成演示", exact: true }).click();
  await f.locator(".thumb").first().waitFor({ timeout: 85000 });
  for (let i = 0; i < 7; i++) {
    const item = f.locator(".thumb").nth(i),
      status = item.locator("small");
    for (let attempt = 0; attempt < 3; attempt++) {
      await status
        .filter({ hasText: /就绪|失败/ })
        .waitFor({ timeout: 130000 });
      if ((await status.innerText()) === "就绪") break;
      await item.locator("button").click();
      console.log(
        "Retry",
        i + 1,
        await f.locator(".stage .message").innerText(),
      );
      await f.getByRole("button", { name: "重试此页" }).click();
    }
    console.log("Page", i + 1, await status.innerText());
  }
  await f.getByText("7/7", { exact: true }).waitFor({ timeout: 20000 });
  const directory = "tests/output/showcase";
  console.log(
    "Theme",
    await f
      .getByRole("combobox", { name: "主题", exact: true })
      .locator("option:checked")
      .innerText(),
  );
  await mkdir(directory, { recursive: true });
  const dl = tab.waitForEvent("download", { timeout: 30000 });
  await f.getByRole("button", { name: "导出 PPTX" }).click();
  await (await dl).saveAs(directory + "/河畔周末-AI自定义主题.pptx");
  await f.getByText("已保存", { exact: true }).waitFor({ timeout: 30000 });
  console.log(await f.locator(".thumb button").allTextContents());
} catch (error) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(0, 1400));
  throw error;
} finally {
  await browser.close();
}
