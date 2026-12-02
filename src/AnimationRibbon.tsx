import React, { useState } from "react";
import { Play } from "lucide-react";
import { RibbonButton, RibbonGroup } from "./RibbonControls";
import { entrances, pageEntrances, transitions } from "./animation";
const speeds = { fast: "快", med: "中", slow: "慢" };
export default function AnimationRibbon({
  page,
  selected,
  update,
  disabled,
  play,
}) {
  const [choice, choose] = useState("title");
  if (!page) return null;
  const list = pageEntrances(page);
  const options = [
    ["title", "标题"],
    ["body", "正文"],
    ...(page.image ? [["image", "主图片"]] : []),
    ...(page.objects || []).map((o, i) => [
      o.id,
      o.type === "text"
        ? o.text?.trim().slice(0, 20) || "文本框 " + (i + 1)
        : "形状 " + (i + 1),
    ]),
  ];
  const target = options.some(([id]) => id === choice) ? choice : "title";
  const effect = list.find((e) => e.target === target);
  const patch = (value) => {
    const next = {
      target,
      effect: effect?.effect || "appear",
      speed: effect?.speed || "med",
      ...value,
    };
    const existing = list.findIndex((e) => e.target === target);
    const all = [...list];
    if (!next.effect) {
      if (existing >= 0) all.splice(existing, 1);
    } else if (existing >= 0) all[existing] = next;
    else all.push(next);
    update({ entrances: all });
  };
  const reorder = (i, delta) => {
    const next = [...list];
    const [item] = next.splice(i, 1);
    next.splice(i + delta, 0, item);
    update({ entrances: next });
  };
  return (
    <>
      <RibbonGroup label="幻灯片切换">
        <label>
          切换效果
          <select
            aria-label="页面切换效果"
            value={page.transition?.type || ""}
            disabled={disabled}
            onChange={(e) =>
              update({
                transition: {
                  type: e.target.value,
                  speed: page.transition?.speed || "med",
                },
              })
            }
          >
            <option value="">无</option>
            {Object.entries(transitions).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          切换速度
          <select
            aria-label="页面切换速度"
            value={page.transition?.speed || "med"}
            disabled={disabled || !page.transition?.type}
            onChange={(e) =>
              update({
                transition: { ...page.transition, speed: e.target.value },
              })
            }
          >
            {Object.entries(speeds).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </RibbonGroup>
      <RibbonGroup label="对象动画">
        <label>
          播放对象
          <select
            aria-label="进入动画对象"
            value={target}
            onChange={(e) => choose(e.target.value)}
          >
            {options.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {selected.length === 1 &&
          options.some(([id]) => id === selected[0]) && (
            <button onClick={() => choose(selected[0])}>使用选中对象</button>
          )}
        <label>
          进入
          <select
            aria-label="对象进入动画"
            value={effect?.effect || ""}
            disabled={disabled}
            onChange={(e) => patch({ effect: e.target.value })}
          >
            <option value="">无</option>
            {Object.entries(entrances).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          速度
          <select
            aria-label="对象动画速度"
            value={effect?.speed || "med"}
            disabled={disabled || !effect}
            onChange={(e) => patch({ speed: e.target.value })}
          >
            {Object.entries(speeds).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </RibbonGroup>
      <RibbonGroup label="播放">
        {!!list.length && (
          <details className="ribbon-popup">
            <summary>播放顺序</summary>
            <div className="ribbon-popover animation-order">
              {list.map((e, i) => (
                <div key={e.target}>
                  <span>
                    {i + 1}. {options.find(([id]) => id === e.target)?.[1]}
                  </span>
                  <button
                    aria-label={"第 " + (i + 1) + " 项前移"}
                    disabled={disabled || i === 0}
                    onClick={() => reorder(i, -1)}
                  >
                    ↑
                  </button>
                  <button
                    aria-label={"第 " + (i + 1) + " 项后移"}
                    disabled={disabled || i === list.length - 1}
                    onClick={() => reorder(i, 1)}
                  >
                    ↓
                  </button>
                </div>
              ))}
            </div>
          </details>
        )}
        <RibbonButton icon={Play} label="预览动画" action={play} />
      </RibbonGroup>
    </>
  );
}
