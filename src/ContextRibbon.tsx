import React from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  Crop,
  ImagePlus,
  Italic,
  Layers,
  Trash2,
  Underline,
} from "lucide-react";
import FontOptions from "./FontOptions";
import Picture from "./picture";
import { RibbonButton, RibbonGroup, RibbonMenu } from "./RibbonControls";

export default function ContextRibbon({ selection, page, disabled, actions }) {
  const object = selection.object;
  const update = actions.formatObject;
  if (selection.kind === "picture") {
    return (
      <>
        <RibbonGroup label="图片">
          <RibbonButton
            icon={ImagePlus}
            label="替换图片"
            action={actions.picture}
            disabled={disabled}
          />
          <RibbonButton
            icon={Trash2}
            label="移除图片"
            action={actions.removePicture}
            disabled={disabled}
          />
          <RibbonMenu icon={Crop} label="大小与裁剪">
            <Picture
              page={page}
              edit={actions.editPicture}
              inline
              disabled={disabled}
            />
          </RibbonMenu>
        </RibbonGroup>
      </>
    );
  }
  const locked = disabled || object.locked;
  return (
    <>
      {selection.kind === "text" ? (
        <>
          <RibbonGroup label="文本框字体">
            <div className="ribbon-rows">
              <div className="ribbon-row">
                <select
                  aria-label="文本框字体"
                  value={object.font}
                  disabled={locked}
                  onChange={(e) => update({ font: e.target.value })}
                >
                  <FontOptions current={object.font} />
                </select>
                <input
                  type="number"
                  className="object-font-size"
                  aria-label="文本框字号"
                  min={8}
                  max={100}
                  value={object.size}
                  disabled={locked}
                  onChange={(e) => {
                    if (e.target.value !== "")
                      update({
                        size: Math.min(100, Math.max(8, +e.target.value)),
                      });
                  }}
                />
              </div>
              <div className="ribbon-row">
                {[
                  [Bold, "文本框加粗", "bold"],
                  [Italic, "文本框斜体", "italic"],
                  [Underline, "文本框下划线", "underline"],
                ].map(([icon, label, key]) => (
                  <RibbonButton
                    key={key}
                    icon={icon}
                    label={label}
                    compact
                    pressed={!!object[key]}
                    disabled={locked}
                    action={() => update({ [key]: !object[key] })}
                  />
                ))}
                <label>
                  文字颜色{" "}
                  <input
                    type="color"
                    aria-label="文本框颜色"
                    value={object.ink}
                    disabled={locked}
                    onChange={(e) => update({ ink: e.target.value })}
                  />
                </label>
              </div>
            </div>
          </RibbonGroup>
          <RibbonGroup label="对齐">
            {[
              [AlignLeft, "左", "left"],
              [AlignCenter, "居中", "center"],
              [AlignRight, "右", "right"],
            ].map(([icon, label, align]) => (
              <RibbonButton
                key={align}
                icon={icon}
                label={"文本框" + label + "对齐"}
                compact
                pressed={object.align === align}
                disabled={locked}
                action={() => update({ align })}
              />
            ))}
          </RibbonGroup>
        </>
      ) : (
        object.type !== "asset" && (
          <RibbonGroup label="形状样式">
            <label>
              填充{" "}
              <input
                type="color"
                aria-label="形状填充色"
                value={object.color}
                disabled={locked}
                onChange={(e) => update({ color: e.target.value })}
              />
            </label>
          </RibbonGroup>
        )
      )}
      <RibbonGroup label="排列">
        <RibbonButton
          icon={Layers}
          label="置顶"
          action={() => actions.order(true)}
          disabled={locked}
        />
        <RibbonButton
          label="置底"
          action={() => actions.order(false)}
          disabled={locked}
        />
        <RibbonButton
          icon={Copy}
          label="复制对象"
          action={actions.duplicateObject}
          disabled={locked}
        />
        <RibbonButton
          icon={Trash2}
          label="删除对象"
          action={actions.removeObjects}
          disabled={locked}
        />
      </RibbonGroup>
    </>
  );
}
