import React from "react";

const fonts = {
  中文: [
    ["Microsoft YaHei", "微软雅黑"],
    ["SimSun", "宋体"],
    ["SimHei", "黑体"],
    ["DengXian", "等线"],
    ["KaiTi", "楷体"],
    ["FangSong", "仿宋"],
    ["Noto Sans CJK SC", "思源黑体"],
    ["Noto Serif CJK SC", "思源宋体"],
  ],
  西文: [
    ["Aptos"],
    ["Arial"],
    ["Calibri"],
    ["Cambria"],
    ["Georgia"],
    ["Segoe UI"],
    ["Tahoma"],
    ["Times New Roman"],
    ["Trebuchet MS"],
    ["Verdana"],
    ["Consolas"],
  ],
};

export default function FontOptions({ current }) {
  return (
    <>
      {current &&
        !Object.values(fonts)
          .flat()
          .some(([font]) => font === current) && (
          <option value={current}>{current}</option>
        )}
      {Object.entries(fonts).map(([group, entries]) => (
        <optgroup key={group} label={group}>
          {entries.map(([font, label]) => (
            <option key={font} value={font}>
              {label || font}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}
