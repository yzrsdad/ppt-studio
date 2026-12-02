import React, { useState } from "react";
import { cssTheme, themes } from "./themes";
import {
  Download,
  ExternalLink,
  LayoutTemplate,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";

const filters = [
  ["origin", "来源"],
  ["use", "用途"],
  ["industry", "行业"],
  ["style", "风格"],
  ["color", "色系"],
];
const labels = {
  origin: "Slide Studio",
  use: "通用",
  industry: "通用",
  style: "基础版式",
  color: "通用",
};
const asset = (t, name) =>
  new URL("./" + t.asset + "/" + name, import.meta.url).href;
export default function Templates({ value, choose, personal = [], upload }) {
  const [filtersByKey, setFilters] = useState({}),
    [query, search] = useState(""),
    [detail, see] = useState("");
  const catalog = Object.entries(themes).concat(
    personal.map((t) => ["personal:" + t.id, t]),
  );
  const field = (t, key) => t[key] || labels[key];
  const visible = catalog.filter(
    ([id, t]) =>
      filters.every(
        ([key]) => !filtersByKey[key] || field(t, key) === filtersByKey[key],
      ) &&
      [t.name, t.style, t.industry, t.use, t.origin]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const selected = catalog.find(([id]) => id === detail)?.[1];
  return (
    <section className="template-library" aria-label="模板库">
      <div className="catalog-controls">
        <label className="catalog-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="搜索模板"
            placeholder="搜索模板名称或用途"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {filters.map(([key, label]) => (
          <label key={key}>
            {label}
            <select
              aria-label={"模板" + label}
              value={filtersByKey[key] || ""}
              onChange={(e) =>
                setFilters({ ...filtersByKey, [key]: e.target.value })
              }
            >
              <option value="">全部</option>
              {[...new Set(catalog.map(([, t]) => field(t, key)))]
                .sort()
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
        ))}
        {upload && (
          <label className="file-picker">
            <Upload size={15} aria-hidden="true" /> 上传个人 PPT 模板
            <input
              aria-label="上传个人 PPT 模板"
              type="file"
              accept=".ppt,.pot,.pps,.pptx,.potx,.pptm,.potm,.ppsx,.ppsm"
              onChange={(e) => {
                const file = e.currentTarget.files[0];
                e.currentTarget.value = "";
                if (file) upload(file);
              }}
            />
          </label>
        )}
      </div>
      {selected && (
        <div className="catalog-detail">
          <div className="catalog-detail-head">
            <strong>
              {selected.name} · {selected.style || "基础模板"}
            </strong>
            <div className="catalog-detail-actions">
              {selected.asset && (
                <>
                  <a
                    className="catalog-icon-link"
                    href={asset(selected, "original.pptx")}
                    download={selected.name + ".pptx"}
                    aria-label="下载原版 PPTX"
                    title={"下载原版 PPTX（" + selected.pages + " 页）"}
                  >
                    <Download size={17} aria-hidden="true" />
                  </a>
                  <a
                    className="catalog-icon-link"
                    href={selected.source}
                    target="_blank"
                    rel="noreferrer"
                    title="查看模板来源与 MIT 许可"
                    aria-label="查看模板来源与许可"
                  >
                    <ExternalLink size={16} aria-hidden="true" />
                  </a>
                </>
              )}
              {selected.masterPreviews && (
                <a
                  className="catalog-icon-link"
                  href={selected.source}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="查看 PPT Master 原始版式"
                  title="查看 PPT Master 原始版式"
                >
                  <ExternalLink size={16} aria-hidden="true" />
                </a>
              )}
              <button type="button" onClick={() => see("")}>
                收起预览
              </button>
            </div>
          </div>
          {selected.masterPreviews ? (
            <div className="sampleStrip">
              {selected.masterPreviews.map((path, i) => (
                <figure key={path}>
                  <img
                    src={new URL("./" + path, import.meta.url).href}
                    alt={"PPT Master 版式 " + (i + 1)}
                  />
                </figure>
              ))}
            </div>
          ) : selected.asset ? (
            <>
              <div className="sampleStrip">
                {[1, 4, 8, 11].map((index, i) => (
                  <figure key={index}>
                    <img
                      src={asset(selected, index + ".jpg")}
                      alt={["封面", "正文", "对比", "流程"][i] + "原版样张"}
                    />
                    <figcaption>原版第 {index} 页</figcaption>
                  </figure>
                ))}
              </div>
            </>
          ) : (
            <div
              className="catalog-thumbnail catalog-fallback"
              style={cssTheme(selected)}
            >
              <strong>{selected.name}</strong>
              <span>{selected.style || "基础模板"}</span>
            </div>
          )}
        </div>
      )}
      <div className="catalog-grid">
        <button
          type="button"
          className="catalog-tile"
          aria-pressed={value === "auto"}
          aria-label="AI 自定义主题"
          onClick={() => {
            choose("auto");
            see("");
          }}
        >
          <div className="catalog-auto">
            <Sparkles size={25} aria-hidden="true" />
            <strong>AI 自定义主题</strong>
          </div>
          <div className="catalog-caption">
            <small>根据内容设计</small>
          </div>
        </button>
        {visible.map(([id, t]) => (
          <button
            type="button"
            className="catalog-tile"
            data-origin={field(t, "origin")}
            key={id}
            aria-label={t.name}
            aria-pressed={value === id}
            onClick={() => {
              choose(id);
              see(id);
            }}
          >
            {t.asset ? (
              <img
                className="catalog-thumbnail"
                src={asset(t, "1.jpg")}
                loading="lazy"
                alt=""
              />
            ) : t.masterPreviews ? (
              <img
                className="catalog-thumbnail"
                src={new URL("./" + t.masterPreviews[0], import.meta.url).href}
                loading="lazy"
                alt=""
              />
            ) : (
              <div
                className="catalog-thumbnail catalog-fallback"
                style={cssTheme(t)}
              >
                <LayoutTemplate size={18} aria-hidden="true" />
                <strong>{t.name}</strong>
                <span>{t.style || ""}</span>
              </div>
            )}
            <div className="catalog-caption">
              <strong>{t.name}</strong>
              <small>
                {t.style || "基础模板"} · {field(t, "origin")}
              </small>
            </div>
          </button>
        ))}
      </div>
      {visible.length === 0 && (
        <p>
          没有匹配的模板。
          <button
            type="button"
            onClick={() => {
              setFilters({});
              search("");
            }}
          >
            清除筛选
          </button>
        </p>
      )}
    </section>
  );
}
