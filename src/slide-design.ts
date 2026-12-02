import { z } from "zod";
import { ask, chartSchema, tableSchema, visualItemSchema } from "./model";
import { createSlideObject } from "./objects";
import { positions } from "./export";
import { pageTheme, visualTypes } from "./themes";
import { patchContainer } from "./selection-region";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const rect = z
  .object({
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    w: z.number().positive().max(100),
    h: z.number().positive().max(100),
  })
  .refine(({ x, y, w, h }) => x + w <= 100.01 && y + h <= 100.01);
const look = z.object({
  text: z.string().max(240).optional(),
  color: z.union([hex, z.literal("transparent")]).optional(),
  ink: hex.optional(),
  size: z.number().min(8).max(100).optional(),
  bold: z.boolean().optional(),
  align: z.enum(["left", "center", "right"]).optional(),
});
const fieldBox = z.enum(["title", "body", "image", "table", "chart"]);
const textStyle = z.object({
  color: hex.optional(),
  fontSize: z.number().min(8).max(100).optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  align: z.enum(["left", "center", "right"]).optional(),
});
const contract = z.object({
  summary: z.string().max(220),
  page: z
    .object({
      layout: z.enum(["封面", "正文", "比较", "结束"]).optional(),
      background: hex.optional(),
      visual: z.enum([...visualTypes, "table", "chart"]).optional(),
      table: tableSchema.optional(),
      chart: chartSchema.nullable().optional(),
      items: z.array(visualItemSchema).max(6).optional(),
    })
    .optional(),
  text: z
    .array(
      z.object({
        target: z.number().int().nonnegative(),
        value: z.string().max(12000),
      }),
    )
    .max(32)
    .default([]),
  textStyle: z
    .object({ title: textStyle.optional(), body: textStyle.optional() })
    .optional(),
  boxes: z
    .array(z.object({ target: fieldBox, rect }))
    .max(5)
    .default([]),
  objects: z
    .array(
      z.discriminatedUnion("op", [
        look.extend({
          op: z.literal("add"),
          type: z.enum([
            "text",
            "rect",
            "roundRect",
            "ellipse",
            "rightArrow",
            "triangle",
            "diamond",
          ]),
          rect,
        }),
        look.extend({
          op: z.literal("edit"),
          id: z.string(),
          rect: rect.optional(),
        }),
        z.object({ op: z.literal("remove"), id: z.string() }),
      ]),
    )
    .max(18)
    .default([]),
});

