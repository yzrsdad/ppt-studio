import React from "react";
import { Image as ImageIcon, Table2, Trash2 } from "lucide-react";
import Picture from "./picture";

export default function RibbonMedia({ page, update, palette, disabled }) {
  if (disabled || !page) return null;
  const { table } = page;
  return (
    <>
      {!!table.length && (
        <details className="ribbon-popup">
          <summary>
            <Table2 size={16} /> 表格设置
          </summary>
          <div className="ribbon-popover">
            <div className="ribbon-popover-actions">
              <button
                onClick={() =>
                  update({ table: [...table, Array(table[0].length).fill("")] })
                }
              >
                增加一行
              </button>
              <button
                onClick={() =>
                  update({ table: table.map((row) => [...row, ""]) })
                }
              >
                增加一列
              </button>
              <button onClick={() => update({ table: table.slice(0, -1) })}>
                删除末行
              </button>
              <button
                onClick={() =>
                  update({
                    table:
                      table[0].length === 1
                        ? []
                        : table.map((row) => row.slice(0, -1)),
                  })
                }
              >
                删除末列
              </button>
            </div>
            <label>
              表头底色
              <input
                type="color"
                value={page.headerColor || palette.accent}
                onChange={(e) => update({ headerColor: e.target.value })}
              />
            </label>
            {table[0].map((_, i) => (
              <label key={i}>
                第 {i + 1} 列宽度
                <input
                  type="range"
                  min={1}
                  max={6}
                  value={page.widths?.[i] || 1}
                  onChange={(e) => {
                    const widths = table[0].map(
                      (_, j) => page.widths?.[j] || 1,
                    );
                    widths[i] = +e.target.value;
                    update({ widths });
                  }}
                />
              </label>
            ))}
          </div>
        </details>
      )}
      {page.image && (
        <details className="ribbon-popup">
          <summary>
            <ImageIcon size={16} /> 图片设置
          </summary>
          <div className="ribbon-popover">
            <Picture page={page} edit={update} />
            <button onClick={() => update({ image: "" })}>
              <Trash2 size={15} /> 移除图片
            </button>
          </div>
        </details>
      )}
    </>
  );
}
