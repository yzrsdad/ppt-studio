import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { mkdir, readFile } from "node:fs/promises";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1550, height: 1070 },
    acceptDownloads: true,
  });
  const calls = [];
  tab.on("request", (r) => {
    if (
      r.method() !== "POST" ||
      new URL(r.url()).pathname !== "/api/session/call"
    )
      return;
    const { ns, method, args } = r.postDataJSON() || {};
    if (ns === "agent" && method === "session.run")
      calls.push({
        skill: (args?.systemPrompt || "").includes(
          "PPT Master phase reference",
        ),
        attachment: args?.attachments?.[0]?.filename,
        png: args?.attachments?.[0]?.data?.startsWith("data:image/png;base64,"),
      });
  });
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  const f = tab.frameLocator("iframe").first();
  await f.getByRole("button", { name: /手动创建/ }).click();
  const stage = f.locator(".stage .canvas");
  const title = f.getByRole("textbox", { name: "页面标题" });
  const body = f.getByRole("textbox", { name: "页面正文" });
  await title.fill("季度项目汇报");
  await body.fill("正文保留，用于验证选区以外的内容。");
  const modes = f.getByRole("combobox", { name: "作用范围" });
  await modes.selectOption("slideDesign");
  const instruction = f.getByRole("textbox", { name: "修改要求" });
  const generate = f.getByRole("button", { name: "生成修改建议" });
  const proposal = f.locator(".ai-proposal");
  const apply = proposal.getByRole("button", { name: "应用修改" });
  await instruction.fill(
    "保持标题和正文完全不变。把整页背景色设置为 #EAF3FF，在页面右下角添加一个 #4269CF 的矩形（x=82, y=80, w=10, h=8）。只做这两项修改。",
  );
  await generate.click();
  await apply.waitFor({ timeout: 115000 });
  assert.equal(await stage.locator(".obj").count(), 0);
  assert.equal(await proposal.locator(".obj").count(), 1);
  await apply.click();
  assert.equal(await stage.locator(".obj").count(), 1);
  const outside = await stage.locator(".obj").first().getAttribute("style");
  assert.match(await stage.getAttribute("style"), /#EAF3FF/i);
  assert.equal(await title.inputValue(), "季度项目汇报");
  console.log("Applied whole-slide background and editable rectangle");
  await f.getByRole("button", { name: "在画布上框选", exact: true }).click();
  const selection = await stage.boundingBox();
  const at = (x, y) => [
    selection.x + selection.width * x,
    selection.y + selection.height * y,
  ];
  await tab.mouse.move(...at(0.11, 0.63));
  await tab.mouse.down();
  await tab.mouse.move(...at(0.41, 0.91), { steps: 8 });
  await tab.mouse.up();
  await f.getByAltText("框选区域截图").waitFor({ timeout: 20000 });
  assert.equal(await modes.inputValue(), "regionDesign");
  await instruction.fill(
    "只在框选区域内增加一个 #E88A25 的可编辑椭圆，坐标为 x=19, y=70, w=14, h=10。不要修改任何已有元素或文字。",
  );
  await generate.click();
  await apply.waitFor({ timeout: 115000 });
  assert.equal(await proposal.locator(".obj").count(), 2);
  await mkdir("tests/output/showcase", { recursive: true });
  await tab
    .locator("iframe")
    .first()
    .screenshot({ path: "tests/output/showcase/Slide-Studio-AI选区版式.png" });
  await apply.click();
  assert.equal(await stage.locator(".obj").count(), 2);
  assert.equal(
    await stage.locator(".obj").first().getAttribute("style"),
    outside,
  );
  assert.equal(await body.inputValue(), "正文保留，用于验证选区以外的内容。");
  const downloaded = tab.waitForEvent("download");
  await f.getByRole("button", { name: "导出 PPTX", exact: true }).click();
  const path = "tests/output/showcase/Slide-Studio-AI整页与选区.pptx";
  await (await downloaded).saveAs(path);
  const pptx = await JSZip.loadAsync(await readFile(path));
  const xml = await pptx.file("ppt/slides/slide1.xml").async("string");
  assert.match(xml, /<a:prstGeom prst="ellipse"/);
  assert.equal(
    calls.filter((x) => x.skill && x.png && x.attachment === "slide.png")
      .length >= 1,
    true,
  );
  assert.equal(
    calls.filter((x) => x.skill && x.png && x.attachment === "selection.png")
      .length >= 1,
    true,
  );
  console.log(
    "Applied bounded shape update, kept the rest unchanged and exported native shapes",
  );
} catch (error) {
  const app = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (app) console.error((await app.locator("body").innerText()).slice(-1300));
  throw error;
} finally {
  await browser.close();
}
