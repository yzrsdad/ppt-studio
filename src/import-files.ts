import JSZip from "jszip";
import { blank } from "./model";
import { contrasting, mix } from "./themes";
import { readImage } from "./image-file";
import { createSlideObject } from "./objects";

const MAX_FILE = 20 * 1024 * 1024;
const MAX_TEXT = 16000;
const descendants = (node, name) =>
  Array.from(node?.getElementsByTagNameNS("*", name) || []) as Element[];
const first = (node, name) => descendants(node, name)[0];
const child = (node, name) =>
  Array.from(node?.children || []).find(
    (c: Element) => c.localName === name,
  ) as Element | undefined;
const val = (node, key) => node?.getAttribute(key);
const text = (node, name = "t") =>
  descendants(node, name)
    .map((el) => el.textContent || "")
    .join("");
const xml = (value) => {
  const doc = new DOMParser().parseFromString(value, "application/xml");
  if (first(doc, "parsererror")) throw Error("文档 XML 损坏。");
  return doc.documentElement;
};
const powerPointExtension = /\.(pptx?|potx?|ppsx?|pptm|potm|ppsm)$/i;
const rootName = (name) =>
  name.replace(powerPointExtension, "").replace(/\.(pdf|docx)$/i, "");
const relationshipAttribute = (node, key) =>
  Array.from(node?.attributes || []).find(
    (attribute: Attr) =>
      attribute.localName === key &&
      attribute.namespaceURI?.endsWith("/relationships"),
  )?.value || val(node, "r:" + key);
