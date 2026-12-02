import { chromium } from "playwright-core";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const file = resolve("tests/output/voice-smoke.wav");
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--use-file-for-fake-audio-capture=" + file,
  ],
});
try {
  const tab = await browser.newPage();
  const formats = [];
  if (process.env.SLIDE_STUDIO_VOICE_MOCK === "1")
    await tab.route("**/api/session/call", async (route) => {
      const body = route.request().postDataJSON();
      if (body?.ns !== "audio" || body.method !== "transcribe")
        return route.continue();
      assert.ok(body.args.audioBase64.length > 200);
      formats.push(body.args.format);
      await route.fulfill({
        json: {
          ok: true,
          result: {
            text: "Prepare a weekend cycling presentation.",
            language: "en",
            billedCostCU: 0,
          },
        },
      });
    });
  await tab.goto(process.env.SLIDE_STUDIO_TEST_URL || "http://localhost:5182");
  const f = tab.frameLocator("iframe").first();
  await f.getByText("录音选项", { exact: true }).click();
  await f.locator(".voice-controls select").selectOption("en");
  await f.getByLabel("上传录音", { exact: true }).setInputFiles(file);
  const brief = f.getByRole("textbox", { name: "演示需求" });
  for (let i = 0; i < 120; i++) {
    if ((await brief.inputValue()).trim()) break;
    const msg = await f.getByRole("status").allTextContents();
    if (msg.length) throw new Error(msg.join(" "));
    await tab.waitForTimeout(500);
  }
  assert.match(await brief.inputValue(), /cycling/i);
  const uploadText = await brief.inputValue();
  await brief.fill("");
  const permission = await tab.locator("iframe").first().getAttribute("allow");
  console.log(JSON.stringify({ uploadText, permission }));
  await f.getByRole("button", { name: "语音输入", exact: true }).click();
  await f
    .getByRole("button", { name: "停止录音", exact: true })
    .waitFor({ timeout: 10000 });
  await tab.waitForTimeout(4800);
  await f.getByRole("button", { name: "停止录音", exact: true }).click();
  for (let i = 0; i < 120; i++) {
    if ((await brief.inputValue()).trim()) break;
    const msg = await f.getByRole("status").allTextContents();
    if (msg.length) throw new Error(msg.join(" "));
    await tab.waitForTimeout(500);
  }
  assert.match(await brief.inputValue(), /cycling/i);
  if (process.env.SLIDE_STUDIO_VOICE_MOCK === "1")
    assert.deepEqual(formats, ["wav", "webm"]);
  console.log(
    "Microphone capture -> transcription bridge -> editable description:",
    await brief.inputValue(),
  );
} catch (e) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(0, 800));
  throw e;
} finally {
  await browser.close();
}
