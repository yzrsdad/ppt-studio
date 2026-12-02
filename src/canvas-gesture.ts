import { useRef } from "react";

export function useCanvasGesture(edit) {
  const gesture = useRef(null);

  function start(e, object, keepRatio = false) {
    const element = e.currentTarget;
    const frame = element.parentElement;
    const rect = element.getBoundingClientRect();
    const resize = e.target.classList.contains("obj-resize");
    e.preventDefault();
    gesture.current = {
      id: object.id,
      pointer: e.pointerId,
      element,
      frame,
      clientX: e.clientX,
      clientY: e.clientY,
      offsetX: e.clientX - (resize ? rect.right : rect.left),
      offsetY: e.clientY - (resize ? rect.bottom : rect.top),
      original: { x: object.x, y: object.y, w: object.w, h: object.h },
      resize,
      keepRatio,
      patch: null,
    };
    element.focus({ preventScroll: true });
    element.setPointerCapture(e.pointerId);
  }

  function move(e) {
    const drag = gesture.current;
    if (drag?.pointer !== e.pointerId) return;
    if (
      !drag.patch &&
      Math.hypot(e.clientX - drag.clientX, e.clientY - drag.clientY) < 3
    )
      return;
    const frame = drag.frame.getBoundingClientRect();
    if (!frame.width || !frame.height) return;
    const x = ((e.clientX - drag.offsetX - frame.left) / frame.width) * 100;
    const y = ((e.clientY - drag.offsetY - frame.top) / frame.height) * 100;
    const { original } = drag;
    const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
    if (drag.resize) {
      const maxW = 100 - original.x,
        maxH = 100 - original.y;
      const w = clamp(x - original.x, Math.min(4, maxW), maxW);
      const h = clamp(y - original.y, Math.min(4, maxH), maxH);
      if (drag.keepRatio) {
        const sx = w / original.w,
          sy = h / original.h;
        const scale = Math.min(
          Math.abs(sx - 1) > Math.abs(sy - 1) ? sx : sy,
          maxW / original.w,
          maxH / original.h,
        );
        drag.patch = { w: original.w * scale, h: original.h * scale };
      } else drag.patch = { w, h };
    } else
      drag.patch = {
        x: clamp(x, 0, 100 - original.w),
        y: clamp(y, 0, 100 - original.h),
      };
    drawGeometry(drag.element, drag.patch);
  }

  function end(e, cancel = false) {
    const drag = gesture.current;
    if (drag?.pointer !== e.pointerId) return;
    if (!cancel) move(e);
    gesture.current = null;
    if (!drag.patch) return;
    if (cancel) drawGeometry(drag.element, drag.original);
    else edit(drag.id, drag.patch);
  }

  return {
    start,
    active: gesture,
    handlers: {
      onPointerMove: move,
      onPointerUp: (e) => end(e),
      onPointerCancel: (e) => end(e, true),
      onLostPointerCapture: (e) => end(e, true),
    },
  };
}

function drawGeometry(element, { x, y, w, h }) {
  if (x !== undefined) element.style.left = x + "%";
  if (y !== undefined) element.style.top = y + "%";
  if (w !== undefined) element.style.width = w + "%";
  if (h !== undefined) element.style.height = h + "%";
}
