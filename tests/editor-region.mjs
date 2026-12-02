import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1550, height: 1070 },
    acceptDownloads: true,
  });
  const uploads = [];
  tab.on("request", (r) => {
    if (
      r.method() === "POST" &&
      new URL(r.url()).pathname === "/api/session/call"
    ) {
      const { ns, method, args } = r.postDataJSON() || {};
      if (ns === "agent" && method === "session.run" && args?.attachments?.[0])
        uploads.push({
          mime: args.attachments[0].type,
          png: args.attachments[0].data?.startsWith("data:image/png;base64,"),
        });
    }
  });
  tab.on("pageerror", (e) => console.error("UI error", e.message));
  tab.on("dialog", (d) => d.accept());
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  const iframe = tab.locator("iframe").first(),
    f = iframe.contentFrame();
  await f.getByRole("button", { name: /手动创建/ }).click();
  await f.getByRole("textbox", { name: "项目名称" }).fill("编辑器框选验收");
  const title = f.getByRole("textbox", { name: "页面标题" }),
    body = f.getByRole("textbox", { name: "页面正文" });
  await title.fill("夏季回顾：原标题");
  await body.fill("正文保持原样。");
  await f.getByRole("button", { name: "新建幻灯片", exact: true }).click();
  await title.fill("第二页标题");
  assert.equal(await f.locator(".thumb-preview .thumb-canvas").count(), 2);
  assert.match(
    await f.locator(".thumb").nth(1).locator(".thumb-preview").innerText(),
    /第二页标题/,
  );
  await f.locator(".thumb button").first().click();
  const strip = f.getByRole("navigation", { name: "演示文稿功能区" });
  await strip.getByRole("button", { name: "插入", exact: true }).click();
  await strip.getByText("形状", { exact: true }).click();
  await strip.getByRole("button", { name: "插入椭圆", exact: true }).click();
  assert.equal(await f.locator(".stage .obj").count(), 1);
  await strip.getByRole("button", { name: "排列", exact: true }).click();
  await strip
    .getByRole("button", { name: "复制所选对象", exact: true })
    .click();
  assert.equal(await f.locator(".stage .obj").count(), 2);
  await strip
    .getByRole("button", { name: "删除对象", exact: true })
    .click();
  await strip.getByRole("button", { name: "开始", exact: true }).click();
  await f.getByRole("button", { name: "在画布上框选", exact: true }).click();
  const area = await title.boundingBox();
  await tab.mouse.move(area.x + 2, area.y + 2);
  await tab.mouse.down();
  await tab.mouse.move(area.x + area.width - 3, area.y + area.height - 3, {
    steps: 10,
  });
  await tab.mouse.up();
  const crop = f.getByAltText("框选区域截图");
  await crop.waitFor({ timeout: 20000 });
  assert.match(await crop.getAttribute("src"), /^data:image\/png;base64,/);
  await f.getByRole("combobox", { name: "作用范围" }).selectOption("region");
  assert.match(
    await f.locator(".region-preview figcaption").innerText(),
    /1 个可编辑字段/,
  );
  const nonempty = await crop.evaluate(async (el) => {
    await el.decode();
    const cv = document.createElement("canvas");
    cv.width = el.naturalWidth;
    cv.height = el.naturalHeight;
    const ctx = cv.getContext("2d");
    ctx.drawImage(el, 0, 0);
    const a = ctx.getImageData(0, 0, cv.width, cv.height).data;
    let min = 255,
      max = 0;
    for (let i = 0; i < a.length; i += 4) {
      min = Math.min(min, a[i]);
      max = Math.max(max, a[i]);
    }
    return max - min > 20;
  });
  assert.ok(nonempty, "框选截图应包含可见文字");
  await f
    .getByRole("textbox", { name: "修改要求" })
    .fill(
      "把框选标题精确替换为：夏季活动复盘。只返回替换后的文字，保留其他内容。",
    );
  await f.getByRole("button", { name: "生成修改建议" }).click();
  const apply = f.getByRole("button", { name: "应用修改" });
  await apply.waitFor({ timeout: 120000 });
  await f.locator("body").evaluate(() => window.scrollTo(0, 0));
  await iframe.screenshot({
    path: "tests/output/showcase/Slide-Studio-框选编辑器.png",
  });
  await apply.click();
  assert.match(await title.inputValue(), /夏季活动复盘/);
  assert.equal(await body.inputValue(), "正文保持原样。");
  assert.deepEqual(uploads, [{ mime: "image/png", png: true }]);
  await f.getByText("已保存", { exact: true }).waitFor({ timeout: 40000 });
  const file = tab.waitForEvent("download");
  await f.getByRole("button", { name: "导出 PPTX" }).click();
  await (await file).saveAs("tests/output/showcase/编辑器-区域修改样稿.pptx");
  await f.getByRole("button", { name: "撤销", exact: true }).click();
  assert.equal(await title.inputValue(), "夏季回顾：原标题");
  assert.equal(await body.inputValue(), "正文保持原样。");
  console.log(
    JSON.stringify({
      thumbnails: 2,
      imageAttachment: uploads[0],
      outsideRegionIntact: true,
      undo: true,
    }),
  );
} catch (error) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(-1550));
  throw error;
} finally {
  await browser.close();
}
