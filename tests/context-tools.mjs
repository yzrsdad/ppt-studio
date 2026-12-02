import { chromium } from "playwright-core";
import JSZip from "jszip";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1550, height: 1070 },
    acceptDownloads: true,
  });
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  const f = tab.frameLocator("iframe").first();
  const screenshots = "tests/output/showcase";
  await mkdir(screenshots, { recursive: true });
  const html = f.locator("html");
  await f.getByRole("heading", { name: "创建演示文稿" }).waitFor();
  const hostTheme = tab.locator("#ctx-theme");
  await f.locator(".path-choice:not(:disabled)").first().waitFor();
  const start = await html.getAttribute("data-studio-theme");
  await hostTheme.click();
  await f
    .locator(
      'html[data-studio-theme="' + (start === "dark" ? "light" : "dark") + '"]',
    )
    .waitFor();
  if (start !== "dark")
    await f.getByRole("button", { name: "切换到浅色" }).click();
  assert.equal(await html.getAttribute("data-studio-theme"), "light");
  await f.getByText("文稿设置与图片", { exact: true }).click();
  await f.locator(".reference-images summary").click();
  const png = await tab.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 38;
    const draw = canvas.getContext("2d");
    draw.fillStyle = "#dee7ff";
    draw.fillRect(0, 0, 64, 38);
    draw.fillStyle = "#a8bdf5";
    draw.fillRect(35, 0, 29, 38);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  const image = {
    name: "reference.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  };
  await f.getByLabel("添加参考图片", { exact: true }).setInputFiles(image);
  await f.getByAltText("reference.png").waitFor();
  await f
    .locator(".reference-images")
    .screenshot({ path: screenshots + "/Slide-Studio-参考图片.png" });
  await f.getByRole("button", { name: "移除参考图片" }).click();
  assert.equal(await f.getByAltText("reference.png").count(), 0);
  await f.getByRole("button", { name: "旅行与行程计划", exact: true }).click();
  const template = tab.waitForEvent("download");
  await f.getByRole("link", { name: "下载原版 PPTX" }).click();
  assert.match((await template).suggestedFilename(), /\.pptx$/);
  await f.getByRole("button", { name: /手动创建/ }).click();
  const ribbon = f.getByRole("navigation", { name: "演示文稿功能区" });
  const click = (name) =>
    ribbon.getByRole("button", { name, exact: true }).click();
  const canvas = f.locator(".stage .canvas");
  await f.getByRole("textbox", { name: "页面标题" }).fill("画布工具演示");
  await click("插入");
  await click("插入文本框");
  assert.equal(
    await ribbon
      .getByRole("button", { name: "文本工具", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await ribbon
    .getByRole("combobox", { name: "文本框字体" })
    .selectOption("KaiTi");
  await click("文本框加粗");
  assert.match(
    await canvas.locator(".obj").first().getAttribute("style"),
    /KaiTi/,
  );
  assert.equal(
    await ribbon
      .getByRole("button", { name: "文本框加粗" })
      .getAttribute("aria-pressed"),
    "true",
  );
  await click("插入");
  await ribbon.getByText("形状", { exact: true }).click();
  await click("插入矩形");
  await ribbon.getByRole("button", { name: "绘图工具", exact: true }).waitFor();
  await ribbon.getByLabel("形状填充色").fill("#18a075");
  assert.match(
    await canvas.locator(".obj.selected .obj-surface").getAttribute("style"),
    /18a075|24, 160, 117/,
  );
  await f.getByLabel("当前页图片", { exact: true }).setInputFiles(image);
  await canvas.getByAltText("页面插图", { exact: true }).click();
  await ribbon.getByRole("button", { name: "图片工具", exact: true }).waitFor();
  await ribbon.getByText("大小与裁剪", { exact: true }).click();
  await ribbon.getByRole("spinbutton", { name: "图片四边裁剪" }).fill("10");
  await click("应用裁剪");
  const context = f.getByRole("menu", { name: "画布操作" });
  const showMenu = () =>
    canvas.click({ button: "right", position: { x: 18, y: 18 } });
  const command = (name) =>
    context.getByRole("menuitem", { name, exact: true });
  await showMenu();
  assert.equal(await command("删除背景图片").isDisabled(), true);
  const picker = tab.waitForEvent("filechooser");
  await command("添加背景图片").click();
  await (await picker).setFiles(image);
  await canvas.evaluate(
    (el) =>
      new Promise((resolve) => {
        if (el.style.backgroundImage) return resolve(true);
        const observer = new MutationObserver(() => {
          if (el.style.backgroundImage) {
            observer.disconnect();
            resolve(true);
          }
        });
        observer.observe(el, { attributes: true });
      }),
  );
  await showMenu();
  const backgroundFile = tab.waitForEvent("download");
  await command("背景另存为图片").click();
  assert.match((await backgroundFile).suggestedFilename(), /背景\.png$/);
  await showMenu();
  await command("剪切背景图片").click();
  assert.equal(await canvas.evaluate((el) => el.style.backgroundImage), "");
  await showMenu();
  await command("粘贴为背景").click();
  await f.locator('.stage .canvas[style*="background-image"]').waitFor();
  await showMenu();
  await command("设置背景格式").click();
  await ribbon.getByRole("combobox", { name: "页版式" }).waitFor();
  assert.equal(
    await ribbon
      .getByRole("button", { name: "设计", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  const exported = tab.waitForEvent("download");
  await f.getByRole("button", { name: "导出 PPTX", exact: true }).click();
  const deck = screenshots + "/Slide-Studio-画布工具.pptx";
  await (await exported).saveAs(deck);
  const zip = await JSZip.loadAsync(await readFile(deck));
  const xml = await zip.file("ppt/slides/slide1.xml").async("string");
  assert.match(xml, /<p:bg>[\s\S]*?<a:blipFill\b[^>]*>/);
  assert.match(xml, /typeface="KaiTi"/);
  await f.getByRole("button", { name: "切换到深色" }).click();
  assert.equal(await html.getAttribute("data-studio-theme"), "dark");
  for (const panel of [".slides-pane", ".ai-pane"]) {
    assert.equal(
      await f
        .locator(panel)
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(36, 32, 49)",
    );
  }
  await showMenu();
  await tab
    .locator("iframe")
    .first()
    .screenshot({ path: screenshots + "/Slide-Studio-画布右键菜单.png" });
  await command("更改背景图片").press("Escape");
  assert.equal(await context.count(), 0);
  await showMenu();
  await command("删除背景图片").click();
  assert.equal(await canvas.evaluate((el) => el.style.backgroundImage), "");
  console.log(
    "Theme events, upload, download icon, contextual tools, image clipboard, background format and native PPTX export passed",
  );
} finally {
  await browser.close();
}
