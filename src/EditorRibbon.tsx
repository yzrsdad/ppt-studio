import React, { useEffect, useRef, useState } from "react";
import ShapeGallery from "./shape-gallery";
import HomeTools from "./HomeTools";
import ContextRibbon from "./ContextRibbon";
import { RibbonButton as Button, RibbonGroup } from "./RibbonControls";
import {
  BarChart3,
  Copy,
  ImagePlus,
  Layers,
  Trash2,
  Table2,
  MoveDown,
  MoveUp,
  Presentation,
  Type,
} from "lucide-react";

const tabs = [
  ["home", "开始"],
  ["insert", "插入"],
  ["design", "设计"],
  ["arrange", "排列"],
  ["animation", "动画"],
  ["view", "视图"],
];
export default function EditorRibbon({
  page,
  disabled,
  zoom,
  setZoom,
  actions,
  selected,
  insertExtras,
  animations,
  objectContext,
  backgroundRequest,
}) {
  const [tab, setTab] = useState("home");
  const contextKey = objectContext?.key;
  useEffect(() => {
    if (contextKey) setTab("context");
    else setTab((current) => (current === "context" ? "home" : current));
  }, [contextKey]);
  const lastBackgroundRequest = useRef(backgroundRequest);
  useEffect(() => {
    if (lastBackgroundRequest.current !== backgroundRequest) setTab("design");
    lastBackgroundRequest.current = backgroundRequest;
  }, [backgroundRequest]);
  const activeTab = tab === "context" && !objectContext ? "home" : tab;
  const contextualLabel = {
    text: "文本工具",
    shape: "绘图工具",
    picture: "图片工具",
  };
  const {
    move,
    shape,
    table,
    chart,
    picture,
    background,
    layout,
    order,
    duplicateObject,
    removeObjects,
    present,
    notes,
  } = actions;
  return (
    <nav className="editor-ribbon" aria-label="演示文稿功能区">
      <div className="ribbon-tabs">
        {(objectContext
          ? [...tabs, ["context", contextualLabel[objectContext.kind]]]
          : tabs
        ).map(([key, label]) => (
          <button
            key={key}
            className={key === "context" ? "context-ribbon-tab" : undefined}
            aria-pressed={activeTab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="ribbon-tools">
        {activeTab === "context" && (
          <ContextRibbon
            selection={objectContext}
            page={page}
            disabled={disabled}
            actions={actions}
          />
        )}
        {activeTab === "home" && (
          <HomeTools actions={actions} page={page} disabled={disabled} />
        )}
        {activeTab === "insert" && (
          <>
            <RibbonGroup label="基础元素">
              <Button
                icon={Type}
                label="插入文本框"
                caption="文本框"
                disabled={disabled}
                action={() => shape("text")}
              />
              <Button
                icon={ImagePlus}
                label={page?.image ? "替换图片" : "插入图片"}
                caption="图片"
                disabled={disabled}
                action={picture}
              />
              <ShapeGallery insert={shape} disabled={disabled} />
            </RibbonGroup>
            <RibbonGroup label="数据">
              <Button
                icon={Table2}
                label="插入表格"
                caption="表格"
                disabled={disabled}
                action={table}
              />
              <Button
                icon={BarChart3}
                label="插入图表"
                caption="图表"
                disabled={disabled}
                action={chart}
              />
            </RibbonGroup>
            {insertExtras}
          </>
        )}
        {activeTab === "design" && (
          <>
            <RibbonGroup label="页面版式">
              <label>
                页面版式{" "}
                <select
                  aria-label="页版式"
                  value={page?.layout || "正文"}
                  disabled={disabled}
                  onChange={(e) => layout(e.target.value)}
                >
                  {["封面", "正文", "比较", "结束"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </RibbonGroup>
            <RibbonGroup label="幻灯片背景">
              <label className="color-tool">
                背景颜色{" "}
                <input
                  aria-label="幻灯片背景颜色"
                  type="color"
                  disabled={disabled}
                  value={actions.backgroundColor || "#ffffff"}
                  onChange={(e) => background(e.target.value)}
                />
              </label>
              <Button
                label="恢复主题背景"
                disabled={
                  disabled || !(page?.background || page?.backgroundImage)
                }
                action={actions.resetBackground}
              />
              <Button
                icon={ImagePlus}
                label={page?.backgroundImage ? "更改背景图片" : "添加背景图片"}
                action={actions.pickBackground}
                disabled={disabled}
              />
            </RibbonGroup>
          </>
        )}
        {activeTab === "arrange" && (
          <>
            <RibbonGroup label="幻灯片顺序">
              <Button
                icon={MoveUp}
                label="幻灯片前移"
                caption="前移"
                disabled={!page}
                action={() => move(-1)}
              />
              <Button
                icon={MoveDown}
                label="幻灯片后移"
                caption="后移"
                disabled={!page}
                action={() => move(1)}
              />
            </RibbonGroup>
            <RibbonGroup label="对象">
              <Button
                icon={Layers}
                label="所选对象置顶"
                caption="置顶"
                disabled={!selected || disabled}
                action={() => order(true)}
              />
              <Button
                label="所选对象置底"
                caption="置底"
                disabled={!selected || disabled}
                action={() => order(false)}
              />
              <Button
                icon={Copy}
                label="复制所选对象"
                caption="复制"
                disabled={!selected || disabled}
                action={duplicateObject}
              />
              <Button
                icon={Trash2}
                label="删除所选对象"
                caption="删除"
                disabled={!selected || disabled}
                action={removeObjects}
              />
            </RibbonGroup>
          </>
        )}
        {activeTab === "animation" && animations}
        {activeTab === "view" && (
          <RibbonGroup label="放映和视图">
            <Button
              icon={Presentation}
              label="从当前页放映"
              disabled={!page}
              action={present}
            />
            <Button label="跳转到备注" disabled={!page} action={notes} />
            <label>
              缩放{" "}
              <select
                aria-label="缩放幻灯片"
                value={zoom}
                onChange={(e) => setZoom(+e.target.value)}
              >
                {[50, 75, 100, 125, 150].map((z) => (
                  <option key={z} value={z}>
                    {z}%
                  </option>
                ))}
              </select>
            </label>
          </RibbonGroup>
        )}
      </div>
    </nav>
  );
}
