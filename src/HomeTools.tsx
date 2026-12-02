import React from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Clipboard,
  Copy,
  Ellipsis,
  Eraser,
  FilePlus2,
  Highlighter,
  Italic,
  Languages,
  List,
  ListOrdered,
  Minus,
  Paintbrush,
  Plus,
  Redo2,
  Scissors,
  Search,
  Sparkles,
  SquareMousePointer,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
} from "lucide-react";
import { RibbonButton, RibbonGroup, RibbonMenu } from "./RibbonControls";
import FontOptions from "./FontOptions";

export default function HomeTools({ actions, disabled, page }) {
  const {
    addPage,
    format,
    align,
    clipboard,
    adjustFont,
    paragraph,
    reset,
    find,
    replace,
    translate,
    selectObjects,
    section,
    newSingle,
  } = actions;
  const icon = (Icon, label, action) => (
    <RibbonButton
      icon={Icon}
      label={label}
      action={action}
      disabled={disabled}
      compact
    />
  );
  const command = (Icon, label, action) => (
    <RibbonButton
      icon={Icon}
      label={label}
      action={action}
      disabled={disabled}
    />
  );
  return (
    <>
      <RibbonGroup label="幻灯片">
        <RibbonButton
          icon={FilePlus2}
          label="新建幻灯片"
          caption="新建"
          action={addPage}
          accent
        />
        <RibbonButton
          icon={Sparkles}
          label="AI 生成单页"
          caption="AI 单页"
          disabled={disabled}
          action={newSingle}
        />
      </RibbonGroup>
      <RibbonGroup label="剪贴板">
        {icon(Clipboard, "粘贴", () => clipboard("paste"))}
        {icon(Copy, "复制文字", () => clipboard("copy"))}
      </RibbonGroup>
      <RibbonGroup label="字体">
        <div className="ribbon-rows">
          <div className="ribbon-row">
            <select
              aria-label="编辑字体"
              defaultValue=""
              disabled={disabled}
              onChange={(e) =>
                e.target.value && format({ fontFace: e.target.value })
              }
            >
              <option value="">字体</option>
              <FontOptions />
            </select>
            <select
              aria-label="编辑字号"
              defaultValue=""
              disabled={disabled}
              onChange={(e) =>
                e.target.value && format({ fontSize: +e.target.value })
              }
            >
              <option value="">字号</option>
              {[12, 14, 16, 20, 24, 28, 32, 36, 44, 52].map((size) => (
                <option key={size}>{size}</option>
              ))}
            </select>
          </div>
          <div className="ribbon-row">
            {icon(Bold, "加粗", () => actions.toggleTextStyle("bold"))}
            {icon(Italic, "斜体", () => actions.toggleTextStyle("italic"))}
            {icon(Underline, "下划线", () =>
              actions.toggleTextStyle("underline"),
            )}
            <label className="ribbon-ink" title="文字颜色">
              <span aria-hidden="true">A</span>
              <input
                aria-label="编辑文字颜色"
                type="color"
                disabled={disabled}
                onChange={(e) => format({ color: e.target.value.slice(1) })}
              />
            </label>
          </div>
        </div>
      </RibbonGroup>
      <RibbonGroup label="段落">
        <div className="ribbon-rows">
          <div className="ribbon-row">
            {icon(AlignLeft, "左对齐文字", () => align("left"))}
            {icon(AlignCenter, "居中对齐文字", () => align("center"))}
            {icon(AlignRight, "右对齐文字", () => align("right"))}
          </div>
          <div className="ribbon-row">
            {icon(List, "项目符号", () => paragraph("bullets"))}
            {icon(ListOrdered, "编号列表", () => paragraph("number"))}
            <select
              aria-label="段落行距"
              title="行距"
              disabled={disabled}
              value={page?.paragraph?.line || ""}
              onChange={(e) => paragraph("line", +e.target.value)}
            >
              <option value="">行距</option>
              <option value="1">单倍</option>
              <option value="1.2">1.2 倍</option>
              <option value="1.5">1.5 倍</option>
              <option value="2">双倍</option>
            </select>
          </div>
        </div>
      </RibbonGroup>
      <RibbonGroup label="编辑">
        <RibbonButton
          icon={Search}
          label="查找文字"
          caption="查找"
          action={find}
          disabled={disabled}
        />
        <RibbonMenu icon={Ellipsis} label="更多编辑">
          <section aria-label="编辑操作">
            <h3>编辑</h3>
            {command(Search, "替换文字", replace)}
            {command(Scissors, "剪切", () => clipboard("cut"))}
            {command(Paintbrush, "格式刷", () => clipboard("paint"))}
            {command(SquareMousePointer, "选择自由对象", selectObjects)}
            {command(Languages, "翻译当前页", translate)}
          </section>
          <section aria-label="文字与段落格式">
            <h3>文字与段落</h3>
            {command(Plus, "增大字号", () => adjustFont(2))}
            {command(Minus, "减小字号", () => adjustFont(-2))}
            {command(Eraser, "清除格式", () => format(null))}
            {command(Strikethrough, "删除线", () =>
              actions.toggleTextStyle("strike"),
            )}
            {command(Superscript, "上标", () =>
              format({ superscript: true, subscript: false }),
            )}
            {command(Subscript, "下标", () =>
              format({ subscript: true, superscript: false }),
            )}
            {command(AlignJustify, "两端对齐", () => align("justify"))}
            <label className="ribbon-menu-label">
              <Highlighter size={16} aria-hidden="true" /> 文字高亮
              <input
                aria-label="文字高亮"
                type="color"
                defaultValue="#fff08c"
                disabled={disabled}
                onChange={(e) => format({ highlight: e.target.value.slice(1) })}
              />
            </label>
            <label className="ribbon-menu-label">
              段落缩进
              <select
                aria-label="段落缩进"
                disabled={disabled}
                value={page?.paragraph?.indent || ""}
                onChange={(e) => paragraph("indent", +e.target.value)}
              >
                <option value="">无</option>
                <option value="12">12 pt</option>
                <option value="24">24 pt</option>
                <option value="36">36 pt</option>
              </select>
            </label>
          </section>
          <section aria-label="幻灯片操作">
            <h3>幻灯片</h3>
            {command(Redo2, "重置布局格式", reset)}
            {command(FilePlus2, "设置节标题", section)}
          </section>
        </RibbonMenu>
      </RibbonGroup>
    </>
  );
}
