import React, { useEffect, useRef } from "react";
import {
  Clipboard,
  ClipboardPaste,
  Copy,
  ImageDown,
  ImagePlus,
  ImageOff,
  PaintBucket,
  Scissors,
  Trash2,
} from "lucide-react";

export default function CanvasMenu({
  position,
  actions,
  onClose,
  onReturnFocus,
  canEdit,
  hasBackground,
  canEditObject,
}) {
  const menu = useRef(null);
  useEffect(() => {
    if (!position) return;
    const outside = (event) => {
      if (!menu.current?.contains(event.target)) onClose();
    };
    menu.current?.querySelector("button:not(:disabled)")?.focus();
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [position]);
  if (!position) return null;
  const object = position.target;
  const button = (Icon, label, fn, disabled, small = false) => (
    <button
      type="button"
      role="menuitem"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => {
        onClose();
        fn();
      }}
    >
      <Icon size={17} aria-hidden="true" />
      {!small && label}
    </button>
  );
  return (
    <div
      ref={menu}
      className="canvas-menu"
      role="menu"
      aria-label={object ? "对象操作" : "画布操作"}
      style={{ left: position.left, top: position.top }}
      onKeyDown={(e) => {
        const entries = [
          ...menu.current.querySelectorAll("button:not(:disabled)"),
        ];
        const index = entries.indexOf(document.activeElement);
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
          onReturnFocus();
        } else if (
          [
            "ArrowDown",
            "ArrowUp",
            "ArrowRight",
            "ArrowLeft",
            "Home",
            "End",
          ].includes(e.key)
        ) {
          e.preventDefault();
          const direction = ["ArrowDown", "ArrowRight"].includes(e.key)
            ? 1
            : -1;
          entries[
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? entries.length - 1
                : (index + direction + entries.length) % entries.length
          ]?.focus();
        }
      }}
    >
      {object ? (
        button(Trash2, "删除对象", actions.deleteObject, !canEditObject)
      ) : (
        <>
          <div className="canvas-menu-shortcuts">
            {button(
              Copy,
              "复制背景图片",
              () => actions.copy(false),
              !hasBackground,
              true,
            )}
            {button(
              Scissors,
              "剪切背景图片",
              () => actions.copy(true),
              !hasBackground || !canEdit,
              true,
            )}
            {button(
              ClipboardPaste,
              "粘贴为背景",
              () => actions.paste(true),
              !canEdit,
              true,
            )}
            {button(
              Clipboard,
              "粘贴为页面图片",
              () => actions.paste(false),
              !canEdit,
              true,
            )}
          </div>
          {button(
            ImagePlus,
            hasBackground ? "更改背景图片" : "添加背景图片",
            actions.pick,
            !canEdit,
          )}
          {button(
            ImageOff,
            "删除背景图片",
            actions.remove,
            !canEdit || !hasBackground,
          )}
          {button(ImageDown, "背景另存为图片", actions.save, !hasBackground)}
          {button(PaintBucket, "设置背景格式", actions.format, !canEdit)}
        </>
      )}
    </div>
  );
}
