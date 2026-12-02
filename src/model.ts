import { z } from "zod";
import skill from "../skills/ppt-author/SKILL.md";
import upstream from "../vendor/presentation/anthropic-pptx/SKILL.md";
import { motifs, normalizeDesign, themes, visualTypes } from "./themes";
import master from "../vendor/presentation/ppt-master/SKILL.md";
import masterAnna from "../skills/ppt-author/PPT-MASTER-ANNA.md";

export { themes } from "./themes";
const role = skill.split("---").at(-1).trim();
const deckGuidance = upstream
  .split("## Deck content and flow")[1]
  .split("## Design Ideas")[0]
  .trim();
const designGuidance = upstream
  .split("### Before Starting")[1]
  .split("### Color Palettes")[0]
  .trim();
const productionSkill = [
  role,
  "PPTX specialist reference — audience, narrative and visual design:",
  deckGuidance,
  designGuidance,
  "PPT Master phase reference:",
  master
    .split("## Phase Frame")[1]
    .split("## Global Execution Discipline")[0]
    .trim(),
  masterAnna,
].join("\n\n");

export const blank = (title = "新页面") => ({
  id: crypto.randomUUID(),
  title,
  body: "",
  notes: "",
  table: [] as string[][],
  image: "",
  layout: "正文",
  state: "就绪",
  locked: false,
});
export const chartSchema = z.object({
  kind: z.enum(["bar", "line"]),
  unit: z.string().max(24),
  points: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(32),
        value: z.number().finite(),
      }),
    )
    .min(2)
    .max(7),
});
const prose = z.string().max(12000);
const clean = (max: number) => z.string().trim().min(1).max(max);
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
export const tableSchema = z
  .array(z.array(z.string().max(400)).min(1).max(8))
  .max(12);
export const visualItemSchema = z.object({
  label: clean(55),
  detail: clean(170),
});
const pageSchema = (visual: string) =>
  z
    .object({
      body: prose,
      notes: prose,
      table: tableSchema,
      items: z.array(visualItemSchema).max(6).default([]),
      chart: chartSchema.nullable().default(null),
      icons: z.array(z.string().max(240)).max(3).default([]),
    })
    .superRefine((p, ctx) => {
      if (p.table.some((row) => row.length !== p.table[0].length))
        ctx.addIssue({ code: "custom", message: "表格列数不一致" });
      if (visual === "table" && p.table.length < 2)
        ctx.addIssue({ code: "custom", message: "表格需要表头和至少一行数据" });
      if (visual === "chart" && (!p.chart || p.table.length || p.items.length))
        ctx.addIssue({
          code: "custom",
          message: "图表页需要一组原始数据，且不能同时使用卡片或表格",
        });
      if (visual !== "chart" && p.chart)
        ctx.addIssue({
          code: "custom",
          message: "仅 chart 版式允许 chart 数据",
        });
      const bounds = {
        metric: [2, 4],
        cards: [2, 4],
        timeline: [3, 4],
        split: [2, 2],
        checklist: [3, 6],
      }[visual];
      if (bounds && (p.items.length < bounds[0] || p.items.length > bounds[1]))
        ctx.addIssue({ code: "custom", message: "结构化条目数量与版式不匹配" });
    });
const design = z.object({
  name: clean(40),
  direction: clean(120),
  bg: hex,
  ink: hex,
  accent: hex,
  cover: hex,
  motif: z.enum(motifs),
});
const pagePlan = z.object({
  title: clean(160),
  job: z.string().max(160).optional(),
  layout: z.enum(["封面", "正文", "比较", "结束"]),
  visual: z.enum([...visualTypes, "table", "chart"]),
});
const outlineSchema = z.object({
  title: clean(160),
  theme: design.nullable(),
  pages: z.array(pagePlan).min(1).max(30),
});

