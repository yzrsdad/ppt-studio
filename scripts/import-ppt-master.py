"""Build the local PPT Master library from its pinned upstream release."""
import argparse
import collections
import json
import pathlib
import re
import tarfile
import tempfile
import urllib.request
import zipfile
from urllib.parse import quote
from xml.etree import ElementTree

REVISION = "36da87803977e55bb6ea5de6ec1deab18f4656c2"
SOURCE = "https://github.com/hugohe3/ppt-master"
ROOT = pathlib.Path(__file__).resolve().parents[1]
BUNDLE = ROOT / "bundle" / "master-assets"
ROLE_FILES = (
    "strategist.md", "executor-base.md", "native-data-interface.md", "visual-review.md",
)
CATEGORIES = {
    "layouts": "页面版式",
    "styles": "设计风格",
    "decks": "整套模板",
    "brands": "品牌预设",
    "icons": "图标",
    "charts": "图表示例",
    "tables": "表格示例",
    "sounds": "音效",
    "references": "图片参考",
    "skill": "技能文件",
}
FORMATS = {
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
}
LAYOUTS = {
    "presentation_core": ("演示通用", "16:9", "#F3F5FA", "#17264D", "#3B62CC", "grid"),
    "presentation_core_43": ("经典 4:3", "4:3", "#F2F5F8", "#173458", "#2C7399", "grid"),
    "editorial_bleed": ("满幅编辑风", "16:9", "#F7EFE5", "#302525", "#9D4D36", "editorial"),
    "report_core": ("正式报告", "16:9", "#F7F8F9", "#192C3D", "#1C6689", "grid"),
    "moments_square": ("方形社交海报", "1:1", "#F8EEFB", "#342044", "#8454A9", "orbit"),
    "story_vertical": ("竖版故事", "9:16", "#EAF3FF", "#263660", "#5B52AE", "editorial"),
    "xiaohongshu_post": ("竖版图文", "3:4", "#FEF2EA", "#3A2028", "#B6415D", "editorial"),
}


