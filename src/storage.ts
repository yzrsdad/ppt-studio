// Serialize repeated image bytes once. Small text snapshots stay in per-user APS KV.
const imageRefs = new Map<string, string>(),
  imageData = new Map<string, string>();
async function hash(blob: Blob) {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
  );
  return Array.from(digest, (n) => n.toString(16).padStart(2, "0")).join("");
}
export async function putFile(host, path, blob, ttlSeconds?) {
  const init = await host.files.upload_init({
    path,
    size: blob.size,
    content_type: blob.type,
    ...(ttlSeconds ? { ttl_seconds: ttlSeconds } : {}),
  });
  let response;
  for (let attempt = 0; ; attempt++) {
    try {
      response = await fetch(init.put_url, {
        method: "PUT",
        headers: init.headers || {},
        body: blob,
      });
      break;
    } catch (error) {
      if (
        attempt >= 2 ||
        !/fetch failed|failed to fetch|network/i.test(error.message)
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 650 * (attempt + 1)));
    }
  }
  if (!response.ok) throw Error("文件上传失败：HTTP " + response.status);
  await host.files.upload_finalize({ path, size: blob.size });
}
export async function readWorkspace(host, key) {
  for (let attempt = 0; ; attempt++) {
    try {
      const value = await host.storage.get({ key });
      return { restored: await unpack(host, value?.value), etag: value.etag };
    } catch (error) {
      if (
        attempt >= 2 ||
        !/fetch failed|failed to fetch|ECONNRESET|HTTP 50[234]|timed out/i.test(
          error.message,
        )
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
    }
  }
}
async function readBlob(host, path) {
  const { get_url } = await host.files.download_url({ path });
  const result = await fetch(get_url);
  if (!result.ok) throw Error("文件读取失败：HTTP " + result.status);
  return result.blob();
}
function slots(db) {
  const pages = [];
  for (const p of db.projects) {
    pages.push(...p.pages);
    for (const v of p.versions || []) pages.push(...v.content.pages);
  }
  return pages.concat(pages.flatMap((page) => page.objects || []));
}
export async function pack(host, state) {
  const db = structuredClone(state);
  for (const p of slots(db))
    for (const key of ["image", "backgroundImage"]) {
      const data = p[key];
      if (!data?.startsWith("data:") || data.length < 24000) continue;
      let path = imageRefs.get(data);
      if (!path) {
        const bytes = await (await fetch(data)).blob();
        path = "assets/" + (await hash(bytes));
        await putFile(host, path, bytes);
        imageRefs.set(data, path);
        imageData.set(path, data);
      }
      p[key] = "asset:" + path;
    }
  const blob = new Blob([JSON.stringify(db)], { type: "application/json" });
  if (blob.size < 110000) return db;
  const path = "snapshots/" + crypto.randomUUID() + ".json";
  await putFile(host, path, blob);
  return { snapshot: path };
}
export async function unpack(host, stored) {
  if (!stored) return null;
  const db = stored.snapshot
    ? JSON.parse(await (await readBlob(host, stored.snapshot)).text())
    : stored;
  for (const p of slots(db))
    for (const key of ["image", "backgroundImage"]) {
      if (!p[key]?.startsWith("asset:")) continue;
      const path = p[key].slice(6);
      if (!imageData.has(path)) {
        const blob = await readBlob(host, path);
        const data = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = () => reject(r.error);
          r.readAsDataURL(blob);
        });
        imageData.set(path, data);
        imageRefs.set(data, path);
      }
      p[key] = imageData.get(path);
    }
  return db;
}
