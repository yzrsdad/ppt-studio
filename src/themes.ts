import downloaded from "./downloaded-templates.json";
import masterLayouts from "./master-layouts.json";
const starterThemes = {
  paper: {
    name: "简约通用",
    bg: "#f6f1e7",
    ink: "#292e27",
    accent: "#82703c",
    tint: "#ebe3d2",
    cover: "#292e27",
    coverInk: "#ffffff",
    motif: "editorial",
  },
  board: {
    name: "商务提案",
    bg: "#eff5f7",
    ink: "#152d42",
    accent: "#176a80",
    tint: "#deebf0",
    cover: "#152d42",
    coverInk: "#f4f7fb",
    motif: "grid",
  },
  pop: {
    name: "创意展示",
    bg: "#f3e6fc",
    ink: "#321942",
    accent: "#a5226d",
    tint: "#eacbf6",
    cover: "#3b1d51",
    coverInk: "#ffffff",
    motif: "orbit",
  },
  marpDefault: {
    name: "Marp · 清晰简报",
    bg: "#ffffff",
    ink: "#24292e",
    accent: "#0366d6",
    tint: "#edf5ff",
    cover: "#24292e",
    coverInk: "#ffffff",
    motif: "grid",
  },
  marpGaia: {
    name: "Marp · 青蓝演讲",
    bg: "#fff8e1",
    ink: "#455a64",
    accent: "#0288d1",
    tint: "#e6f3f8",
    cover: "#455a64",
    coverInk: "#ffffff",
    motif: "orbit",
  },
  marpUncover: {
    name: "Marp · 极简聚焦",
    bg: "#fdfcff",
    ink: "#202228",
    accent: "#009dd5",
    tint: "#e5eef6",
    cover: "#202228",
    coverInk: "#ffffff",
    motif: "editorial",
  },
  field: {
    name: "户外活动",
    bg: "#f4f4e6",
    ink: "#213831",
    accent: "#236a57",
    tint: "#dae8d9",
    cover: "#163e36",
    coverInk: "#ffffff",
    motif: "route",
  },
  studio: {
    name: "杂志叙事",
    bg: "#fff4e9",
    ink: "#40251e",
    accent: "#a73323",
    tint: "#f4dece",
    cover: "#582d26",
    coverInk: "#ffffff",
    motif: "editorial",
  },
  data: {
    name: "数据复盘",
    bg: "#f0f3ff",
    ink: "#241d54",
    accent: "#463789",
    tint: "#e3e0f7",
    cover: "#27234f",
    coverInk: "#ffffff",
    motif: "grid",
  },
};
export const themes = {
  ...Object.fromEntries(
    Object.entries({ ...downloaded, ...masterLayouts }).map(([id, theme]) => [
      id,
      { ...theme, tint: mix(theme.bg, theme.accent, 0.13) },
    ]),
  ),
  ...starterThemes,
};
export const visualTypes = [
  "text",
  "cards",
  "timeline",
  "split",
  "checklist",
  "metric",
] as const;
export const motifs = ["editorial", "grid", "route", "orbit"] as const;
function lum(hex: string) {
  const linear = hex
    .slice(1)
    .match(/../g)
    .map((v) => {
      const n = parseInt(v, 16) / 255;
      return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
    });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}
export function contrast(a, b) {
  const l = lum(a),
    r = lum(b);
  return (Math.max(l, r) + 0.05) / (Math.min(l, r) + 0.05);
}
export const contrasting = (hex) =>
  contrast(hex, "#ffffff") >= 4.5 ? "#ffffff" : "#111111";
export function normalizeDesign(t) {
  return {
    ...t,
    ink: contrast(t.ink, t.bg) >= 4.5 ? t.ink : contrasting(t.bg),
    coverInk: contrasting(t.cover),
    tint: mix(t.bg, t.accent, 0.11),
  };
}
export function mix(bg, accent, amount) {
  return (
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          parseInt(bg.slice(i, i + 2), 16) * (1 - amount) +
            parseInt(accent.slice(i, i + 2), 16) * amount,
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export const resolveTheme = (project) =>
  project.theme === "custom" && project.design
    ? project.design
    : themes[project.theme] || themes.paper;
export const cssTheme = (t) => ({
  "--bg": t.bg,
  "--ink": t.ink,
  "--accent": t.accent,
  "--tint": t.tint,
});
export function pageTheme(project, page) {
  if (!project.visualVersion && project.theme === "board")
    return {
      ...themes.board,
      bg: "#152d42",
      ink: "#f4f7fb",
      accent: "#83c9d6",
    };
  const t = resolveTheme(project);
  if (page.background)
    return { ...t, bg: page.background, ink: contrasting(page.background) };
  return project.visualVersion &&
    (page.layout === "封面" || page.layout === "结束")
    ? { ...t, bg: t.cover, ink: t.coverInk }
    : t;
}
