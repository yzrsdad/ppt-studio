import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { resolve } from "node:path";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({
    viewport: { width: 1500, height: 1024 },
  });
  tab.setDefaultTimeout(65000);
  const convertCalls = [];
  tab.on("request", (request) => {
    if (
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/session/call"
    ) {
      const { ns, method, args } = request.postDataJSON() || {};
      if (
        ns === "tools" &&
        method === "invoke" &&
        args?.method === "convert_legacy_powerpoint"
      )
        convertCalls.push(args.args.extension);
    }
  });
  const f = tab.frameLocator("iframe").first();
  const fixture = (file) => resolve("tests/output/powerpoint-import", file);
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5183/");
  for (const [file, name] of [
    ["Current template.potx", "Current template"],
    ["Legacy template.pot", "Legacy template"],
  ]) {
    await f
      .getByLabel("上传个人 PPT 模板", { exact: true })
      .setInputFiles(fixture(file));
    await f.getByRole("button", { name, exact: true }).waitFor();
    assert.equal(
      await f
        .getByRole("button", { name, exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
  }
  for (const file of ["Strict deck.pptx", "Legacy test.ppt"]) {
    await f
      .getByLabel("导入已有 PPT", { exact: true })
      .setInputFiles(fixture(file));
    const editing = f.getByRole("textbox", { name: "页面标题", exact: true });
    await editing.waitFor();
    assert.equal(await editing.inputValue(), "PowerPoint compatibility");
    await f.getByRole("button", { name: "← 项目" }).click();
  }
  assert.deepEqual(convertCalls, ["pot", "ppt"]);
  console.log("Actual PowerPoint POTX, POT, Strict PPTX and legacy PPT passed");
} catch (error) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(0, 350));
  throw error;
} finally {
  await browser.close();
}
