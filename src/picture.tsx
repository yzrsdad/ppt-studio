import React, { useState } from "react";
export default function Picture({
  page,
  edit,
  inline = false,
  disabled = false,
}) {
  const [crop, setCrop] = useState(0);
  async function trim() {
    const source = new Image();
    source.src = page.image;
    await source.decode();
    const w = source.naturalWidth,
      h = source.naturalHeight,
      f = Number(crop) / 100;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * (1 - 2 * f)));
    canvas.height = Math.max(1, Math.round(h * (1 - 2 * f)));
    canvas
      .getContext("2d")
      .drawImage(
        source,
        w * f,
        h * f,
        canvas.width,
        canvas.height,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    edit({
      image: canvas.toDataURL("image/png"),
      imageRatio: canvas.width / canvas.height,
    });
  }
  const controls = (
    <div className="picture-controls">
      <label>
        等比缩放{" "}
        <input
          aria-label="图片等比缩放"
          disabled={disabled}
          type="range"
          min="30"
          max="100"
          value={page.zoom || 100}
          onChange={(e) => edit({ zoom: +e.target.value })}
        />
      </label>
      <label>
        四边裁剪 %{" "}
        <input
          aria-label="图片四边裁剪"
          disabled={disabled}
          type="number"
          min="0"
          max="40"
          value={crop}
          onChange={(e) => setCrop(Math.max(0, Math.min(40, +e.target.value)))}
        />
      </label>
      <button
        disabled={disabled || crop === 0}
        onClick={async () => {
          await trim();
          setCrop(0);
        }}
      >
        应用裁剪
      </button>
    </div>
  );
  return inline ? (
    controls
  ) : (
    <details>
      <summary>图片大小与裁剪</summary>
      {controls}
    </details>
  );
}
