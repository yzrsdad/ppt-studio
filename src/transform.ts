import { z } from "zod";
import { ask, blank } from "./model";
const page = z
  .object({
    title: z.string().min(1),
    body: z.string(),
    notes: z.string(),
    table: z.array(z.array(z.string()).min(1).max(8)).max(12),
  })
  .refine((p) => p.table.every((r) => r.length === p.table[0].length));
export async function transform(host, pages, mode, instruction) {
  const count = mode === "split" ? 2 : 1;
  const data = await ask(
    host,
    "按指令重组所选页面。合并或拆分时保留事实及相关讲稿。所有图片由应用迁移。",
    '{"pages":[{"title":"标题","body":"正文","notes":"讲稿","table":[]}]}',
    {
      mode:
        mode === "split"
          ? "拆分成两页"
          : mode === "merge"
            ? "合并为一页"
            : "将要点组织为可编辑的比较表",
      requiredPageCount: count,
      instruction,
      pages: pages.map(({ title, body, notes, table, items, chart }) => ({
        title,
        body,
        notes,
        table,
        items,
        chart,
      })),
    },
    z.object({ pages: z.array(page).length(count) }),
  );
  if (mode === "table" && !data.pages[0].table.length)
    throw Error("模型未生成表格，请重试。");
  return data.pages.map((s, i) => ({
    ...blank(s.title),
    ...s,
    image: pages[i]?.image || "",
    imageRatio: pages[i]?.imageRatio,
    layout: s.table.length ? "比较" : "正文",
  }));
}