export async function ask(
  host,
  task,
  spec,
  input,
  schema,
  system = productionSkill,
  run = {},
) {
  if (!host) throw Error("请从 Anna 工作台打开，才能调用模型。");
  const message = (role, text) => ({ role, content: { type: "text", text } });
  async function complete(feedback = "", agent = run.agent) {
    const instruction =
      system + "\n" + task + "。仅输出 JSON，格式：" + spec + feedback;
    run.signal?.throwIfAborted();
    const result = agent
      ? {
          content: {
            text: await agent.turn({
              system: instruction,
              input,
              maxTokens: 4600,
              signal: run.signal,
              attachments: run.attachments,
            }),
          },
        }
      : await host.llm.complete({
          messages: [
            message("system", instruction),
            message("user", JSON.stringify(input)),
          ],
          maxTokens: 4600,
        });
    if (result.error) throw Error(result.error.message);
    const raw = result.content?.text;
    if (!raw) throw Error("模型未返回文本。");
    return schema.parse(
      JSON.parse(
        raw
          .trim()
          .replace(/^\x60{3}(?:json)?\s*/i, "")
          .replace(/\s*\x60{3}$/, ""),
      ),
    );
  }
  try {
    return await complete();
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issues = error.issues.map(
        (issue) => issue.path.join(".") + "：" + issue.message,
      );
      return complete(
        "\n上次结构校验失败。请完整重新输出 JSON，并修正：" + issues.join("；"),
      );
    }
    if (error instanceof SyntaxError)
      return complete("\n请返回可解析的纯 JSON，确保对象和数组完整闭合。");
    if (
      /fetch failed|ECONNRESET|HTTP 50[234]|未返回页面数据|模型未返回文本/i.test(
        error.message,
      )
    ) {
      await new Promise((resolve) => setTimeout(resolve, 900));
      try {
        return await complete();
      } catch (retry) {
        if (
          !run.agent ||
          run.attachments?.length ||
          !/fetch failed|ECONNRESET|HTTP 50[234]|未返回页面数据|模型未返回文本/i.test(
            retry.message,
          )
        )
          throw retry;
        run.onTransport?.("direct");
        return complete("", null);
      }
    }
    throw error;
  }
}
export async function outline(host, input, run = {}) {
  const personal = input.personalTemplate || null;
  const selected =
    personal || (input.theme === "auto" ? null : themes[input.theme]);
  const plan = await ask(
    host,
    "先决定视觉系统，再为每页选择版式。封面 visual=text，其他页按内容选择；预算或明确要求表格的页 visual=table。有至少两条可核对的数值且用户需要趋势或比较时，优先用 chart。小组核心指标用 metric。避免重复构图。标题适合投影，中文尽量在 23 字内。自由生成必须输出自定义 theme；已有模板输出 theme:null。route 表示路线线条，orbit 表示双圆，grid 表示模块，editorial 表示叠放矩形。",
    '{"title":"文稿名","theme":{"name":"自定义主题名","direction":"主题视觉立意","bg":"#F5F5EC","ink":"#22342B","accent":"#246C57","cover":"#164638","motif":"editorial|grid|route|orbit"} 或 null,"pages":[{"title":"页标题","job":"这一页要达成的读者目标","layout":"封面|正文|比较|结束","visual":"text|cards|timeline|split|checklist|metric|table|chart"}]}',
    {
      ...input,
      personalTemplate: undefined,
      selectedTemplate: selected
        ? {
            name: selected.name,
            style: selected.style,
            direction: selected.direction,
            accent: selected.accent,
            preferredVisual: selected.preferredVisual,
          }
        : null,
    },
    outlineSchema,
    productionSkill,
    run,
  );
  if (input.count && plan.pages.length !== input.count)
    throw Error("模型返回的页数与指定数量不同，请重试。");
  if (!selected && !plan.theme) throw Error("模型未给出自定义主题，请重试。");
  return {
    ...plan,
    theme: selected && !personal ? input.theme : "custom",
    design: personal || (selected ? null : normalizeDesign(plan.theme)),
    pages: plan.pages.map((p) => ({
      ...p,
      visual: p.layout === "封面" ? "text" : p.visual,
    })),
  };
}

export const generatePage = (host, input, run = {}) => {
  const visual = input.current.visual || "text";
  return ask(
    host,
    "按 current.visual 设计当前页。封面 body 写一句钩子。结构化页面 body 只写一行导语，items 写内容本身，不能重复导语；cards 2–4项，timeline 按时间排序 3–4项且 label 为真实时间或步骤，split 2项，checklist 3–6项且 label 为动作。每个 label 尽量 14 字内，detail 尽量 35 字内。表格页只写一句导语，保留可核对数值。metric 使用 2–4 项，label 为带单位的指标值，detail 写指标名和取值口径。chart 使用 2–7 个有出处的数据点，趋势用 line，类别对比用 bar；单位写 unit。其他版式 chart 为 null。普通正文不超过三条短句。详细解释放 notes。",
    '{"body":"屏幕上的简短正文","notes":"口头讲稿","table":[["维度","方案一","方案二"]] 或 [],"items":[{"label":"短标签","detail":"短说明"}] 或 [],"chart":{"kind":"bar|line","unit":"单位","points":[{"label":"类别","value":100}]} 或 null,"icons":["availableIcons 中列出的素材 ID"] 或 []}',
    input,
    pageSchema(visual),
    productionSkill,
    run,
  );
};
export const rewrite = (host, input, run = {}) =>
  ask(
    host,
    "逐项处理选中文字，严格按原序返回，其他字段不得改动",
    '{"texts":["第一项的替换文本"]}',
    input,
    z.object({ texts: z.array(prose).length(input.items.length) }),
    role,
    run,
  );
