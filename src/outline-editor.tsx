import React, { useState } from "react";
import { rewrite } from "./model";
export default function OutlineEditor({ plan, update, host, source, onError }) {
  const [pending, setPending] = useState(false);
  function replace(i, title) {
    update({
      ...plan,
      pages: plan.pages.map((s, j) => (j === i ? { ...s, title } : s)),
    });
  }
  const layouts = {
    text: "正文",
    cards: "卡片",
    timeline: "时间轴",
    split: "双栏",
    checklist: "清单",
    metric: "关键指标",
    table: "原生表格",
    chart: "原生图表",
  };
  async function regenerate(i) {
    setPending(true);
    try {
      const result = await rewrite(host, {
        instruction: "根据资料，为这一页重新拟一个更具体且简短的标题",
        context: source,
        items: [{ field: "title", text: plan.pages[i].title }],
      });
      replace(i, result.texts[0]);
    } catch (e) {
      onError(e.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <fieldset disabled={pending}>
      <legend>逐页大纲</legend>
      {plan.pages.map((s, i) => (
        <div
          className="actions"
          key={i}
          draggable
          onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const from = Number(e.dataTransfer.getData("text/plain"));
            if (!Number.isInteger(from) || !plan.pages[from]) return;
            const pages = [...plan.pages];
            pages.splice(i, 0, pages.splice(from, 1)[0]);
            update({ ...plan, pages });
          }}
        >
          <label>
            第 {i + 1} 页{" "}
            <input
              aria-label={"大纲标题 " + (i + 1)}
              value={s.title}
              onChange={(e) => replace(i, e.target.value)}
            />
          </label>
          {s.layout !== "封面" && (
            <select
              aria-label={"第 " + (i + 1) + " 页版式"}
              value={s.visual || "text"}
              onChange={(e) =>
                update({
                  ...plan,
                  pages: plan.pages.map((page, j) =>
                    i === j ? { ...page, visual: e.target.value } : page,
                  ),
                })
              }
            >
              {Object.entries(layouts).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          )}
          {s.job && <small title="页面目标">{s.job}</small>}
          <button onClick={() => regenerate(i)}>重拟标题</button>
          <button
            disabled={plan.pages.length === 1}
            onClick={() =>
              update({ ...plan, pages: plan.pages.filter((_, j) => j !== i) })
            }
          >
            删除
          </button>
        </div>
      ))}
      <button
        disabled={plan.pages.length >= 30}
        onClick={() =>
          update({
            ...plan,
            pages: [...plan.pages, { title: "新增页面", layout: "正文" }],
          })
        }
      >
        添加大纲项
      </button>
    </fieldset>
  );
}