const relationId = (node) => relationshipAttribute(node, "id");
const rgb = (node, fallback) => {
  const v = val(first(node, "srgbClr"), "val");
  return /^[0-9a-f]{6}$/i.test(v) ? "#" + v : fallback;
};
const relative = (dir, target) => {
  const path = target.startsWith("/") ? [] : dir.split("/").filter(Boolean);
  for (const part of target.split("/")) {
    if (part === "..") {
      path.pop();
      continue;
    }
    if (part && part !== ".") {
      try {
        path.push(decodeURIComponent(part));
      } catch {
        path.push(part);
      }
    }
  }
  return path.join("/");
};
async function zipFile(file) {
  if (file.size > MAX_FILE) throw Error("文件超过 20 MB。");
  try {
    return await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw Error("无法读取这个文件。请确认文件完整且未加密。");
  }
}
async function get(zip, path) {
  const entry = zip.file(path);
  if (!entry) throw Error("缺少文档部件 " + path);
  const str = await entry.async("string");
  if (str.length > 8e6) throw Error("文档内容过大。");
  return xml(str);
}
async function relationMap(zip, path) {
  if (!zip.file(path)) return new Map();
  return new Map(
    descendants(await get(zip, path), "Relationship")
      .filter((r) => val(r, "TargetMode") !== "External")
      .map((r) => [val(r, "Id"), val(r, "Target")]),
  );
}
function lines(shape) {
  return descendants(child(shape, "txBody"), "p")
    .map((p) => text(p))
    .filter(Boolean)
    .join("\n");
}
function shapeBox(shape, width, height) {
  const xform =
    child(child(shape, "spPr"), "xfrm") ||
    child(child(shape, "grpSpPr"), "xfrm") ||
    child(shape, "xfrm");
  const off = child(xform, "off"),
    ext = child(xform, "ext");
  if (!off || !ext) return null;
  return [
    (Number(val(off, "x")) / width) * 100,
    (Number(val(off, "y")) / height) * 100,
    (Number(val(ext, "cx")) / width) * 100,
    (Number(val(ext, "cy")) / height) * 100,
  ];
}
function textStyle(shape, ink) {
  const tx = child(shape, "txBody"),
    prop = first(tx, "rPr"),
    para = first(tx, "pPr");
  const raw = Number(val(prop, "sz")) / 100;
  return {
    color: rgb(child(prop, "solidFill"), ink),
    size: raw || 20,
    align: { ctr: "center", r: "right" }[val(para, "algn")] || "left",
  };
}
const pctInches = ([x, y, w, h]) => [
  (x * 13.3333) / 100,
  (y * 7.5) / 100,
  (w * 13.3333) / 100,
  (h * 7.5) / 100,
];
function artOf(shapes, width, height) {
  return shapes.flatMap((s) => {
    const box = shapeBox(s, width, height),
      spPr = child(s, "spPr"),
      color = rgb(child(spPr, "solidFill"), null);
    if (!box || !color || lines(s)) return [];
    const [x, y, w, h] = box,
      geom = val(child(spPr, "prstGeom"), "prst");
    if (w >= 99 && h >= 99) return [];
    if (!["rect", "ellipse", "roundRect"].includes(geom)) return [];
    return [{ x, y, w, h, color, type: geom }];
  });
}
function palette(tree, shapes, width, height) {
  const direct = rgb(first(tree, "bg"), null);
  const bg =
    direct ||
    shapes
      .map((s) => ({
        box: shapeBox(s, width, height),
        color: rgb(child(child(s, "spPr"), "solidFill"), null),
      }))
      .find((s) => s.color && s.box?.[2] >= 99 && s.box?.[3] >= 99)?.color ||
    "#ffffff";
  return { bg, ink: contrasting(bg) };
}
function relsFor(path) {
  const split = path.lastIndexOf("/");
  return path.slice(0, split + 1) + "_rels/" + path.slice(split + 1) + ".rels";
}
async function relatedPart(zip, path, kind) {
  if (!path || !zip.file(relsFor(path))) return null;
  const relation = descendants(
    await get(zip, relsFor(path)),
    "Relationship",
  ).find(
    (entry) =>
      val(entry, "Type")?.endsWith("/" + kind) &&
      val(entry, "TargetMode") !== "External",
  );
  if (!relation) return null;
  const linkedPath = relative(
    path.split("/").slice(0, -1).join("/"),
    val(relation, "Target"),
  );
  return zip.file(linkedPath)
    ? { path: linkedPath, node: await get(zip, linkedPath) }
    : null;
}
function colorValue(node, theme = {}, fallback = null) {
  if (!node) return fallback;
  const simple = child(node, "srgbClr") || child(node, "sysClr");
  const hex = val(simple, "lastClr") || val(simple, "val");
  const scheme = val(child(node, "schemeClr"), "val");
  return /^[0-9a-f]{6}$/i.test(hex) ? "#" + hex : theme[scheme] || fallback;
}
function themeTokens(part, master) {
  const colors = Object.fromEntries(
    Array.from(first(part, "clrScheme")?.children || []).map(
      (node: Element) => [node.localName, colorValue(node)],
    ),
  );
  const map = first(master, "clrMap");
  for (const [key, fallback] of Object.entries({
    bg1: "lt1",
    bg2: "lt2",
    tx1: "dk1",
    tx2: "dk2",
  })) {
    colors[key] = colors[val(map, key) || fallback];
  }
  return colors;
}
async function embeddedPicture(zip, link, path, relations) {
  const id = relationshipAttribute(link, "embed");
  const target = relations.get(id);
  if (!target) return null;
  const member = relative(path.split("/").slice(0, -1).join("/"), target);
  const ext = member.split(".").at(-1).toLowerCase();
  const mime = {
    jpeg: "image/jpeg",
    jpg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    bmp: "image/bmp",
    webp: "image/webp",
  }[ext];
  const entry = zip.file(member);
  if (!mime || !entry) return null;
  const bytes = await entry.async("uint8array");
  if (bytes.length > 6e6) return null;
  try {
    const image = await readImage(new Blob([bytes], { type: mime }));
    return { image: image.data, imageRatio: image.ratio };
  } catch {
    return null;
  }
}
const placeholder = (shape) => first(shape, "ph");
function inheritedPlaceholder(shape, source) {
  const ph = placeholder(shape);
  if (!ph || !source) return null;
  const shapes = descendants(first(source, "spTree"), "sp");
  const index = val(ph, "idx");
  return (
    (index && shapes.find((s) => val(placeholder(s), "idx") === index)) ||
    shapes.find(
      (s) =>
        placeholder(s) &&
        (val(placeholder(s), "type") || "body") === (val(ph, "type") || "body"),
    )
  );
}
function formatFor(shape, parents, colors, width, isTitle) {
  const bodies = [shape, ...parents]
    .map((node) => child(node, "txBody"))
    .filter(Boolean);
  const props = bodies.flatMap((tx) =>
    [first(tx, "rPr"), first(tx, "defRPr")].filter(Boolean),
  );
  const prop = (key) =>
    props.map((node) => val(node, key)).find((value) => value != null);
  const para = bodies.map((tx) => first(tx, "pPr")).filter(Boolean);
  const face = props
    .map(
      (node) =>
        val(child(node, "ea"), "typeface") ||
        val(child(node, "latin"), "typeface"),
    )
    .find((font) => font && !font.startsWith("+"));
  const ink =
    props
      .map((node) => colorValue(child(node, "solidFill"), colors))
      .find(Boolean) ||
    colors.tx1 ||
    "#262838";
  const align = para.map((node) => val(node, "algn")).find(Boolean);
  const size =
    (Number(prop("sz")) / 100 || (isTitle ? 36 : 20)) * (12192000 / width);
  return {
    ink,
    align: { ctr: "center", r: "right", just: "justify" }[align] || "left",
    font: face || "Microsoft YaHei",
    size,
    bold:
      prop("b") === "1" ||
      (prop("b") == null && isTitle && !!placeholder(shape)),
    italic: prop("i") === "1",
    underline: !!prop("u") && prop("u") !== "none",
  };
}
const boxData = ([x, y, w, h]) => ({ x, y, w, h });
const shapeNodes = (sheet) =>
  Array.from(first(sheet, "spTree")?.children || []) as Element[];
