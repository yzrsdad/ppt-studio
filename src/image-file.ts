export async function readImage(file: Blob, longestSide = 2000) {
  if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024)
    throw Error("请选择不超过 20 MB 的图片。");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error("图片无法解码。");
  });
  try {
    const scale = Math.min(
      1,
      longestSide / Math.max(bitmap.width, bitmap.height),
    );
    const output = document.createElement("canvas");
    output.width = Math.max(1, Math.round(bitmap.width * scale));
    output.height = Math.max(1, Math.round(bitmap.height * scale));
    output
      .getContext("2d")
      .drawImage(bitmap, 0, 0, output.width, output.height);
    return {
      data: output.toDataURL("image/png"),
      ratio: output.width / output.height,
    };
  } finally {
    bitmap.close();
  }
}

export async function pngBlob(data: string) {
  const source = await (await fetch(data)).blob();
  if (source.type === "image/png") return source;
  return (await fetch((await readImage(source)).data)).blob();
}
