import JSZip from "jszip";
import { readImage } from "./image-file";

export const masterAssetUrl = (file: string) =>
  new URL("./master-assets/" + file, import.meta.url).href;
let manifestPromise;
const packages = new Map();
export function loadMasterAssets() {
  return (manifestPromise ||= fetch(masterAssetUrl("index.json"))
    .then(async (response) => {
      if (!response.ok) throw Error("无法加载 PPT Master 素材索引。");
      return response.json();
    })
    .catch((error) => {
      manifestPromise = null;
      throw error;
    }));
}
function archive(name: string) {
  if (!packages.has(name)) {
    packages.set(
      name,
      fetch(masterAssetUrl(name + ".zip"))
        .then(async (response) => {
          if (!response.ok) throw Error("无法加载 PPT Master 素材包。");
          return JSZip.loadAsync(await response.arrayBuffer());
        })
        .catch((error) => {
          packages.delete(name);
          throw error;
        }),
    );
  }
  return packages.get(name);
}
export async function readMasterAsset(entry, forDisplay = false) {
  const source = await archive(entry.package);
  const file = source.file(entry.id);
  if (!file) throw Error("素材文件缺失。");
  if (!forDisplay || entry.type !== "image/svg+xml")
    return new Blob([await file.async("uint8array")], { type: entry.type });

  const doc = new DOMParser().parseFromString(
    await file.async("string"),
    "image/svg+xml",
  );
  const svg = doc.documentElement;
  if (svg.localName !== "svg") throw Error("素材 SVG 无法读取。");
  const box = svg.getAttribute("viewBox")?.trim().split(/[ ,]+/).map(Number);
  const width = box?.[2] || parseFloat(svg.getAttribute("width")) || 100;
  const height = box?.[3] || parseFloat(svg.getAttribute("height")) || 100;
  const scale =
    (entry.category === "icons" ? 224 : 1280) / Math.max(width, height);
  svg.setAttribute("width", String(Math.max(1, Math.round(width * scale))));
  svg.setAttribute("height", String(Math.max(1, Math.round(height * scale))));
  if (!box) svg.setAttribute("viewBox", [0, 0, width, height].join(" "));

  const ns = "http://www.w3.org/1999/xlink";
  const elements = Array.from(svg.querySelectorAll("image"));
  await Promise.all(
    elements.map(async (node) => {
      const href = node.getAttribute("href") || node.getAttributeNS(ns, "href");
      if (!href || href.startsWith("data:image/")) return;
      node.removeAttribute("href");
      node.removeAttributeNS(ns, "href");
      const segments = entry.id.split("/").slice(0, -1);
      if (/^[a-z][a-z0-9+.-]*:|^\//i.test(href)) return;
      for (const piece of href.split("/")) {
        if (piece === "..") segments.pop();
        else if (piece && piece !== ".") segments.push(piece);
      }
      const path = segments.join("/");
      const image = source.file(path);
      const kind = { png: "png", jpg: "jpeg", jpeg: "jpeg", webp: "webp" }[
        path.split(".").at(-1)?.toLowerCase()
      ];
      if (image && kind)
        node.setAttribute(
          "href",
          "data:image/" + kind + ";base64," + (await image.async("base64")),
        );
    }),
  );
  return new Blob([new XMLSerializer().serializeToString(svg)], {
    type: entry.type,
  });
}
export async function rasterMasterAsset(entry) {
  const blob = await readMasterAsset(entry, true);
  if (blob.type !== "image/svg+xml") return readImage(blob, 1400);
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d").drawImage(image, 0, 0);
    return {
      data: canvas.toDataURL("image/png"),
      ratio: canvas.width / canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function shortlistMasterIcons(prompt) {
  if (!/图标|\bicons?\b|pictogram/i.test(prompt)) return [];
  const { entries } = await loadMasterAssets();
  const aliases = {
    搜索: "search",
    安全: "shield",
    数据: "database",
    趋势: "trending-up",
    用户: "user",
    团队: "users",
    时间: "clock",
    增长: "trending-up",
    地球: "world",
    网络: "network",
    教育: "school",
    云: "cloud",
    咖啡: "coffee",
    目标: "target",
    灯泡: "bulb",
    产品: "package",
    飞机: "plane",
    钱: "coins",
    检查: "circle-check",
  };
  const keys = [
    ...new Set([
      ...Object.entries(aliases)
        .filter(([term]) => prompt.includes(term))
        .map(([, icon]) => icon),
      ...(prompt.toLowerCase().match(/[a-z][a-z-]+/g) || []),
      "target",
      "chart-bar",
      "check",
      "users",
      "bulb",
      "arrow-right",
    ]),
  ];
  const byName = new Map(
    entries
      .filter((entry) => entry.group === "tabler-outline")
      .map((entry) => [
        entry.id
          .split("/")
          .at(-1)
          .replace(/\.svg$/, ""),
        entry,
      ]),
  );
  return keys
    .flatMap((key) => (byName.has(key) ? [byName.get(key)] : []))
    .slice(0, 10);
}