function groupShapes(nodes, width, height, map = (box) => box) {
  return nodes.flatMap((node) => {
    const box = shapeBox(node, width, height);
    if (node.localName !== "grpSp") return [{ node, box: box && map(box) }];
    const transform = child(child(node, "grpSpPr"), "xfrm");
    const childOff = child(transform, "chOff"),
      childExt = child(transform, "chExt");
    const childW = Number(val(childExt, "cx")),
      childH = Number(val(childExt, "cy"));
    if (!box || !childW || !childH) return [];
    return groupShapes(
      Array.from(node.children),
      width,
      height,
      ([x, y, w, h]) =>
        map([
          box[0] +
            (((x * width) / 100 - Number(val(childOff, "x"))) * box[2]) /
              childW,
          box[1] +
            (((y * height) / 100 - Number(val(childOff, "y"))) * box[3]) /
              childH,
          (((w * width) / 100) * box[2]) / childW,
          (((h * height) / 100) * box[3]) / childH,
        ]),
    );
  });
}

async function readEditableLayout(
  zip,
  sheet,
  path,
  width,
  height,
  titleNode,
  bodyNode,
  layoutType,
) {
  const layout =
    sheet.localName === "sldLayout"
      ? { path, node: sheet }
      : await relatedPart(zip, path, "slideLayout");
  const master = await relatedPart(zip, layout?.path, "slideMaster");
  const theme = await relatedPart(zip, master?.path, "theme");
  const colors = themeTokens(theme?.node, master?.node);
  const inherited = (node) => {
    const local = inheritedPlaceholder(node, layout?.node);
    const above = inheritedPlaceholder(local || node, master?.node);
    return [local, above].filter(Boolean);
  };
  const source = {
    ...blank(lines(titleNode)),
    body: lines(bodyNode),
    layout: layoutType,
    visual: "text",
    importedLayout: true,
    boxes: {},
    layers: {},
    objects: [],
    align: {},
    marks: {},
  };
  const backgrounds = [{ node: sheet, path }, layout, master].filter(Boolean);
  for (const level of backgrounds) {
    const background = first(level.node, "bg");
    if (!background) continue;
    const references = await relationMap(zip, relsFor(level.path));
    const direct = await embeddedPicture(
      zip,
      first(background, "blip"),
      level.path,
      references,
    );
    if (direct) source.backgroundImage = direct.image;
    source.background =
      colorValue(first(background, "solidFill"), colors) ||
      colorValue(first(background, "bgRef"), colors);
    if (source.background || source.backgroundImage) break;
  }
  source.background ||= colors.bg1 || "#ffffff";

  const renderingSources = [
    ...(val(sheet, "showMasterSp") === "0" ||
    val(layout?.node, "showMasterSp") === "0"
      ? []
      : [master]),
    ...(sheet === layout?.node ? [] : [layout]),
    { node: sheet, path },
  ].filter(Boolean);
  let layer = 0;
  for (const level of renderingSources) {
    const isSlide = level.node === sheet;
    const relations = await relationMap(zip, relsFor(level.path));
    for (const { node, box } of groupShapes(
      shapeNodes(level.node),
      width,
      height,
    )) {
      if (!isSlide && placeholder(node)) continue;
      const parents = isSlide ? inherited(node) : [];
      const bounds =
        box ||
        parents.map((parent) => shapeBox(parent, width, height)).find(Boolean);
      if (!bounds?.every(Number.isFinite) || bounds[2] <= 0 || bounds[3] <= 0)
        continue;
      const geometry = boxData(bounds);
      const order = ++layer;
      if (node.localName === "pic") {
        const picture = await embeddedPicture(
          zip,
          first(node, "blip"),
          level.path,
          relations,
        );
        if (picture)
          source.objects.push({
            ...createSlideObject("asset"),
            ...geometry,
            ...picture,
            layer: order,
            assetName: val(first(node, "cNvPr"), "descr") || "原稿图片",
          });
        continue;
      }
      if (
        isSlide &&
        node.localName === "graphicFrame" &&
        !source.table.length
      ) {
        const table = first(node, "tbl");
        if (table) {
          source.table = descendants(table, "tr").map((row) =>
            descendants(row, "tc").map((cell) => text(cell)),
          );
          source.widths = descendants(table, "gridCol").map((col) =>
            Number(val(col, "w")),
          );
          source.boxes.table = geometry;
          source.layers.table = order;
        }
        continue;
      }
      if (node.localName !== "sp") continue;
      const referenceFill = first(node, "fillRef");
      const fill =
        colorValue(child(child(node, "spPr"), "solidFill"), colors) ||
        (!child(child(node, "spPr"), "noFill") &&
        Number(val(referenceFill, "idx")) > 0
          ? colorValue(referenceFill, colors)
          : null);
      const value = lines(node);
      const key =
        isSlide && node === titleNode
          ? "title"
          : isSlide && node === bodyNode
            ? "body"
            : null;
      const style = formatFor(node, parents, colors, width, key === "title");
      if (key && !fill) {
        source.boxes[key] = geometry;
        source.layers[key] = order;
        source.align[key] = style.align;
        source.marks[key] = [
          {
            a: 0,
            b: value.length,
            style: {
              fontSize: style.size,
              fontFace: style.font,
              bold: style.bold,
              italic: style.italic,
              underline: style.underline,
              color: style.ink.slice(1),
            },
          },
        ];
      } else if (value) {
        if (key) source[key] = "";
        source.objects.push({
          ...createSlideObject("text"),
          ...geometry,
          ...style,
          text: value,
          color: fill || "transparent",
          layer: order,
        });
      } else if (fill) {
        const preset = val(first(node, "prstGeom"), "prst") || "rect";
        source.objects.push({
          ...createSlideObject(preset),
          ...geometry,
          color: fill,
          layer: order,
        });
      }
    }
  }
  return source;
}