def json_file(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def entry(relative):
    parts = relative.split("/")
    if parts[0] == "templates":
        kind = parts[1] if len(parts) > 2 else "skill"
        group = parts[2] if len(parts) > 3 else kind
    elif parts[0] == "references":
        kind = "references"
        group = parts[2] if len(parts) > 3 else "references"
    else:
        kind = group = "skill"
    if kind not in CATEGORIES:
        kind = group = "skill"
    package = f"icons-{group}" if kind == "icons" and len(parts) > 3 else kind
    return kind, group, package


def editable_cover(data):
    root = ElementTree.fromstring(data)
    _, _, width, height = (float(value) for value in root.attrib["viewBox"].split())
    nodes = list(root.iter())
    by_id = {node.attrib.get("id"): node for node in nodes}
    hex_color = re.compile(r"#[0-9a-fA-F]{6}$")
    cover = {}
    for key, kind in (("title", "title"), ("body", "subtitle")):
        slot = next((node for node in nodes if node.attrib.get("data-pptx-placeholder") == kind), None)
        if slot is None or "data-pptx-bounds" not in slot.attrib:
            return {}
        x, y, w, h = (float(value) for value in slot.attrib["data-pptx-bounds"].split())
        carrier = by_id.get(slot.attrib["id"].removesuffix("-slot") + "-carrier")
        attrs = carrier.attrib if carrier is not None else {}
        size = float(attrs.get("font-size", 36 if key == "title" else 19))
        fill = attrs.get("fill", "")
        cover[key] = {
            "box": [x * 13.3333 / width, y * 7.5 / height, w * 13.3333 / width, h * 7.5 / height],
            "size": min(96, max(10, size * 960 / width)),
            "color": fill if hex_color.fullmatch(fill) else "#23324A",
            "align": {"middle": "center", "end": "right"}.get(attrs.get("text-anchor"), "left"),
        }
    art = []
    bg = None
    for node in nodes:
        attrs = node.attrib
        name = attrs.get("id", "")
        fill = attrs.get("fill", "")
        if not hex_color.fullmatch(fill) or "transform" in attrs:
            continue
        tag = node.tag.split("}")[-1]
        if tag == "rect" and all(value in attrs for value in ("width", "height")):
            try:
                x, y, w, h = (float(attrs.get(key, 0)) for key in ("x", "y", "width", "height"))
            except ValueError:
                continue
            if "background" in name and w >= width and h >= height:
                bg = fill
            elif ("master-" in name or "accent" in name) and "slot" not in name and w > 0 and h > 0:
                art.append({"type": "rect", "color": fill, "x": x / width * 100, "y": y / height * 100,
                            "w": w / width * 100, "h": h / height * 100})
    return {"coverLayout": {**cover, "art": art}, **({"nativeCover": bg} if bg else {})}


def run(archive):
    BUNDLE.mkdir(parents=True, exist_ok=True)
    files = {}
    with tarfile.open(archive) as original:
        for member in original:
            parts = member.name.split("/")
            if member.isfile() and parts[1:3] == ["skills", "ppt-master"]:
                path = "/".join(parts[3:])
                if path and all(part not in ("", ".", "..") for part in path.split("/")):
                    files[path] = original.extractfile(member).read()
    license_text = files["LICENSE"]
    vendor = ROOT / "vendor" / "presentation" / "ppt-master"
    role_dir = vendor / "roles"
    role_dir.mkdir(parents=True, exist_ok=True)
    for name in ROLE_FILES:
        (role_dir / name).write_bytes(files["references/" + name])

    packages = collections.defaultdict(list)
    entries = []
    for path in sorted(files):
        kind, group, package = entry(path)
        packages[package].append(path)
        mime = FORMATS.get(pathlib.PurePosixPath(path).suffix.lower())
        if mime or (kind in ("styles", "brands") and path.endswith("/design_spec.md")):
            name = pathlib.PurePosixPath(path).stem
            if not mime:
                name = group
            entries.append({
                "id": path,
                "name": re.sub(r"[_-]+", " ", name).strip(),
                "group": group,
                "category": kind,
                "package": package,
                "type": mime or "text/markdown",
            })
    notices = {
        "sounds": "templates/sounds/THIRD_PARTY_NOTICES.md",
        "icons": "templates/icons/THIRD_PARTY_NOTICES.md",
    }
    for name, paths in sorted(packages.items()):
        with zipfile.ZipFile(BUNDLE / f"{name}.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=6) as output:
            for path in paths:
                output.writestr(path, files[path])
            if "LICENSE" not in paths:
                output.writestr("LICENSE", license_text)
            notice = notices.get("icons" if name.startswith("icons-") else name)
            if notice and notice not in paths:
                output.writestr(notice, files[notice])
    for kind, notice in notices.items():
        path = BUNDLE / f"{kind}-notices.md"
        path.write_bytes(files[notice])

    previews = BUNDLE / "previews"
    previews.mkdir(exist_ok=True)
    layout_themes = {}
    for key, (name, ratio, bg, cover, accent, motif) in LAYOUTS.items():
        prefix = f"templates/layouts/{key}/"
        samples = [e for e in entries if e["id"].startswith(prefix) and e["type"] == "image/svg+xml"]
        images = []
        for i, sample in enumerate(samples[:4]):
            filename = f"{key}-{i + 1}.svg"
            (previews / filename).write_bytes(files[sample["id"]])
            images.append(f"master-assets/previews/{filename}")
        if images:
            native = editable_cover(files[samples[0]["id"]])
            cover = native.pop("nativeCover", cover)
            layout_themes["master-" + key] = {
                "name": name, "origin": "PPT Master", "style": "PPT Master 版式",
                "use": "通用", "color": "通用", "bg": bg, "ink": cover,
                "cover": cover, "coverInk": "#ffffff", "accent": accent, "motif": motif,
                "masterLayout": key, "masterPreviews": images, "masterRatio": ratio,
                "masterSourceRatio": "1:1" if key == "moments_square" else ratio,
                "source": f"{SOURCE}/tree/{REVISION}/skills/ppt-master/templates/layouts/{quote(key)}",
                "pages": len(samples),
                **native,
            }
    json_file(ROOT / "src" / "master-layouts.json", layout_themes)
    counts = collections.Counter(item["category"] for item in entries)
    json_file(BUNDLE / "index.json", {
        "revision": REVISION,
        "categories": CATEGORIES,
        "entries": entries,
        "packages": {name: len(paths) for name, paths in packages.items()},
        "counts": counts,
    })
    print("PPT Master totals:", dict(counts))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", nargs="?", type=pathlib.Path)
    args = parser.parse_args()
    if args.archive:
        run(args.archive)
    else:
        with tempfile.TemporaryDirectory() as temporary:
            archive = pathlib.Path(temporary) / "ppt-master.tar.gz"
            urllib.request.urlretrieve(f"https://codeload.github.com/hugohe3/ppt-master/tar.gz/{REVISION}", archive)
            run(archive)
