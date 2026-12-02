import JSZip from "jszip";

export const entrances = { appear: "出现", fade: "淡入", fly: "飞入" };
export const transitions = { fade: "淡化", push: "推进", wipe: "擦除" };
const names = { appear: 1, fade: 10, fly: 2 };
const duration = (speed) => ({ fast: 300, med: 600, slow: 1000 })[speed] || 600;
const start = (delay) =>
  '<p:stCondLst><p:cond delay="' + delay + '"/></p:stCondLst>';
const target = (id) => '<p:tgtEl><p:spTgt spid="' + id + '"/></p:tgtEl>';
export const objectName = (key) => "Slide Studio " + key;

function timing(entries) {
  let lastId = 2;
  const nodeId = () => ++lastId;
  const timeline = entries
    .map(({ id, effect, speed }) => {
      const outer = nodeId(),
        inner = nodeId(),
        click = nodeId();
      const visibility =
        '<p:set><p:cBhvr><p:cTn id="' +
        nodeId() +
        '" dur="1" fill="hold">' +
        start(0) +
        "</p:cTn>" +
        target(id) +
        '<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>';
      let effects = "";
      if (effect === "fade")
        effects =
          '<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="' +
          nodeId() +
          '" dur="' +
          duration(speed) +
          '"/>' +
          target(id) +
          "</p:cBhvr></p:animEffect>";
      if (effect === "fly") {
        const axis = (field, from) =>
          '<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base"><p:cTn id="' +
          nodeId() +
          '" dur="' +
          duration(speed) +
          '" fill="hold"/>' +
          target(id) +
          "<p:attrNameLst><p:attrName>" +
          field +
          '</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst><p:tav tm="0"><p:val><p:strVal val="' +
          from +
          '"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#' +
          field +
          '"/></p:val></p:tav></p:tavLst></p:anim>';
        effects = axis("ppt_x", "#ppt_x") + axis("ppt_y", "1+#ppt_h/2");
      }
      return (
        '<p:par><p:cTn id="' +
        outer +
        '" fill="hold">' +
        start("indefinite") +
        '<p:childTnLst><p:par><p:cTn id="' +
        inner +
        '" fill="hold">' +
        start(0) +
        '<p:childTnLst><p:par><p:cTn id="' +
        click +
        '" presetID="' +
        names[effect] +
        '" presetClass="entr" presetSubtype="' +
        (effect === "fly" ? 4 : 0) +
        '" fill="hold" grpId="0" nodeType="clickEffect">' +
        start(0) +
        "<p:childTnLst>" +
        visibility +
        effects +
        "</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>"
      );
    })
    .join("");
  const nav = (label, evt) =>
    "<p:" +
    label +
    'CondLst><p:cond evt="on' +
    evt +
    '" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:' +
    label +
    "CondLst>";
  const builds = entries
    .map(({ id }) => '<p:bldP spid="' + id + '" grpId="0" animBg="1"/>')
    .join("");
  return (
    '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>' +
    timeline +
    "</p:childTnLst></p:cTn>" +
    nav("prev", "Prev") +
    nav("next", "Next") +
    "</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst><p:bldLst>" +
    builds +
    "</p:bldLst></p:timing>"
  );
}
export function pageEntrances(page) {
  const targets = new Set([
    "title",
    "body",
    ...(page.image ? ["image"] : []),
    ...(page.objects || []).map((o) => o.id),
  ]);
  return (page.entrances || []).filter(
    (item) => targets.has(item.target) && Object.hasOwn(entrances, item.effect),
  );
}
export async function addPptxMotion(blob, pages) {
  if (
    !pages.some(
      (page) =>
        Object.hasOwn(transitions, page.transition?.type) ||
        pageEntrances(page).length,
    )
  )
    return blob;
  const zip = await JSZip.loadAsync(blob);
  await Promise.all(
    pages.map(async (page, i) => {
      const animations = pageEntrances(page);
      const type = page.transition?.type;
      const validTransition = Object.hasOwn(transitions, type);
      if (!animations.length && !validTransition) return;
      const path = "ppt/slides/slide" + (i + 1) + ".xml";
      const xml = await zip.file(path).async("text");
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      const ns = "http://schemas.openxmlformats.org/presentationml/2006/main";
      const ids = new Map(
        Array.from(doc.getElementsByTagNameNS(ns, "cNvPr")).map((node) => [
          node.getAttribute("name"),
          node.getAttribute("id"),
        ]),
      );
      const entries = animations.flatMap((animation) => {
        const id = ids.get(objectName(animation.target));
        return /^\d+$/.test(id || "") ? [{ ...animation, id }] : [];
      });
      const speed = ["fast", "med", "slow"].includes(page.transition?.speed)
        ? page.transition.speed
        : "med";
      const transition = validTransition
        ? '<p:transition spd="' +
          speed +
          '" advClick="1"><p:' +
          type +
          (type === "fade" ? "/>" : ' dir="l"/>') +
          "</p:transition>"
        : "";
      const content = transition + (entries.length ? timing(entries) : "");
      zip.file(path, xml.replace("</p:sld>", content + "</p:sld>"));
    }),
  );
  return zip.generateAsync({
    type: "blob",
    mimeType:
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    compression: "DEFLATE",
  });
}