export async function slideDesign(
  host,
  agent,
  project,
  original,
  instruction,
  view,
  region,
) {
  const allowed = new Set(region?.designTargets || []);
  const editable = (original.objects || []).filter(
    (item) => !item.locked && (!region || allowed.has(item.id)),
  );
  const candidates = region
    ? region.targets
    : [{ key: "title" }, { key: "body" }];
  const targets = candidates
    .filter((target) => {
      const container = patchContainer(original, target);
      if (
        !container ||
        container.locked ||
        typeof container[target.key] !== "string"
      )
        return false;
      if (!region) return true;
      if (target.oid) return allowed.has(target.oid);
      if (target.itemIndex !== undefined)
        return allowed.has("item:" + target.itemIndex);
      if (target.row !== undefined) return allowed.has("table");
      return allowed.has(target.key);
    })
    .slice(0, 32);
  const existingBoxes = positions(
    original,
    project.theme,
    project.visualVersion,
    pageTheme(project, original),
  );
  const boxKeys = [
    "title",
    "body",
    ...(original.image ? ["image"] : []),
    ...(!region || original.table.length ? ["table"] : []),
    ...(!region || original.chart ? ["chart"] : []),
  ].filter(
    (key) =>
      !region || (key === "image" ? region.pictureSelected : allowed.has(key)),
  );
  const boxes = Object.fromEntries(
    boxKeys.map((key) => {
      const [x, y, w, h] = existingBoxes[key];
      return [
        key,
        {
          x: (x / 13.33333) * 100,
          y: (y / 7.5) * 100,
          w: (w / 13.33333) * 100,
          h: (h / 7.5) * 100,
        },
      ];
    }),
  );
  const area =
    region &&
    Object.fromEntries(
      Object.entries(region.area).map(([k, v]) => [k, Number(v) * 100]),
    );
  const answer = await ask(
    host,
    "按要求修订现有幻灯片，让改动保持可编辑。只返回确有变化的字段和对象。所有矩形坐标相对整张幻灯片，左上角为原点，单位为百分比；选区截图仅显示 area 对应部分。选区任务禁止修改 page、禁止触及未列出的对象和文字，移动后与新建元素必须完全落在 area 内。无图片时不要生成图片框；对已有图片用 boxes.image 调整位置和尺寸，保留原图片。新添加的可编辑文本用 type=text；形状填充用 color，文字颜色用 ink，所有色值为 #RRGGBB。仅在需要补充视觉表达时添加形状，保留未要求修改的事实和元素。图表与表格最多留一个，转换时显式清空原类型。对标题、正文或单元格的改写写入 text，target 使用 suppliedText 中的索引。整页可重排表格、图表、卡片，局部只能调整列出的文字、盒子和对象。不要输出图片 URL。summary 用中文说明关键变化",
    '{"summary":"修改说明","page":{"layout":"正文","background":"#FAFAFA","visual":"text","items":[],"table":[],"chart":null},"text":[{"target":0,"value":"改写后的文字"}],"textStyle":{"title":{"bold":true,"color":"#182951","fontSize":32,"align":"left"}},"boxes":[{"target":"image","rect":{"x":55,"y":26,"w":36,"h":45}}],"objects":[{"op":"add","type":"roundRect","color":"#D6E4FF","rect":{"x":62,"y":10,"w":12,"h":8}},{"op":"edit","id":"已有对象ID","ink":"#304089"},{"op":"remove","id":"已有对象ID"}]}，除 summary 外均为可选。上述字段仅做说明，勿照抄',
    {
      instruction,
      scope: region ? "selection" : "slide",
      area,
      project: project.title,
      layout: original.layout,
      theme: pageTheme(project, original).name,
      ...(region
        ? {}
        : {
            visual: original.visual,
            table: original.table,
            chart: original.chart,
            items: original.items,
          }),
      suppliedText: targets.map((target, i) => ({
        target: i,
        ...target,
        value: patchContainer(original, target)[target.key],
      })),
      boxes,
      objects: editable,
    },
    contract,
    undefined,
    {
      agent,
      attachments: [
        {
          type: "image/png",
          data: view,
          filename: region ? "selection.png" : "slide.png",
        },
      ],
    },
  );
  const next = structuredClone(original);
  if (answer.page && region) throw Error("修改超出了框选范围，请重试。");
  Object.assign(next, answer.page);
  if (answer.page?.background) next.backgroundImage = "";
  if (
    answer.page?.table &&
    next.table.some((row) => row.length !== next.table[0].length)
  )
    throw Error("AI 表格列数不一致，请重试。");
  if (
    next.chart &&
    next.table.length &&
    (answer.page?.table || answer.page?.chart)
  )
    throw Error("请让 AI 在同一页保留表格或图表其中一种。");
  if (answer.page?.table && next.widths?.length !== next.table[0]?.length)
    delete next.widths;
  const ensurePlacement = (r) => {
    if (
      area &&
      (r.x < area.x - 0.05 ||
        r.y < area.y - 0.05 ||
        r.x + r.w > area.x + area.w + 0.05 ||
        r.y + r.h > area.y + area.h + 0.05)
    )
      throw Error("AI 输出的位置超出了框选范围，请重试。");
  };
  for (const { target, value } of answer.text) {
    const entry = targets[target];
    if (!entry) throw Error("AI 引用了范围外的文字，请重试。");
    const container = patchContainer(next, entry);
    if (!container || typeof container[entry.key] !== "string")
      throw Error("AI 同时更改了文字和所在结构，请重试。");
    if (container[entry.key] === value) continue;
    container[entry.key] = value;
    if (container === next) next.marks = { ...next.marks, [entry.key]: [] };
  }
  for (const [key, style] of Object.entries(answer.textStyle || {})) {
    if (region && !allowed.has(key))
      throw Error("AI 引用了范围外的文字格式，请重试。");
    const { align, color, ...font } = style;
    if (align) next.align = { ...next.align, [key]: align };
    if (color || Object.keys(font).length)
      next.marks = {
        ...next.marks,
        [key]: [
          ...(next.marks?.[key] || []),
          {
            a: 0,
            b: next[key].length,
            style: { ...font, ...(color ? { color: color.slice(1) } : {}) },
          },
        ],
      };
  }
  for (const { target, rect } of answer.boxes) {
    if (
      !boxKeys.includes(target) ||
      (region && target === "image" && !region.pictureSelected)
    )
      throw Error("AI 引用了范围外的元素，请重试。");
    ensurePlacement(rect);
    next.boxes = { ...next.boxes, [target]: rect };
  }
  for (const operation of answer.objects) {
    if (operation.op === "add") {
      const { op, type, rect, ...style } = operation;
      ensurePlacement(rect);
      next.objects = [
        ...(next.objects || []),
        { ...createSlideObject(type), ...style, ...rect },
      ];
      continue;
    }
    const item = next.objects?.find((item) => item.id === operation.id);
    if (!item || !editable.some((item) => item.id === operation.id))
      throw Error("AI 引用了范围外或已锁定的对象，请重试。");
    if (operation.op === "remove") {
      next.objects = next.objects.filter((item) => item.id !== operation.id);
      next.entrances = next.entrances?.filter(
        (entrance) => entrance.target !== operation.id,
      );
    } else {
      const { op, id, rect, ...style } = operation;
      if (rect) ensurePlacement(rect);
      Object.assign(item, style, rect);
    }
  }
  if (JSON.stringify(next) === JSON.stringify(original))
    throw Error("这次没有生成可应用的变化，请具体描述希望调整的内容。");
  return { next, summary: answer.summary };
}
