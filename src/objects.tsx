import React, { useState } from "react";
import { useCanvasGesture } from "./canvas-gesture";
import { shapeAppearance } from "./shape-gallery";
export function createSlideObject(type) {
  return {
    id: crypto.randomUUID(),
    type,
    text: type === "text" ? "文本" : "",
    x: 35,
    y: 37,
    w: type === "text" ? 32 : 24,
    h: type === "text" ? 15 : 28,
    color: type === "text" ? "transparent" : "#7768de",
    ink: "#201b54",
    size: 20,
    bold: false,
    italic: false,
    align: "left",
    font: "Microsoft YaHei",
    locked: false,
  };
}
export function ObjectLayer({
  page,
  read,
  edit,
  selected,
  choose,
  motion,
  linkEnabled,
}) {
  const [editing, setEditing] = useState(null);
  const drag = useCanvasGesture(edit);
  function start(e, object) {
    if (read || e.button !== 0 || e.target.closest("textarea")) return;
    if (!selected.includes(object.id) || e.shiftKey)
      choose(object.id, e.shiftKey);
    if (object.locked || (e.shiftKey && selected.includes(object.id))) return;
    drag.start(e, object, object.type === "asset");
  }
  function editText(element) {
    element.querySelector("textarea")?.focus({ preventScroll: true });
  }

  return (
    <>
      {(page.objects || []).map((o) => {
        const chosen = !read && selected?.includes(o.id);
        const text = o.type === "text";
        const typing = chosen && editing === o.id;
        return (
          <div
            key={o.id}
            data-object-id={!read ? o.id : undefined}
            data-design-target={o.locked ? undefined : o.id}
            className={
              "obj" +
              (chosen ? " selected" : "") +
              (typing ? " obj-editing" : "")
            }
            tabIndex={read ? undefined : 0}
            aria-label={
              read ? undefined : text ? "文本对象 " + o.text : "形状对象"
            }
            style={{
              left: o.x + "%",
              top: o.y + "%",
              width: o.w + "%",
              height: o.h + "%",
              ...motion?.(o.id),
              zIndex: o.layer,
              color: o.ink,
              fontSize: o.size / 9.6 + "cqw",
              fontStyle: o.italic ? "italic" : "normal",
              fontWeight: o.bold ? 700 : 400,
              textAlign: o.align,
              fontFamily: o.font,
              textDecoration:
                [o.underline && "underline", o.strike && "line-through"]
                  .filter(Boolean)
                  .join(" ") || undefined,
            }}
            onFocus={(e) => {
              if (
                !read &&
                e.target === e.currentTarget &&
                !drag.active.current &&
                !chosen
              )
                choose(o.id, false);
            }}
            onPointerDown={(e) => start(e, o)}
            {...drag.handlers}
            onDoubleClick={(e) => {
              if (!read && text && !o.locked && !e.target.closest("textarea"))
                editText(e.currentTarget);
            }}
            onKeyDown={(e) => {
              if (read || !text || o.locked) return;
              if (e.key === "Enter" && e.target === e.currentTarget) {
                e.preventDefault();
                editText(e.currentTarget);
              } else if (e.key === "Escape" && e.target.closest("textarea")) {
                e.preventDefault();
                e.currentTarget.focus({ preventScroll: true });
              }
            }}
          >
            <span
              aria-hidden="true"
              className="obj-surface"
              style={{ background: o.color, ...shapeAppearance(o.type) }}
            />
            {o.type === "asset" && o.image && (
              <img
                className={
                  "obj-asset-image" +
                  (page.importedLayout ? " imported-asset" : "")
                }
                src={o.image}
                alt={o.assetName || "插入素材"}
                draggable={false}
              />
            )}
            {text &&
              (read ? (
                o.url && linkEnabled ? (
                  <a href={o.url} target="_blank" rel="noreferrer">
                    {o.text}
                  </a>
                ) : (
                  o.text
                )
              ) : (
                <textarea
                  aria-label="文本框内容"
                  data-region-target={JSON.stringify({
                    oid: o.id,
                    key: "text",
                  })}
                  disabled={o.locked}
                  tabIndex={-1}
                  value={o.text}
                  onFocus={() => {
                    if (!chosen) choose(o.id, false);
                    setEditing(o.id);
                  }}
                  onBlur={() => setEditing(null)}
                  onChange={(e) => edit(o.id, { text: e.target.value })}
                />
              ))}
            {chosen && !o.locked && (
              <span
                aria-hidden="true"
                className="obj-resize"
                title="拖动调整大小"
              />
            )}
          </div>
        );
      })}
    </>
  );
}

export function ObjectTools({ page, update, selected, setSelected }) {
  const objects = page.objects || [],
    o = objects.find((x) => selected.includes(x.id)),
    active = objects.filter((x) => selected.includes(x.id) && !x.locked);
  function modify(patch) {
    update(objects.map((x) => (active.includes(x) ? { ...x, ...patch } : x)));
  }
  function add(type) {
    const item = createSlideObject(type);
    update([...objects, item]);
    setSelected([item.id]);
  }
  return (
    <details>
      <summary>文本框与形状</summary>
      <div className="actions">
        <button onClick={() => add("text")}>添加文本框</button>
        <button onClick={() => add("rect")}>添加矩形</button>
        {o && (
          <>
            <button
              onClick={() =>
                update(
                  objects.map((x) =>
                    selected.includes(x.id) ? { ...x, locked: !o.locked } : x,
                  ),
                )
              }
            >
              {o.locked ? "解锁对象" : "锁定对象"}
            </button>
            <button
              onClick={() => update(objects.filter((x) => !active.includes(x)))}
            >
              删除选中对象
            </button>
            <button
              onClick={() =>
                update([
                  ...objects.filter((x) => !active.includes(x)),
                  ...active,
                ])
              }
            >
              置顶
            </button>
            {active.length > 1 && (
              <button
                onClick={() =>
                  modify({ x: Math.min(...active.map((x) => x.x)) })
                }
              >
                左对齐对象
              </button>
            )}
            <button onClick={() => modify({ bold: !o.bold })}>粗体</button>
            <button onClick={() => modify({ italic: !o.italic })}>斜体</button>
            <button
              onClick={() =>
                modify({ align: o.align === "center" ? "left" : "center" })
              }
            >
              居中
            </button>
            <input
              aria-label="文字颜色"
              type="color"
              value={o.ink}
              onChange={(e) => modify({ ink: e.target.value })}
            />
            {["x", "y", "w", "h", "size"].map((k, i) => (
              <label key={k}>
                {["横坐标 %", "纵坐标 %", "宽 %", "高 %", "字号"][i]}
                <input
                  type="number"
                  value={Math.round(o[k])}
                  min={k === "x" || k === "y" ? 0 : 1}
                  max={100}
                  onChange={(e) =>
                    modify({
                      [k]: Math.min(
                        100,
                        Math.max(
                          k === "x" || k === "y" ? 0 : 1,
                          +e.target.value,
                        ),
                      ),
                    })
                  }
                />
              </label>
            ))}
          </>
        )}
      </div>
    </details>
  );
}
