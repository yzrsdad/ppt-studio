import { contrast, contrasting, mix } from "./themes";

function part(type, x, y, w, h, extra = {}) {
  return { type, x, y, w, h, ...extra };
}
export function ornament(project, page, theme) {
  if (page.importedLayout) return [];
  if (project.visualVersion && theme.coverLayout) {
    if (page.layout === "封面") return page.image ? [] : theme.coverLayout.art;
    return page.layout === "结束" ? [] : theme.contentArt || [];
  }
  if (
    !project.visualVersion ||
    !["封面", "结束"].includes(page.layout) ||
    page.image ||
    page.table.length ||
    page.items?.length
  )
    return [];
  const tone = mix(theme.bg, theme.accent, 0.62),
    soft = mix(theme.bg, theme.ink, 0.2);
  switch (theme.motif) {
    case "orbit":
      return [
        part("ellipse", 76, 23, 21, 37, { color: soft }),
        part("ellipse", 84, 51, 12, 21, { color: tone }),
      ];
    case "route":
      return [
        part("ellipse", 76, 31, 6, 10.7, { color: soft }),
        part("rect", 79, 40, 1, 22, { color: tone }),
        part("rect", 79, 60, 13, 2, { color: tone }),
        part("ellipse", 89, 54, 7, 12.4, { color: tone }),
      ];
    case "grid":
      return [
        part("rect", 77, 23, 18, 22, { color: soft }),
        part("rect", 77, 48, 8, 20, { color: tone }),
        part("rect", 87, 48, 8, 31, { color: soft }),
      ];
    default:
      return [
        part("rect", 78, 26, 17, 39, { color: soft }),
        part("rect", 84, 38, 12, 39, { color: tone }),
      ];
  }
}

export function arrangeVisual(page, theme, tall = false) {
  const items = page.items || [];
  if (
    !items.length ||
    page.chart ||
    page.table.length ||
    page.visual === "text"
  )
    return [];
  const timeline = page.visual === "timeline",
    checklist = page.visual === "checklist",
    dark =
      contrast(theme.bg, "#ffffff") >= 4.5 &&
      contrast(theme.bg, "#111111") < 4.5;
  const count = items.length,
    right = page.image ? 51 : 94;
  const columns = timeline
    ? tall
      ? 1
      : count
    : checklist
      ? 2
      : Math.min(count, tall || count === 4 ? 2 : 3);
  const rows = Math.ceil(count / columns);
  const gap = 2,
    width = (right - 6 - gap * (columns - 1)) / columns;
  const height =
    tall && timeline
      ? count === 4
        ? 12
        : 16
      : checklist
        ? 15
        : rows === 1
          ? 35
          : 23;
  const yStart = timeline && !tall ? 44 : 39;
  const cards = items.map((item, i) => {
    const x = 6 + (i % columns) * (width + gap),
      y = yStart + Math.floor(i / columns) * (height + 2.4);
    const label = checklist
      ? String(i + 1).padStart(2, "0") + "  " + item.label
      : item.label;
    return {
      i,
      x,
      y,
      w: width,
      h: height,
      label,
      detail: item.detail,
      fill: dark ? mix(theme.bg, theme.ink, 0.12) : theme.tint,
      ink: theme.ink,
      labelInk: dark ? theme.ink : contrasting(theme.tint),
      timeline,
      metric: page.visual === "metric",
    };
  });
  return cards;
}
