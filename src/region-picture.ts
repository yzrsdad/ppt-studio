import { putFile } from "./storage";

export async function createPictureProposal(host, original, prompt) {
  if (!host?.image?.editAwait)
    throw Error("当前 Anna 工作台未接通图片编辑服务。");
  const originalBlob = await (await fetch(original)).blob();
  const path =
    "image-edit-input/" +
    crypto.randomUUID() +
    (originalBlob.type === "image/jpeg" ? ".jpg" : ".png");
  let get_url,
    temporaryObject = false;
  try {
    try {
      await putFile(host, path, originalBlob, 600);
      temporaryObject = true;
      ({ get_url } = await host.files.download_url({ path, ttl_seconds: 600 }));
    } catch (error) {
      if (
        !/fetch failed|failed to fetch|network|not_implemented/i.test(
          error.message,
        ) ||
        originalBlob.size > 8 * 1024 * 1024
      )
        throw error;
      const uploaded = await host.upload.inline({
        filename: path.split("/").at(-1),
        mime_type: originalBlob.type,
        content_b64: original.split(",")[1],
        purpose: "image_input",
      });
      get_url = uploaded.download_url;
    }
    const job = await host.image.editAwait(
      {
        image_url: get_url,
        prompt,
        n: 1,
        output_format: "png",
        idempotencyKey: crypto.randomUUID(),
      },
      { timeoutMs: 240000 },
    );
    const url = job.result?.images?.[0]?.url;
    if (job.state !== "succeeded" || !url)
      throw Error(job.error?.message || "未收到图片编辑结果。");
    const response = await fetch(url);
    if (!response.ok) throw Error("无法读取图片编辑结果。");
    const blob = await response.blob();
    const bitmap = await createImageBitmap(blob);
    const imageRatio = bitmap.width / bitmap.height;
    bitmap.close();
    const image = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return { image, imageRatio };
  } catch (error) {
    if (/file_download_error|Failed to download the file/i.test(error.message))
      throw new Error("Anna 图片服务暂时无法读取上传件，请稍后重试。");
    throw error;
  } finally {
    if (temporaryObject) await host.files.delete({ path }).catch(() => {});
  }
}
