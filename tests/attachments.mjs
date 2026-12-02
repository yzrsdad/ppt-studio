import { chromium } from "playwright-core";
import JSZip from "jszip";
import assert from "node:assert/strict";
const stream = "BT /F1 16 Tf 40 780 Td (Project milestone August 18) Tj ET";
const bodies = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
];
let pdf = "%PDF-1.4\n",
  offsets = [];
for (let i = 0; i < bodies.length; i++) {
  offsets.push(pdf.length);
  pdf += i + 1 + " 0 obj\n" + bodies[i] + "\nendobj\n";
}
const xref = pdf.length;
pdf +=
  "xref\n0 6\n0000000000 65535 f \n" +
  offsets.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("") +
  "trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n" +
  xref +
  "\n%%EOF";
const docx = new JSZip();
docx.file(
  "word/document.xml",
  '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Record 16 attendees.</w:t></w:r></w:p></w:body></w:document>',
);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage();
  await tab.goto("http://localhost:5182");
  const f = tab.frameLocator("iframe").first();
  await f.getByLabel("上传资料", { exact: true }).setInputFiles([
    {
      name: "milestone.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(pdf),
    },
    {
      name: "attendees.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: await docx.generateAsync({ type: "nodebuffer" }),
    },
  ]);
  await f
    .getByText("attendees.docx", { exact: true })
    .waitFor({ timeout: 30000 });
  await f
    .getByText("milestone.pdf", { exact: true })
    .waitFor({ timeout: 30000 });
  await f
    .getByRole("button", { name: "移除 milestone.pdf", exact: true })
    .click();
  assert.equal(await f.getByText("milestone.pdf", { exact: true }).count(), 0);
  console.log(
    "PDF worker and DOCX extraction accepted; attachment removal verified",
  );
} catch (e) {
  const frame = browser.contexts()[0]?.pages()[0]?.frames()[1];
  if (frame)
    console.error((await frame.locator("body").innerText()).slice(0, 950));
  throw e;
} finally {
  await browser.close();
}
