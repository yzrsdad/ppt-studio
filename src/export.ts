import pptxgen from "pptxgenjs";
import { addPptxMotion, objectName } from "./animation";
import { fontRuns } from "./format";
import { contrasting, pageTheme } from "./themes";
import { arrangeVisual, ornament } from "./visual";
import { isTall, slideSize } from "./sizes";
export function positions(
  page,
  theme = "paper",
  visualVersion = 0,
  template = null,
) {
  const defaults = defaultPositions(page, theme, visualVersion, template);
  for (const key of Object.keys(defaults)) {
    const rect = page.boxes?.[key];
    if (rect)
      defaults[key] = [
        (rect.x * 13.3333) / 100,
        (rect.y * 7.5) / 100,
        (rect.w * 13.3333) / 100,
        (rect.h * 7.5) / 100,
      ];
  }
  return defaults;
}
function defaultPositions(
  page,
  theme = "paper",
  visualVersion = 0,
  template = null,
) {
  if (visualVersion) {
    const cover =
      page.layout === "封面" ||
      (page.layout === "结束" && !page.items?.length && !page.table.length);
    const structured = page.chart || (page.items?.length && !page.table.length);
    const imported =
      page.layout === "封面" && !page.image ? template?.coverLayout : null;
    return {
      title: imported?.title.box || [
        0.8,
        cover ? 1.48 : 0.57,
        cover ? 9.25 : 11.7,
        cover ? 2.12 : 0.94,
      ],
      body: imported?.body.box || [
        0.82,
        cover ? 3.85 : 1.76,
        page.image ? 5.95 : cover ? 8.5 : 11.58,
        page.table.length || structured ? 0.7 : cover ? 1.3 : 4.65,
      ],
      table: [0.82, 2.78, page.image ? 5.85 : 11.69, 3.68],
      chart: [0.85, 2.56, page.image ? 5.9 : 11.6, 4.23],
      image: [7.55, 1.85, 4.98, 4.75],
    };
  }
  const cover = page.layout === "封面" || page.layout === "结束";
  const paired = !!page.image;
  const left = theme === "pop" ? 1.04 : theme === "board" ? 0.94 : 0.72;
  const titleY =
    cover && !page.table.length
      ? theme === "pop"
        ? 1.55
        : theme === "board"
          ? 1.18
          : 1.04
      : 0.52;
  const bodyY = cover && !page.table.length ? titleY + 1.68 : 1.8;
  return {
    title: [left, titleY, 12.4 - left, cover ? 1.38 : 0.95],
    body: [
      left,
      bodyY,
      paired ? 6.25 : 12.2 - left,
      page.table.length || page.chart ? 0.85 : 3.7,
    ],
    table: [left, 2.82, paired ? 6.15 : 12.35 - left, 3.45],
    chart: [left, 2.82, paired ? 6 : 12.3 - left, 4],
    image: [7.55, 1.85, 4.98, 4.75],
  };
}
export function buildPpt(project, pages) {
  const ppt = new pptxgen();
  const [width, height] = slideSize(project),
    sx = width / 13.3333,
    sy = height / 7.5;
  const scale = Math.min(1, sx, sy);
  ppt.defineLayout({ name: "SLIDE_STUDIO", width, height });
  ppt.layout = "SLIDE_STUDIO";
  ppt.title = project.title;
  ppt.author = "Slide Studio";
  const color = (s) => s.slice(1);
  for (const p of pages) {
    const t = pageTheme(project, p);
    if (p.section) ppt.addSection({ title: p.section });
    const s = ppt.addSlide();
    s.background = p.backgroundImage
      ? { data: p.backgroundImage }
      : { color: color(t.bg) };
    const pos = positions(p, project.theme, project.visualVersion, t),
      box = ([x, y, w, h]) => ({ x: x * sx, y: y * sy, w: w * sx, h: h * sy });
    const base = {
      fontFace: "Microsoft YaHei",
      color: color(t.ink),
      margin: 0,
      breakLine: false,
      fit: "shrink" as const,
      valign: "mid" as const,
    };
    if (!p.backgroundImage && !project.visualVersion)
      s.addShape(ppt.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 0.13,
        h: 7.5,
        rectRadius: 0,
        line: { transparency: 100 },
        fill: { color: color(t.accent) },
      });
    if (
      !p.backgroundImage &&
      !project.visualVersion &&
      project.theme === "board"
    )
      s.addShape(ppt.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 13.3333,
        h: 0.09,
        line: { transparency: 100 },
        fill: { color: color(t.accent) },
      });
    if (!p.backgroundImage && !project.visualVersion && project.theme === "pop")
      s.addShape(ppt.ShapeType.rect, {
        x: 13.1,
        y: 0,
        w: 0.2333,
        h: 7.5,
        line: { transparency: 100 },
        fill: { color: color(t.accent) },
      });
    const geometry = ({ x, y, w, h }) =>
      box([
        (x * 13.33333) / 100,
        (y * 7.5) / 100,
        (w * 13.33333) / 100,
        (h * 7.5) / 100,
      ]);
    const shape = (type, rect, fill) =>
      s.addShape(type, {
        ...geometry(rect),
        fill: { color: color(fill) },
        line: { transparency: 100 },
      });
    for (const o of p.backgroundImage ? [] : ornament(project, p, t))
      shape(
        o.type === "ellipse" ? ppt.ShapeType.ellipse : ppt.ShapeType.rect,
        o,
        o.color,
      );
    for (const c of arrangeVisual(p, t, isTall(project))) {
      shape(ppt.ShapeType.roundRect, c, c.fill);
      if (c.timeline)
        shape(
          ppt.ShapeType.rect,
          { x: c.x, y: c.y - 2, w: c.w + 1, h: 0.64 },
          t.accent,
        );
      s.addText(c.label, {
        ...base,
        ...geometry({
          x: c.x + 1.3,
          y: c.y + 1.8,
          w: c.w - 2.6,
          h: c.h * 0.29,
        }),
        fontSize: Math.max(13, 20 * scale),
        bold: true,
        color: color(c.labelInk),
      });
      s.addText(c.detail, {
        ...base,
        ...geometry({
          x: c.x + 1.3,
          y: c.y + c.h * 0.43,
          w: c.w - 2.6,
          h: c.h * 0.49,
        }),
        fontSize: Math.max(10, (c.h < 18 ? 16 : 18) * scale),
        color: color(c.ink),
        valign: "top",
      });
    }
    const pending = [];
    const atLayer = (layer, draw) => {
      if (p.importedLayout)
        pending.push({ layer: layer ?? Number.MAX_SAFE_INTEGER, draw });
      else draw();
    };
    const fontScale = p.importedLayout ? sx : 1;
    const styled = (key) =>
      p.marks?.[key]?.length
        ? fontRuns(p[key], p.marks[key]).map((r) => ({
            text: r.text,
            options: r.style.fontSize
              ? { ...r.style, fontSize: r.style.fontSize * fontScale }
              : r.style,
          }))
        : p[key];
    atLayer(p.layers?.title, () =>
      s.addText(styled("title"), {
        objectName: objectName("title"),
        ...base,
        ...box(pos.title),
        fontSize:
          (p.layout === "封面"
            ? (!p.image && t.coverLayout?.title.size) ||
              (project.visualVersion ? 49 : 42)
            : 33) * scale,
        align:
          p.align?.title ||
          (p.layout === "封面" && !p.image
            ? t.coverLayout?.title.align
            : undefined),
        bold: true,
      }),
    );
    atLayer(p.layers?.body, () =>
      s.addText(styled("body"), {
        ...(p.paragraph?.line ? { lineSpacingMultiple: p.paragraph.line } : {}),
        objectName: objectName("body"),
        ...base,
        ...box(pos.body),
        fontSize:
          (p.layout === "封面" && !p.image && t.coverLayout
            ? t.coverLayout.body.size
            : p.table.length || p.chart || p.items?.length
              ? 16
              : 21) * scale,
        color:
          p.layout === "封面" && !p.image && t.coverLayout?.body.color
            ? color(t.coverLayout.body.color)
            : base.color,
        align:
          p.align?.body ||
          (p.layout === "封面" && !p.image
            ? t.coverLayout?.body.align
            : undefined),
        valign: "top",
        ...(p.paragraph?.indent
          ? { margin: [0, 0, 0, p.paragraph.indent] }
          : {}),
      }),
    );
    if (p.table.length)
      atLayer(p.layers?.table, () =>
        s.addTable(
          p.table.map((r, i) =>
            r.map((text) => ({
              text,
              options: {
                bold: i === 0,
                fill: {
                  color: i === 0 ? color(p.headerColor || t.accent) : "FFFFFF",
                },
                color:
                  i === 0
                    ? color(contrasting(p.headerColor || t.accent))
                    : "24292E",
              },
            })),
          ),
          {
            ...box(pos.table),
            colW: p.table[0].map(
              (_, i) =>
                (pos.table[2] * sx * (p.widths?.[i] || 1)) /
                p.table[0].reduce((sum, _, j) => sum + (p.widths?.[j] || 1), 0),
            ),
            fontFace: "Microsoft YaHei",
            fontSize: Math.max(9, 14 * scale),
            autoPage: false,
            border: { pt: 0.6, color: "BCC6CE" },
          },
        ),
      );
    if (p.chart) {
      const { kind, unit, points } = p.chart;
      if (
        points.length < 2 ||
        points.some((p) => !p.label.trim() || !Number.isFinite(p.value))
      )
        throw new Error("图表类别或数值无效，请填写后导出。");
      s.addChart(
        kind === "line" ? ppt.ChartType.line : ppt.ChartType.bar,
        [
          {
            name: unit || "数值",
            labels: points.map((p) => p.label),
            values: points.map((p) => p.value),
          },
        ],
        {
          ...box(pos.chart),
          showLegend: false,
          showValue: true,
          dataLabelPosition: kind === "line" ? "t" : "outEnd",
          dataLabelColor: color(t.ink),
          dataLabelFormatCode: points.every((p) => Number.isInteger(p.value))
            ? "0"
            : "General",
          valAxisLabelColor: color(t.ink),
          catAxisLabelColor: color(t.ink),
          catAxisLabelFontSize: Math.max(9, 12 * scale),
          showValAxisTitle: !!unit,
          valAxisTitle: unit,
          valAxisTitleColor: color(t.ink),
          valGridLine: { color: "9BA9AF", transparency: 65 },
          chartColors: [color(t.accent)],
          barDir: "col",
          lineSize: 3,
          lineDataSymbol: "circle",
          showTitle: false,
        },
      );
    }
    if (p.image) {
      const { x, y, w, h } = box(pos.image);
      const ratio = p.imageRatio || w / h;
      const width = (Math.min(w, h * ratio) * (p.zoom || 100)) / 100,
        height = width / ratio;
      s.addImage({
        data: p.image,
        objectName: objectName("image"),
        x: x + (w - width) / 2,
        y: y + (h - height) / 2,
        w: width,
        h: height,
      });
    }
    for (const o of p.objects || [])
      atLayer(o.layer, () => {
        const geometry = box([
          (o.x * 13.3333) / 100,
          (o.y * 7.5) / 100,
          (o.w * 13.3333) / 100,
          (o.h * 7.5) / 100,
        ]);
        if (o.type === "asset" && o.image)
          s.addImage({
            ...geometry,
            data: o.image,
            objectName: objectName(o.id),
            altText: o.assetName,
          });
        else if (o.type === "text")
          s.addText(o.text, {
            ...geometry,
            objectName: objectName(o.id),
            color: color(o.ink),
            fontSize: o.size * fontScale,
            bold: o.bold,
            italic: o.italic,
            fontFace: o.font,
            align: o.align,
            underline: o.underline,
            strike: o.strike,
            ...(o.highlight ? { highlight: color(o.highlight) } : {}),
            ...(o.color && o.color !== "transparent"
              ? { fill: { color: color(o.color) } }
              : {}),
            ...(o.url ? { hyperlink: { url: o.url } } : {}),
            margin: 0,
            fit: "shrink",
          });
        else
          s.addShape(ppt.ShapeType[o.type] || ppt.ShapeType.rect, {
            ...geometry,
            objectName: objectName(o.id),
            fill: { color: color(o.color) },
            line: { transparency: 100 },
          });
      });
    pending.sort((a, b) => a.layer - b.layer).forEach(({ draw }) => draw());
    if (p.media) {
      const video = p.media.type === "video";
      s.addMedia({
        type: p.media.type,
        data: p.media.data,
        extn: p.media.ext,
        ...box(video ? [8.3, 4.35, 4.2, 2.36] : [11.1, 5.96, 1.35, 0.74]),
      });
    }
    if (p.footer) {
      const opts = { ...base, fontSize: 11, margin: 0 };
      s.addText(p.footer.text, { ...opts, ...box([0.8, 7, 10, 0.25]) });
      if (p.footer.number)
        s.addText(String(project.pages.findIndex((s) => s.id === p.id) + 1), {
          ...opts,
          ...box([11.4, 7, 1.05, 0.25]),
          align: "right",
        });
    }
    s.addNotes(
      [p.notes || "", ...(p.comments?.length ? ["批注", ...p.comments] : [])]
        .filter(Boolean)
        .join("\n"),
    );
  }
  return ppt;
}
export async function writePptx(project, pages) {
  const blob = await buildPpt(project, pages).write({ outputType: "blob" });
  return addPptxMotion(blob, pages);
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