export async function inspectPowerPoint(
  file,
  { images = false, onlyCover = false, host = null } = {},
) {
  if (!powerPointExtension.test(file.name))
    throw Error("请选择 PowerPoint 演示文稿或模板。");
  const originalName = file.name;
  if (file.size > MAX_FILE) throw Error("文件超过 20 MB。");
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (header[0] === 0xd0 && header[1] === 0xcf) {
    const extension = originalName.split(".").at(-1).toLowerCase();
    if (!["ppt", "pot", "pps"].includes(extension))
      throw Error(
        "这个 Open XML 文件使用了密码或受保护格式。请在 PowerPoint 中解锁后另存。",
      );
    file = await convertLegacyPowerPoint(host, file, extension);
  }
  const zip = await zipFile(file);
  let presentationPath = "ppt/presentation.xml";
  if (zip.file("_rels/.rels")) {
    const relation = descendants(
      await get(zip, "_rels/.rels"),
      "Relationship",
    ).find(
      (node) =>
        val(node, "Type")?.endsWith("/officeDocument") &&
        val(node, "TargetMode") !== "External",
    );
    if (relation) presentationPath = relative("", val(relation, "Target"));
  }
  const presentation = await get(zip, presentationPath);
  const presentationDir = presentationPath.split("/").slice(0, -1).join("/");
  const sizes = first(presentation, "sldSz"),
    width = Number(val(sizes, "cx")) || 12192000,
    height = Number(val(sizes, "cy")) || 6858000;
  const rels = await relationMap(
    zip,
    relative(
      presentationDir,
      "_rels/" + presentationPath.split("/").at(-1) + ".rels",
    ),
  );
  const refs = descendants(first(presentation, "sldIdLst"), "sldId")
    .map((s) => rels.get(relationId(s)))
    .filter(Boolean);
  let paths = refs.length
    ? refs.map((s) => relative(presentationDir, s))
    : Object.keys(zip.files)
        .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (!paths.length)
    paths = Object.keys(zip.files)
      .filter((k) => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(k))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .slice(0, 2);
  if (!paths.length)
    throw Error(
      "这个模板没有示例幻灯片。请先在 PowerPoint 中从母版新建一页后保存。",
    );
  const pages = [],
    source = [];
  let design = null;
  for (const [i, path] of paths.slice(0, onlyCover ? 2 : 30).entries()) {
    const sheet = await get(zip, path),
      tree = first(sheet, "spTree");
    const shapes = Array.from(tree?.children || []).filter(
      (s) => s.localName === "sp",
    ) as Element[];
    const allText = shapes.filter((s) => lines(s));
    const titleNode =
      allText.find((s) =>
        ["title", "ctrTitle"].includes(val(first(s, "ph"), "type")),
      ) ||
      (onlyCover && !allText.length
        ? shapes.find((s) =>
            ["title", "ctrTitle"].includes(val(first(s, "ph"), "type")),
          )
        : null) ||
      [...allText]
        .filter((s) => !/^SECTION\s*\d+$/i.test(lines(s).replace(/\s+/g, "")))
        .sort(
          (a, b) => textStyle(b, "#111111").size - textStyle(a, "#111111").size,
        )[0] ||
      allText[0];
    const bodyNodes = allText.filter((s) => s !== titleNode);
    const subtitleNode =
      bodyNodes.find(
        (s) =>
          val(first(s, "ph"), "type") === "subTitle" || /副标题/.test(lines(s)),
      ) ||
      bodyNodes[0] ||
      (onlyCover
        ? shapes.find((s) =>
            ["subTitle", "body"].includes(val(first(s, "ph"), "type")),
          )
        : null);
    const title = lines(titleNode) || "第 " + (i + 1) + " 页",
      body = bodyNodes.map(lines).join("\n");
    const table = descendants(first(sheet, "tbl"), "tr")
      .map((r) => descendants(r, "tc").map((c) => text(c)))
      .filter((r) => r.length);
    const colors = palette(sheet, shapes, width, height);
    const art = artOf(shapes, width, height);
    if (!i) {
      const lhs = titleNode
        ? textStyle(titleNode, colors.ink)
        : { size: 40, color: colors.ink, align: "left" };
      const subtitle = subtitleNode
        ? textStyle(subtitleNode, colors.ink)
        : { size: 19, color: colors.ink, align: "left" };
      const accent = art[0]?.color || "#33657a";
      design = {
        ...colors,
        name: rootName(originalName),
        origin: "个人模板",
        style: "PPTX 导入",
        use: "通用",
        industry: "通用",
        color: "自定义",
        motif: "editorial",
        cover: colors.bg,
        coverInk: lhs.color,
        accent,
        tint: mix(colors.bg, accent, 0.13),
        sample: { title, body },
        coverLayout: {
          title: {
            ...lhs,
            box: shapeBox(titleNode, width, height)
              ? pctInches(shapeBox(titleNode, width, height))
              : [0.8, 1.4, 11.6, 1.6],
          },
          body: {
            ...subtitle,
            box: shapeBox(subtitleNode, width, height)
              ? pctInches(shapeBox(subtitleNode, width, height))
              : [0.83, 3.36, 10, 1.2],
          },
          art,
        },
      };
    } else if (i === 1 && design) {
      design = {
        ...design,
        ...colors,
        tint: mix(colors.bg, design.accent, 0.13),
        contentArt: art.filter((o) => o.y < 11 || o.y > 92),
      };
    }
    source.push(
      [title, body, ...table.map((row) => row.join(" | "))]
        .filter(Boolean)
        .join("\n"),
    );
    if (images && !onlyCover) {
      pages.push(
        await readEditableLayout(
          zip,
          sheet,
          path,
          width,
          height,
          titleNode,
          subtitleNode,
          i === 0 ? "封面" : table.length ? "比较" : "正文",
        ),
      );
    } else if (!onlyCover)
      pages.push({
        ...blank(title),
        body,
        table,
        layout:
          i === 0 && table.length === 0
            ? "封面"
            : table.length
              ? "比较"
              : "正文",
        visual: "text",
      });
  }
  return {
    name: rootName(originalName),
    pages,
    design,
    source: source.join("\n\n").slice(0, MAX_TEXT),
    originalCount: paths.length,
    aspect: width / height,
    size: [width / 914400, height / 914400],
  };
}
async function convertLegacyPowerPoint(host, file, extension) {
  if (!host?.tools?.invoke)
    throw Error(
      "请通过 Anna 工作台导入旧版 PowerPoint 文件，或在桌面 PowerPoint 中另存为 PPTX。",
    );
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(Error("无法读取原文件。"));
    reader.readAsDataURL(file);
  });
  let result;
  try {
    result = await host.tools.invoke(
      {
        tool_id: "tool-dev-ppt-studio",
        method: "convert_legacy_powerpoint",
        args: { extension, base64 },
      },
      { timeoutMs: 65000 },
    );
  } catch (error) {
    throw Error(
      "旧版 PowerPoint 转换失败：" +
        error.message +
        "。也可以在桌面 PowerPoint 中另存为 PPTX 再导入。",
    );
  }
  const payload = result?.data?.base64 || result?.base64;
  if (!payload)
    throw Error(result?.error || "未收到转换结果，请尝试另存为 PPTX 后导入。");
  return new File(
    [Uint8Array.from(atob(payload), (value) => value.charCodeAt(0))],
    rootName(file.name) + ".pptx",
    {
      type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    },
  );
}
export async function readAttachment(file, host = null) {
  const extension = file.name.split(".").at(-1).toLowerCase();
  if (file.size > MAX_FILE) throw Error("附件不能超过 20 MB。");
  let value;
  if (powerPointExtension.test(file.name))
    value = (await inspectPowerPoint(file, { host })).source;
  else if (extension === "docx")
    value = descendants(
      await get(await zipFile(file), "word/document.xml"),
      "p",
    )
      .map((p) => text(p))
      .join("\n");
  else if (extension === "pdf") {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = new URL(
      "./pdf.worker.min.mjs",
      import.meta.url,
    ).href;
    const loading = pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      useSystemFonts: true,
    });
    try {
      const doc = await loading.promise;
      const parts = [];
      for (let i = 1; i <= Math.min(doc.numPages, 35); i++) {
        const page = await doc.getPage(i),
          content = await page.getTextContent();
        parts.push(
          content.items
            .map((item) =>
              "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
            )
            .join(""),
        );
        if (parts.join("").length >= MAX_TEXT) break;
      }
      value = parts.join("\n\n");
    } finally {
      await loading.destroy();
    }
  } else if (["txt", "md", "csv", "tsv", "json"].includes(extension))
    value = await file.text();
  else
    throw Error("不支持该附件格式。请使用 PDF、DOCX、PPTX、TXT、MD 或 CSV。");
  if (!value?.trim()) throw Error("没有读取到可用文字。扫描件请先做文字识别。");
  return {
    id: crypto.randomUUID(),
    name: file.name,
    text: value.trim().slice(0, MAX_TEXT),
    truncated: value.length > MAX_TEXT,
  };
}
