import { toCanvas } from "html-to-image";

export function rectangle(a, b) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}
export function canvasPoint(e, node) {
  const rect = node.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
  };
}
function intersects(element, frame, area, minimum = 0.5) {
  const r = element.getBoundingClientRect(),
    x = (r.left - frame.left) / frame.width,
    y = (r.top - frame.top) / frame.height;
  const w = r.width / frame.width,
    h = r.height / frame.height;
  const center =
    x + w * 0.5 >= area.x &&
    x + w * 0.5 <= area.x + area.w &&
    y + h * 0.5 >= area.y &&
    y + h * 0.5 <= area.y + area.h;
  const overlap =
    Math.max(0, Math.min(x + w, area.x + area.w) - Math.max(x, area.x)) *
    Math.max(0, Math.min(y + h, area.y + area.h) - Math.max(y, area.y));
  return (
    w > 0 &&
    h > 0 &&
    ((minimum === 0.5 && center) || overlap >= w * h * minimum)
  );
}

export async function captureRegion(canvas, area) {
  const frame = canvas.getBoundingClientRect();
  const targets = Array.from(canvas.querySelectorAll("[data-region-target]"))
    .filter(
      (el) => intersects(el, frame, area) && !(el as HTMLInputElement).disabled,
    )
    .map((el) => JSON.parse(el.getAttribute("data-region-target")));
  const designTargets = Array.from(
    canvas.querySelectorAll("[data-design-target]"),
  )
    .filter((el) => intersects(el, frame, area, 0.94))
    .map((el) => el.getAttribute("data-design-target"));
  const picture = canvas.querySelector("[data-region-picture]");
  const pictureSelected = picture && intersects(picture, frame, area, 0.94);
  const raw = await toCanvas(canvas, {
    pixelRatio: Math.min(2, 1400 / frame.width),
    skipFonts: true,
    filter: (node) => !node.classList?.contains("region-overlay"),
  });
  const scale = Math.min(
    1,
    960 / (raw.width * area.w),
    720 / (raw.height * area.h),
  );
  const crop = document.createElement("canvas");
  crop.width = Math.max(1, Math.round(raw.width * area.w * scale));
  crop.height = Math.max(1, Math.round(raw.height * area.h * scale));
  crop
    .getContext("2d")
    .drawImage(
      raw,
      area.x * raw.width,
      area.y * raw.height,
      area.w * raw.width,
      area.h * raw.height,
      0,
      0,
      crop.width,
      crop.height,
    );
  return {
    image: crop.toDataURL("image/png"),
    targets,
    pictureSelected,
    designTargets,
  };
}

export function patchContainer(page, target) {
  if (!page) return null;
  if (target.oid) return page.objects?.find((o) => o.id === target.oid);
  if (target.itemIndex !== undefined) return page.items?.[target.itemIndex];
  if (target.row !== undefined) return page.table?.[target.row];
  return page;
}
