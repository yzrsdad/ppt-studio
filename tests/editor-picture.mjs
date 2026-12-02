import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1450, height: 1050 },
  });
  await tab.goto("http://localhost:5183/");
  const f = tab.frameLocator("iframe").first();
  await f.getByRole("button", { name: /手动创建/ }).click();
  await f.getByRole("textbox", { name: "项目名称" }).fill("图片编辑验收");
  const bytes = await tab.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "#e84b61";
    ctx.beginPath();
    ctx.arc(256, 256, 150, 0, Math.PI * 2);
    ctx.fill();
    return c.toDataURL("image/png").split(",")[1];
  });
  await f
    .locator(".stage input[type=file]")
    .setInputFiles({
      name: "shape.png",
      mimeType: "image/png",
      buffer: Buffer.from(bytes, "base64"),
    });
  const img = f.locator(".stage .zoom-frame").getByAltText("页面插图");
  await img.waitFor();
  await f.getByText("已保存", { exact: true }).waitFor({ timeout: 35000 });
  const hide = f.getByRole("button", { name: "关闭", exact: true });
  if (await hide.count()) await hide.click();
  const old = await img.getAttribute("src");
  await f.getByRole("button", { name: "在画布上框选", exact: true }).click();
  const r = await img.boundingBox();
  await tab.mouse.move(r.x + 1, r.y + 1);
  await tab.mouse.down();
  await tab.mouse.move(r.x + r.width - 1, r.y + r.height - 1, { steps: 8 });
  await tab.mouse.up();
  await f
    .getByRole("button", { name: "AI 修改选中图片" })
    .waitFor({ timeout: 20000 });
  await f
    .getByRole("textbox", { name: "修改要求" })
    .fill("把红色圆形改为蓝色。保持白色背景、圆形位置、画面比例及整体构图。");
  await f.getByRole("button", { name: "AI 修改选中图片" }).click();
  const preview = f.getByAltText("AI 图片修改预览");
  for (let i = 0; i < 125 && !(await preview.isVisible()); i++) {
    const status = await f.getByRole("status").allTextContents();
    if (status.length) throw Error(status.join(" "));
    await tab.waitForTimeout(1000);
  }
  await preview.waitFor({ timeout: 8000 });
  assert.notEqual(await preview.getAttribute("src"), old);
  assert.equal(await img.getAttribute("src"), old);
  await f.getByRole("button", { name: "应用修改" }).click();
  assert.notEqual(await img.getAttribute("src"), old);
  console.log("Real Anna image edit preview and image-only apply passed");
} catch (e) {
  const inner = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (inner)
    console.error((await inner.locator("body").innerText()).slice(-1100));
  throw e;
} finally {
  await browser.close();
}
