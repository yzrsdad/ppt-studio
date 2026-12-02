"""Convert the downloaded SlideForge artwork to editable native slide primitives."""
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import json

VENDOR = Path("vendor/presentation/slideforge")
NS = {"p": "http://schemas.openxmlformats.org/presentationml/2006/main",
      "a": "http://schemas.openxmlformats.org/drawingml/2006/main"}
EMU = 914400

def nodes(slide):
    return slide.findall(".//p:spTree/p:sp", NS)

def text(shape):
    return "".join(t.text or "" for t in shape.findall("./p:txBody//a:t", NS)).strip()

def color(shape, path, default=None):
    node = shape.find(path + "/a:srgbClr", NS)
    return "#" + node.get("val") if node is not None else default

def coords(shape):
    xform = shape.find("./p:spPr/a:xfrm", NS)
    if xform is None:
        return None
    off, ext = xform.find("a:off", NS), xform.find("a:ext", NS)
    return [round(int(e.get(key))/EMU, 4) for e, key in ((off,"x"),(off,"y"),(ext,"cx"),(ext,"cy"))]

def style(shape):
    rp = shape.find("./p:txBody//a:rPr", NS)
    p = shape.find("./p:txBody//a:pPr", NS)
    return {"box": coords(shape),
            "size": round(int(rp.get("sz", "1700"))/100) if rp is not None else 17,
            "align": {"ctr":"center","r":"right"}.get(p.get("algn") if p is not None else None,"left"),
            "color": color(shape, "./p:txBody//a:rPr/a:solidFill")}

def artwork(slide, chrome=False):
    result = []
    for n in nodes(slide):
        position = coords(n)
        c = color(n, "./p:spPr/a:solidFill")
        geom = n.find("./p:spPr/a:prstGeom", NS)
        if not position or not c or text(n) or geom is None:
            continue
        x,y,w,h = position
        if w > 13 and h > 7.4:
            continue
        if chrome and y >= .82 and y+h <= 7.10:
            continue
        result.append({"type": geom.get("prst"), "x": x/13.3333*100, "y": y/7.5*100,
                       "w": w/13.3333*100, "h": h/7.5*100, "color": c})
    return result

def compile_deck(record):
    with ZipFile(record["file"]) as ppt:
        slides = [ET.fromstring(ppt.read(f"ppt/slides/slide{i}.xml")) for i in (1,4)]
    cover, content = slides
    cover_text = {text(n):n for n in nodes(cover) if text(n)}
    title = style(cover_text[record["name"]])
    subtitle = style(next(n for value,n in cover_text.items() if "副标题" in value))
    backgrounds = [color(nodes(s)[0], "./p:spPr/a:solidFill","#FFFFFF") for s in slides]
    content_text=[n for n in nodes(content) if text(n)]
    accent=style(content_text[0])["color"] or "#297060"
    ink=style(content_text[1])["color"] or "#121926"
    art=artwork(cover)
    assert all(o["type"] in ("rect","ellipse","roundRect") for o in art)
    key=record["id"]
    result={k:record[k] for k in ["name","style","use","industry","color","source","pages"]}
    result.update(bg=backgrounds[1],ink=ink,accent=accent,tint=backgrounds[1],
                  cover=backgrounds[0],coverInk=title["color"],motif="editorial",
                  coverLayout={"title":title,"body":subtitle,"art":art},
                  contentArt=artwork(content,chrome=True), origin="SlideForge",
                  asset=f"catalog/{key}", preferredVisual="timeline" if record["use"]=="活动策划" else "cards")
    return key,result

records=json.loads((VENDOR/"selection.json").read_text(encoding="utf-8-sig"))
assert len(records)==16 and len({r["id"] for r in records})==16
Path("src/downloaded-templates.json").write_text(json.dumps(dict(map(compile_deck,records)),ensure_ascii=False,indent=2),encoding="utf-8")
print(f"Compiled {len(records)} native templates")
