import React, { useEffect, useRef, useState } from "react";
import {
  CircleHelp,
  Download,
  Files,
  ImageIcon,
  Search,
  Volume2,
  X,
} from "lucide-react";
import {
  loadMasterAssets,
  masterAssetUrl,
  readMasterAsset,
} from "./master-assets";
import "./master-assets.css";

function AssetPreview({ item, small = false }) {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (
      !item ||
      !(
        item.type.startsWith("image/") ||
        (!small && item.type.startsWith("audio/"))
      )
    )
      return;
    let released = false;
    let url;
    readMasterAsset(item, true)
      .then((blob) => {
        if (released) return;
        url = URL.createObjectURL(blob);
        setPreview({ id: item.id, url });
      })
      .catch(() => {});
    return () => {
      released = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [item, small]);
  const url = preview?.id === item?.id ? preview?.url : null;
  if (item?.type.startsWith("audio/")) {
    return !small && url ? (
      <audio controls src={url} preload="metadata" />
    ) : (
      <Volume2 size={20} aria-hidden="true" />
    );
  }
  return url ? (
    <img src={url} alt={small ? "" : item.name} />
  ) : item?.type.startsWith("image/") ? (
    <ImageIcon size={20} aria-hidden="true" />
  ) : (
    <Files size={20} aria-hidden="true" />
  );
}
export default function MasterAssetPicker({ initial, close, insert }) {
  const [catalog, setCatalog] = useState(null),
    [error, setError] = useState("");
  const [category, setCategory] = useState(initial),
    [group, setGroup] = useState("");
  const [query, setQuery] = useState(""),
    [limit, setLimit] = useState(36);
  const [selected, setSelected] = useState(null),
    [adding, setAdding] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    let canceled = false;
    loadMasterAssets()
      .then((data) => {
        if (!canceled) setCatalog(data);
      })
      .catch((error) => {
        if (!canceled) setError(error.message);
      });
    return () => {
      canceled = true;
      node.close();
    };
  }, []);
  const list =
    catalog?.entries.filter((item) => item.category === category) || [];
  const groups = [...new Set(list.map((item) => item.group))].sort();
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matched = list.filter(
    (item) =>
      (!group || item.group === group) &&
      terms.every((word) =>
        (item.name + " " + item.group).toLowerCase().includes(word),
      ),
  );
  const packageName =
    selected?.package ||
    (group && category === "icons" ? "icons-" + group : category);
  function filter(next) {
    setCategory(next);
    setGroup("");
    setQuery("");
    setSelected(null);
    setLimit(36);
  }
  async function apply() {
    if (!selected || adding) return;
    setAdding(true);
    setError("");
    try {
      await insert(selected);
      close();
    } catch (error) {
      setError(error.message);
      setAdding(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="master-assets"
      aria-label="素材库"
      onCancel={(e) => {
        e.preventDefault();
        if (!adding) close();
      }}
    >
      <div className="master-assets-header">
        <h2>素材库</h2>
        <button
          type="button"
          aria-label="关闭素材库"
          title="关闭"
          onClick={close}
          disabled={adding}
        >
          <X size={17} />
        </button>
      </div>
      {error && <p role="status">{error}</p>}
      {!catalog ? (
        <p>{error ? "关闭后可重新打开素材库。" : "正在加载素材…"}</p>
      ) : (
        <>
          <nav className="master-categories" aria-label="素材分类">
            {Object.entries(catalog.categories).map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={category === key}
                onClick={() => filter(key)}
                disabled={adding}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="master-assets-filters">
            <label>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="搜索素材"
                placeholder={
                  category === "icons"
                    ? "搜索英文图标名，如 search、cloud"
                    : "搜索素材名称"
                }
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(36);
                  setSelected(null);
                }}
              />
            </label>
            {groups.length > 1 && (
              <select
                aria-label="素材系列"
                value={group}
                onChange={(e) => {
                  setGroup(e.target.value);
                  setLimit(36);
                  setSelected(null);
                }}
              >
                <option value="">全部系列</option>
                {groups.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            )}
            <span>{matched.length} 项</span>
          </div>
          <div className="master-assets-body">
            {matched.length > 0 ? (
              <div className="master-assets-grid">
                {matched.slice(0, limit).map((item) => (
                  <button
                    type="button"
                    title={item.name}
                    key={item.id}
                    aria-pressed={selected?.id === item.id}
                    onClick={() => setSelected(item)}
                    disabled={adding}
                  >
                    <div className="master-asset-preview">
                      <AssetPreview item={item} small />
                    </div>
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p>
                {category === "skill"
                  ? "可在下方下载完整技能源码、工作流及说明。"
                  : "没有匹配的素材。"}
              </p>
            )}
            {matched.length > limit && (
              <button
                type="button"
                className="master-more"
                onClick={() => setLimit(limit + 36)}
              >
                查看更多
              </button>
            )}
          </div>
          {selected && (
            <div className="master-selected">
              <div className="master-asset-preview">
                <AssetPreview item={selected} />
              </div>
              <div>
                <strong>{selected.name}</strong>
                <small>{selected.group}</small>
              </div>
              {insert && selected.type !== "text/markdown" && (
                <button
                  className="primary"
                  type="button"
                  disabled={adding}
                  onClick={apply}
                >
                  {adding ? "正在插入…" : "插入当前页"}
                </button>
              )}
            </div>
          )}
          <footer className="master-assets-footer">
            {category === "icons" && !group && !selected ? (
              groups.map((name) => (
                <a
                  key={name}
                  download
                  href={masterAssetUrl("icons-" + name + ".zip")}
                  title={"下载 " + name}
                >
                  <Download size={15} aria-hidden="true" />
                  {name}
                </a>
              ))
            ) : (
              <a download href={masterAssetUrl(packageName + ".zip")}>
                <Download size={16} aria-hidden="true" />
                下载原始素材包
              </a>
            )}
            {(category === "icons" || category === "sounds") && (
              <a
                href={masterAssetUrl(category + "-notices.md")}
                target="_blank"
                rel="noreferrer"
              >
                <CircleHelp size={16} aria-hidden="true" />
                许可与来源
              </a>
            )}
          </footer>
        </>
      )}
    </dialog>
  );
}
