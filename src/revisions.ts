import { positions } from "./export";
import { arrangeVisual } from "./visual";
import { pageTheme } from "./themes";
import { isTall } from "./sizes";

export function checkpoint(project, label) {
  const { versions, exports, tasks, ...content } = project;
  project.versions = [
    {
      key: crypto.randomUUID(),
      at: new Date().toISOString(),
      label,
      content: structuredClone(content),
    },
    ...(versions || []),
  ].slice(0, 12);
}
export function restore(project, version) {
  checkpoint(project, "恢复前的版本");
  Object.assign(project, structuredClone(version.content));
}
export function preflight(pages, project) {
  const problems = [];
  for (const [i, p] of pages.entries()) {
    if (!p.title.trim()) problems.push("第 " + (i + 1) + " 页缺少标题。");
    if (p.state !== "就绪") problems.push("第 " + (i + 1) + " 页尚未就绪。");
    if (p.table.length > 8 || p.table.some((r) => r.length > 8))
      problems.push("第 " + (i + 1) + " 页的表格较密，请检查投影视图。");
    if (
      p.body.length >
        (p.table.length || p.chart || p.items?.length ? 110 : 480) ||
      p.title.length > 70
    )
      problems.push("第 " + (i + 1) + " 页文字较长，请检查是否需要精简。");
    if (
      p.chart &&
      p.chart.points.some(
        (point) => !point.label.trim() || !Number.isFinite(point.value),
      )
    )
      problems.push("第 " + (i + 1) + " 页的图表数据不完整。");
    if (project?.visualVersion) {
      const theme = pageTheme(project, p);
      const layout = positions(p, project.theme, project.visualVersion, theme);
      const boxes = [layout.title, layout.body];
      if (p.chart) boxes.push(layout.chart);
      if (p.table.length) boxes.push(layout.table);
      const cards = arrangeVisual(p, theme, isTall(project));
      if (
        boxes.some(
          ([x, y, w, h]) => x < 0 || y < 0 || x + w > 13.34 || y + h > 7.505,
        ) ||
        cards.some((c) => c.x + c.w > 100 || c.y + c.h > 100)
      )
        problems.push("第 " + (i + 1) + " 页有内容超出画布。");
    }
  }
  return problems;
}
