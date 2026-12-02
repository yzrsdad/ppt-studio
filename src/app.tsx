import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { blank, themes, outline, generatePage, rewrite } from "./model";
import { agentMode, directMode, createDeckAgent } from "./agent-run";
import { SlideChart, ChartData } from "./SlideChart";
import { contrasting, cssTheme, pageTheme, resolveTheme } from "./themes";
import { arrangeVisual, ornament } from "./visual";
import { writePptx, download, positions } from "./export";
import AnimationRibbon from "./AnimationRibbon";
import InsertExtras from "./InsertExtras";
import StudioDialog from "./StudioDialog";
import MasterAssetPicker from "./MasterAssetPicker";
import {
  rasterMasterAsset,
  readMasterAsset,
  shortlistMasterIcons,
} from "./master-assets";
import CanvasMenu from "./CanvasMenu";
import FontOptions from "./FontOptions";
import { slideDesign } from "./slide-design";
import { readImage, pngBlob } from "./image-file";
import { pageEntrances } from "./animation";
import "./studio.css";
import "./catalog.css";
import "./studio-polish.css";
import "./editor.css";
import "./project-library.css";
import "./workspace-ui.css";
import "./canvas-edit.css";
import {
  PanelsTopLeft,
  Plus,
  ArrowLeft,
  Presentation,
  Download,
} from "lucide-react";
import { restoreDelta } from "./history";
import { fontRuns, cssStyle, retainTextMarks } from "./format";
import { useCanvasGesture } from "./canvas-gesture";
import OutlineEditor from "./outline-editor";
import RibbonMedia from "./RibbonMedia";
import CreatePanel from "./CreatePanel";
import { inspectPowerPoint, readAttachment } from "./import-files";
import { isTall, slideSize } from "./sizes";
import { pack, unpack, readWorkspace } from "./storage";
import { checkpoint, restore, preflight } from "./revisions";
import { ObjectLayer, ObjectTools, createSlideObject } from "./objects";
import EditorRibbon from "./EditorRibbon";
import { RibbonGroup } from "./RibbonControls";
import { createPictureProposal } from "./region-picture";
import {
  captureRegion,
  canvasPoint,
  patchContainer,
  rectangle,
} from "./selection-region";
import {
  ScanLine,
  Sparkles,
  Send,
  Check,
  X,
  PlusSquare,
  Ellipsis,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  FilePlus2,
  LockKeyhole,
  LockKeyholeOpen,
  ArrowUpRight,
  RotateCcw,
  ImagePlus,
  Moon,
  Sun,
} from "lucide-react";
import { transform } from "./transform";

const id = () => crypto.randomUUID();
const initial = () => ({ projects: [], active: "", personalTemplates: [] });
let host = null,
  persistence = "连接中";
const taskRecord = (stage, start, status, extra = {}) => ({
  id: crypto.randomUUID(),
  stage,
  ms: Date.now() - start,
  at: new Date().toISOString(),
  status,
  ...extra,
});
const storageKey = "ppt-studio-projects-v1";
let saveChain = Promise.resolve(),
  etag,
  confirmed = initial();
function App() {
  const [db, setDB] = useState(initial),
    store = useRef(db),
    [loaded, setLoaded] = useState(false),
    [loadAttempt, reloadWorkspace] = useState(0),
    [message, msg] = useState(""),
    [saveStatus, setSaved] = useState("");
  const [screen, show] = useState("home"),
    [current, select] = useState(""),
    [brief, setBrief] = useState(""),
    [theme, setTheme] = useState("auto"),
    [count, setCount] = useState(""),
    [review, setReview] = useState(false),
    [draft, setDraft] = useState(null),
    [busy, setBusy] = useState(false),
    [extra, setExtra] = useState("");
  const [mode, setMode] = useState(agentMode);
  const [attachments, setAttachments] = useState([]),
    [ratio, setRatio] = useState("16:9"),
    [reading, setReading] = useState(false);
  const [scope, setScope] = useState("slideDesign"),
    [field, setField] = useState("body"),
    [instruction, instruct] = useState(""),
    [proposal, propose] = useState(null),
    [marked, mark] = useState([]),
    [trash, setTrash] = useState(false),
    [preview, setPreview] = useState(false);
  const [showStep, setShowStep] = useState(0);
  const [showPageIndex, setShowPageIndex] = useState(0);
  const playDialog = useRef(null);
  const [objects, pickObjects] = useState([]);
  const [slideMenu, setSlideMenu] = useState(null);
  const [canvasMenu, setCanvasMenu] = useState(null);
  const [masterAssets, setMasterAssets] = useState(null);
  const [pictureSelection, selectPicture] = useState(null);
  const [backgroundRequest, requestBackground] = useState(0);
  const [chromeTheme, setChromeTheme] = useState(() =>
    new URLSearchParams(location.search).get("theme") === "dark"
      ? "dark"
      : "light",
  );
  useEffect(() => {
    document.documentElement.dataset.studioTheme = chromeTheme;
  }, [chromeTheme]);
  const [editorDialog, setEditorDialog] = useState(null);
  const dialogAnswer = useRef(null);
  const [zoom, setZoom] = useState(100),
    [selecting, setSelecting] = useState(false),
    [region, setRegion] = useState(null),
    [drawing, setDrawing] = useState(null),
    [capturing, setCapturing] = useState(false);
  const dragStart = useRef(null),
    canvasRef = useRef(null),
    imageInput = useRef(null),
    backgroundInput = useRef(null),
    backgroundClipboard = useRef(null),
    pendingImagePaste = useRef(null),
    mediaPicker = useRef(null),
    textClipboard = useRef(""),
    brush = useRef(null),
    notesInput = useRef(null);
  const [materials, setMaterials] = useState([]),
    [givenTitle, setGivenTitle] = useState("");
  const selection = useRef(null),
    jobs = useRef(new Map()),
    pageAbort = useRef(new Map()),
    activeAgents = useRef(new Map()),
    undo = useRef([]),
    redo = useRef([]),
    storageVersion = useRef(0);
  const project = db.projects.find((p) => p.id === db.active),
    page = project?.pages.find((p) => p.id === current) || project?.pages[0];
  const menuPage =
    slideMenu && project?.pages.find((p) => p.id === slideMenu.sid);
  function commit(fn, history = false) {
    const old = store.current,
      next = structuredClone(old);
    fn(next);
    if (history) {
      undo.current.push({ from: next, to: old });
      if (undo.current.length > 40) undo.current.shift();
      redo.current = [];
    }
    store.current = next;
    setDB(next);
    const revision = ++storageVersion.current;
    setSaved("保存中");
    saveChain = saveChain
      .catch(() => {})
      .then(async () => {
        if (revision !== storageVersion.current) return;
        if (host) {
          let snapshot = store.current;
          const write = async () =>
            host.storage.set({
              key: storageKey,
              value: await pack(host, snapshot),
              ...(etag ? { if_match: etag } : {}),
            });
          try {
            const reply = await write();
            etag = reply.etag;
          } catch (error) {
            if (!/412|precondition_failed/.test(error.message)) throw error;
            const remote = await host.storage.get({ key: storageKey }),
              latest = (await unpack(host, remote.value)) || initial();
            const signature = (p) => JSON.stringify(p);
            const projectsById = (db) =>
              new Map(db.projects.map((p) => [p.id, p]));
            const base = projectsById(confirmed),
              local = projectsById(snapshot),
              other = projectsById(latest);
            const changed = [
              ...new Set([...base.keys(), ...local.keys()]),
            ].filter(
              (id) => signature(base.get(id)) !== signature(local.get(id)),
            );
            if (
              changed.some(
                (id) => signature(base.get(id)) !== signature(other.get(id)),
              )
            )
              throw Error(
                "另一窗口已保存同一项目。本窗口草稿仍可编辑和导出。请在另一个窗口核对后再继续。",
              );
            const localBeforeMerge = snapshot;
            const changedIds = new Set(changed);
            snapshot = {
              ...snapshot,
              personalTemplates: [
                ...new Map(
                  [
                    ...(latest.personalTemplates || []),
                    ...(snapshot.personalTemplates || []),
                  ].map((t) => [t.id, t]),
                ).values(),
              ],
              projects: [
                ...snapshot.projects.filter((p) => changedIds.has(p.id)),
                ...latest.projects.filter((p) => !changedIds.has(p.id)),
              ],
            };
            etag = remote.etag;
            const reply = await write();
            etag = reply.etag;
            const rebased = restoreDelta(
              snapshot,
              localBeforeMerge,
              store.current,
            );
            store.current = rebased;
            setDB(rebased);
          }
          confirmed = snapshot;
        } else localStorage.setItem(storageKey, JSON.stringify(next));
        if (revision === storageVersion.current) setSaved("已保存");
      })
      .catch((e) => {
        setSaved("保存失败");
        msg(e.message);
      });
  }
  function change(fn, h = true, pid = store.current.active) {
    commit((d) => {
      const p = d.projects.find((x) => x.id === pid);
      if (p) {
        fn(p);
        p.updated = new Date().toISOString();
      }
    }, h);
  }
  function pg(pid, sid) {
    return store.current.projects
      .find((p) => p.id === pid)
      ?.pages.find((s) => s.id === sid);
  }
  function edit(sid, patch, h = true, pid = store.current.active) {
    change(
      (p) => {
        const s = p.pages.find((x) => x.id === sid);
        if (s) Object.assign(s, patch);
      },
      h,
      pid,
    );
  }
  function nav(p) {
    commit((d) => {
      d.active = p.id;
    });
    select(p.pages[0]?.id);
    propose(null);
    mark([]);
    undo.current = [];
    redo.current = [];
    show("editor");
  }
  useEffect(() => {
    (async () => {
      try {
        let restored;
        if (window.parent !== window) {
          const { AnnaAppRuntime } =
            await import("/static/anna-apps/_sdk/latest/index.js");
          if (!host) {
            host = await AnnaAppRuntime.connect();
            host.on("theme.changed", (payload) => {
              if (payload?.theme === "light" || payload?.theme === "dark")
                setChromeTheme(payload.theme);
            });
          }
          ({ restored, etag } = await readWorkspace(host, storageKey));
          persistence = "Anna 工作台";
        } else {
          restored = JSON.parse(localStorage.getItem(storageKey) || "null");
          persistence = "本机预览";
        }
        if (restored?.projects) {
          confirmed = structuredClone(restored);
          for (const p of restored.projects)
            for (const s of p.pages)
              if (["生成中", "排队"].includes(s.state)) s.state = "已中断";
          store.current = restored;
          setDB(restored);
        }
        setLoaded(true);
        const incoming = (payload) => {
          const value = payload?.prompt || payload?.text || payload?.brief;
          if (typeof value !== "string" || !value.trim()) return;
          setBrief(value);
          setExtra(payload.requirements || "");
          setTheme(themes[payload.theme] ? payload.theme : "auto");
          setCount(payload.count ? String(payload.count) : "");
          setDraft(null);
          show("create");
        };
        if (host) {
          incoming(host.entryPayload);
          host.on("entry_payload", incoming);
        }
      } catch (e) {
        msg("载入工作区失败：" + e.message);
        persistence = "载入失败";
      }
    })();
  }, [loadAttempt]);
  function run(fn) {
    return async (...args) => {
      try {
        msg("");
        await fn(...args);
      } catch (e) {
        msg(e.message || String(e));
      }
    };
  }
  function openNew() {
    setBrief("");
    setCount("");
    setTheme("auto");
    setDraft(null);
    setExtra("");
    setMaterials([]);
    setGivenTitle("");
    setAttachments([]);
    setRatio("16:9");
    show("create");
  }
  const selectedTemplate = (db.personalTemplates || []).find(
    (t) => "personal:" + t.id === theme,
  );
  const references = () =>
    attachments
      .map(({ name, text }) => ({ name, text }))
      .map((a) => ({
        ...a,
        text: a.text.slice(
          0,
          Math.floor(32000 / Math.max(1, attachments.length)),
        ),
      }));
  async function attach(files) {
    if (!files.length) return;
    setReading(true);
    const loaded = [],
      failed = [];
    try {
      for (const file of files.slice(0, 8)) {
        try {
          loaded.push(await readAttachment(file, host));
        } catch (error) {
          failed.push(file.name + "：" + error.message);
        }
      }
      setAttachments((current) => [...current, ...loaded].slice(0, 8));
      if (failed.length) msg(failed.join("；"));
    } finally {
      setReading(false);
    }
  }
  async function uploadTemplate(file) {
    setReading(true);
    try {
      const draft = await inspectPowerPoint(file, { onlyCover: true, host });
      const { sample, ...design } = draft.design;
      const template = {
        ...design,
        id: id(),
        sample: { title: sample.title, body: sample.body.slice(0, 180) },
      };
      commit((db) => {
        db.personalTemplates = [template, ...(db.personalTemplates || [])];
      });
      setTheme("personal:" + template.id);
      msg("已加入个人模板。生成时复用封面的可识别样式与装饰。");
    } finally {
      setReading(false);
    }
  }
  function openEditor(p) {
    commit((d) => {
      d.projects.unshift(p);
      d.active = p.id;
    });
    select(p.pages[0].id);
    mark([]);
    propose(null);
    undo.current = [];
    redo.current = [];
    show("editor");
  }
  async function importDeck(file) {
    setReading(true);
    try {
      const data = await inspectPowerPoint(file, { images: true, host });
      const { sample, ...design } = data.design;
      const size = data.size;
      openEditor({
        id: id(),
        title: data.name,
        theme: "custom",
        design,
        visualVersion: 2,
        ratio,
        importedSize: size,
        updated: new Date().toISOString(),
        pages: data.pages,
        brief: "",
        deleted: false,
      });
      msg(
        "已导入 " +
          data.pages.length +
          " 页，已保留可识别元素的原始位置和大小。请检查复杂母版、图表和动画。" +
          (data.originalCount > 30 ? "已取前 30 页。" : ""),
      );
    } finally {
      setReading(false);
    }
  }
  function manual() {
    const title = givenTitle.trim() || "未命名演示";
    const page = blank("新页面");
    page.layout = "封面";
    openEditor({
      id: id(),
      title,
      theme: selectedTemplate ? "custom" : theme === "auto" ? "paper" : theme,
      design: selectedTemplate,
      visualVersion: 2,
      ratio,
      updated: new Date().toISOString(),
      pages: [page],
      brief,
      deleted: false,
    });
  }
  async function plan() {
    if (!brief.trim() && !attachments.length)
      throw Error("请输入主题、说明或上传一份资料。");
    if (count && (!Number.isInteger(+count) || +count < 1 || +count > 30))
      throw Error("页数范围为 1 至 30。");
    const agent = mode === agentMode ? createDeckAgent(host) : null;
    setBusy(true);
    try {
      const plan = await outline(
        host,
        {
          source: brief.trim() || "请根据上传资料制作演示文稿。",
          references: references(),
          personalTemplate: selectedTemplate,
          ratio,
          count: count ? +count : null,
          theme,
          requirements: extra,
          images: materials.map(({ n, caption }) => ({ page: n, caption })),
          defaultPages: "无明确要求时取 4–6 页",
        },
        { agent },
      );
      const prepared = { ...plan, generationMode: mode };
      if (review) setDraft(prepared);
      else await start(prepared, agent);
    } finally {
      setBusy(false);
      await agent?.close();
    }
  }
  async function start(plan, existingAgent = null) {
    const p = {
      id: id(),
      title: givenTitle.trim() || plan.title,
      theme: plan.theme,
      design: plan.design,
      generationMode: plan.generationMode || directMode,
      visualVersion: 2,
      ratio,
      references: references(),
      brief,
      requirements: extra,
      updated: new Date().toISOString(),
      pages: plan.pages.map((item) => ({
        ...blank(item.title),
        layout: item.layout,
        visual: item.visual || "text",
        job: item.job,
        state: "排队",
      })),
      deleted: false,
    };
    for (const m of materials) {
      const s = p.pages[m.n - 1];
      if (!s) throw Error("图片指定的页码超出大纲。");
      s.image = m.data;
      s.imageRatio = m.ratio;
      s.caption = m.caption;
    }
    checkpoint(p, "已确认大纲");
    commit((d) => {
      d.projects.unshift(p);
      d.active = p.id;
    });
    select(p.pages[0].id);
    mark([]);
    propose(null);
    undo.current = [];
    redo.current = [];
    show("editor");
    setDraft(null);
    setBusy(false);
    const agent =
      existingAgent ||
      (p.generationMode === agentMode ? createDeckAgent(host) : null);
    if (agent) activeAgents.current.set(p.id, agent);
    try {
      for (const s of p.pages)
        if (pg(p.id, s.id)?.state === "排队") await fill(p.id, s.id);
    } finally {
      activeAgents.current.delete(p.id);
      if (!existingAgent) await agent?.close();
    }
  }
  async function fill(pid, sid) {
    const p = store.current.projects.find((x) => x.id === pid),
      s = pg(pid, sid);
    if (!s || s.locked) return;
    const started = Date.now(),
      token = id();
    const controller = new AbortController();
    pageAbort.current.get(sid)?.abort();
    pageAbort.current.set(sid, controller);
    jobs.current.set(sid, token);
    edit(sid, { state: "生成中" }, false, pid);
    const engine = s.generationMode || p.generationMode || directMode;
    const shared = engine === agentMode ? activeAgents.current.get(pid) : null;
    let agent = shared;
    let transport = engine;
    try {
      if (!agent && engine === agentMode) agent = createDeckAgent(host);
      const iconOptions = await shortlistMasterIcons(
        [p.brief, s.source, s.title, s.job, p.requirements]
          .filter(Boolean)
          .join(" "),
      ).catch(() => []);
      const { icons, ...generated } = await generatePage(
        host,
        {
          source: s.source || p.brief,
          references: p.references,
          ratio: p.ratio,
          requirements: p.requirements,
          availableIcons: iconOptions.map(({ id, name }) => ({ id, name })),
          outline: p.pages.map((x) => x.title),
          current: {
            title: s.title,
            layout: s.layout,
            visual: s.visual,
            job: s.job,
            imageDescription: s.caption,
          },
          theme: (({
            name,
            direction,
            style,
            accent,
            preferredVisual,
            masterLayout,
          }) => ({
            name,
            direction,
            style,
            accent,
            preferredVisual,
            masterLayout,
          }))(resolveTheme(p)),
        },
        {
          agent,
          signal: controller.signal,
          onTransport: (value) => {
            transport = value;
          },
        },
      );
      const included = [...new Set(icons)].flatMap((key) =>
        iconOptions.filter((entry) => entry.id === key),
      );
      const illustrations = await Promise.all(
        included.map(async (entry, index) => ({
          ...createSlideObject("asset"),
          ...(await masterImageOptions(entry, p)),
          x: 86 - index * 8,
          y: 84,
          w: 5,
          h: (5 * slideSize(p)[0]) / slideSize(p)[1],
        })),
      );
      if (jobs.current.get(sid) === token && pg(pid, sid)?.state === "生成中")
        edit(
          sid,
          {
            ...generated,
            ...(illustrations.length
              ? { objects: [...(s.objects || []), ...illustrations] }
              : {}),
            state: "就绪",
          },
          false,
          pid,
        );
    } catch (e) {
      if (jobs.current.get(sid) === token)
        edit(sid, { state: "失败", error: e.message }, false, pid);
    } finally {
      if (jobs.current.get(sid) === token) jobs.current.delete(sid);
      if (pageAbort.current.get(sid) === controller)
        pageAbort.current.delete(sid);
      if (!shared) await agent?.close();
      change(
        (p) => {
          p.tasks = [
            taskRecord("生成页面", started, pg(pid, sid)?.state || "移除", {
              pageId: sid,
              engine: transport,
              model: transport === agentMode ? agent?.model() : undefined,
            }),
            ...(p.tasks || []),
          ].slice(0, 100);
        },
        false,
        pid,
      );
    }
  }
  function stop(s) {
    jobs.current.delete(s.id);
    pageAbort.current.get(s.id)?.abort();
    edit(s.id, { state: "已取消" }, false);
  }
  function timeTravel(from, to) {
    const op = from.current.pop();
    if (op) {
      to.current.push({ from: op.to, to: op.from });
      commit((d) => Object.assign(d, restoreDelta(d, op.from, op.to)));
    }
  }
  useEffect(() => {
    if (!slideMenu) return;
    const outside = (e) => {
      if (!e.target.closest?.(".slide-context")) setSlideMenu(null);
    };
    const key = (e) => {
      if (e.key === "Escape") setSlideMenu(null);
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", key);
    };
  }, [slideMenu]);
  function move(sid, delta) {
    change((p) => {
      const i = p.pages.findIndex((x) => x.id === sid),
        j = i + delta;
      if (i >= 0 && j >= 0 && j < p.pages.length && i !== j) {
        const [slide] = p.pages.splice(i, 1);
        p.pages.splice(j, 0, slide);
      }
    });
  }
  function activatePage(sid) {
    if (sid !== page?.id) {
      setRegion(null);
      setSelecting(false);
      setDrawing(null);
      dragStart.current = null;
      clearCanvasSelection();
      pendingImagePaste.current = null;
      setCanvasMenu(null);
    }
    select(sid);
    selection.current = null;
  }
  function copyPage(sourceId = page?.id) {
    const source = project.pages.find(
      (p) => p.id === (typeof sourceId === "string" ? sourceId : page?.id),
    );
    if (!source) return;
    const s = {
      ...structuredClone(source),
      id: id(),
      state: "就绪",
      error: undefined,
    };
    change((p) =>
      p.pages.splice(p.pages.findIndex((x) => x.id === source.id) + 1, 0, s),
    );
    activatePage(s.id);
  }
  function newPage(afterId = null) {
    const s = blank();
    change((p) => {
      const at = p.pages.findIndex((x) => x.id === afterId);
      p.pages.splice(at < 0 ? p.pages.length : at + 1, 0, s);
    });
    activatePage(s.id);
  }
  function deletePage(sid) {
    const index = project.pages.findIndex((p) => p.id === sid);
    if (index < 0) return;
    jobs.current.delete(sid);
    pageAbort.current.get(sid)?.abort();
    change((p) => {
      p.pages = p.pages.filter((s) => s.id !== sid);
    });
    mark(marked.filter((id) => id !== sid));
    if (page?.id === sid)
      activatePage(
        project.pages[index + 1]?.id || project.pages[index - 1]?.id || "",
      );
  }
  function openSlideMenu(sid, event) {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const x =
      event.type === "contextmenu" && event.clientX ? event.clientX : rect.left;
    const y =
      event.type === "contextmenu" && event.clientY
        ? event.clientY
        : rect.bottom + 3;
    setSlideMenu({
      sid,
      x: Math.max(4, Math.min(window.innerWidth - 187, x)),
      y: Math.max(4, Math.min(window.innerHeight - 202, y)),
    });
  }
  function targetItems() {
    if (!page) return [];
    if (scope === "region") {
      if (
        !region ||
        region.pageId !== page.id ||
        region.source !== JSON.stringify(page)
      )
        throw Error("幻灯片已变化，请重新框选并截图。");
      return region.targets.flatMap((target) => {
        const container = patchContainer(page, target);
        const full = container?.[target.key];
        return typeof full === "string" && !container.locked
          ? [
              {
                ...target,
                sid: page.id,
                a: 0,
                b: full.length,
                full,
                text: full,
              },
            ]
          : [];
      });
    }
    const pages =
      scope === "all"
        ? project.pages
        : scope === "marked" || (scope === "notes" && marked.length)
          ? project.pages.filter((s) => marked.includes(s.id))
          : [page];
    const items = [];
    if (scope === "objects") {
      for (const o of page.objects || [])
        if (
          objects.includes(o.id) &&
          !o.locked &&
          !page.locked &&
          o.type === "text"
        )
          items.push({
            sid: page.id,
            oid: o.id,
            key: "text",
            a: 0,
            b: o.text.length,
            full: o.text,
            text: o.text,
          });
      return items;
    }
    for (const s of pages.filter((s) => s.state === "就绪" && !s.locked)) {
      if (scope === "cards") {
        for (const [itemIndex, card] of (s.items || []).entries()) {
          for (const key of ["label", "detail"]) {
            const full = card[key];
            items.push({
              sid: s.id,
              itemIndex,
              key,
              a: 0,
              b: full.length,
              full,
              text: full,
            });
          }
        }
        continue;
      }
      const keys =
        scope === "text" || scope === "field"
          ? [field]
          : scope === "notes"
            ? ["notes"]
            : ["title", "body"];
      for (const key of keys) {
        const full = s[key];
        let a = 0,
          b = full.length;
        if (scope === "notes" && marked.length && !marked.includes(s.id))
          continue;
        if (scope === "text") {
          const sel = selection.current;
          if (
            !sel ||
            sel.sid !== s.id ||
            sel.key !== key ||
            sel.source !== full ||
            sel.a === sel.b
          )
            throw Error("请先在画布或备注里选中要改的文字。");
          a = sel.a;
          b = sel.b;
        }
        items.push({ sid: s.id, key, a, b, full, text: full.slice(a, b) });
      }
    }
    return items;
  }
  async function suggest() {
    if (!instruction.trim()) throw Error("请输入修改要求。");
    if (scope === "slideDesign" || scope === "regionDesign") {
      if (disabled) throw Error("请选择未锁定的就绪页面。");
      const selectedRegion = scope === "regionDesign" ? region : null;
      const original = structuredClone(page);
      if (
        scope === "regionDesign" &&
        (!selectedRegion ||
          selectedRegion.pageId !== page.id ||
          selectedRegion.source !== JSON.stringify(page))
      )
        throw Error("幻灯片已变化，请重新框选。");
      const otherSlide = [...instruction.matchAll(/第\s*(\d+)\s*页/g)].some(
        (match) => project.pages[Number(match[1]) - 1]?.id !== page.id,
      );
      if (otherSlide) throw Error("请先打开指令中指定的幻灯片。");
      const pid = project.id;
      const designer = createDeckAgent(host);
      setBusy(true);
      propose(null);
      try {
        const view =
          selectedRegion?.image ||
          (await captureRegion(canvasRef.current, { x: 0, y: 0, w: 1, h: 1 }))
            .image;
        const revised = await slideDesign(
          host,
          designer,
          project,
          original,
          instruction,
          view,
          selectedRegion,
        );
        if (
          store.current.active === pid &&
          canvasRef.current?.dataset.slideId === original.id
        )
          propose({
            pid,
            slidePatch: { original, ...revised, regional: !!selectedRegion },
          });
      } finally {
        await designer.close();
        setBusy(false);
      }
      return;
    }
    if (["split", "merge", "table"].includes(scope)) {
      const targets =
        scope === "merge"
          ? project.pages.filter((s) => marked.includes(s.id))
          : [page];
      if (scope === "merge" && targets.length < 2)
        throw Error("请勾选至少两页用于合并。");
      if (targets.some((s) => s.locked || s.state !== "就绪"))
        throw Error("目标必须是未锁定的就绪页面。");
      if (
        targets.slice(1).some((s) => s.image) ||
        targets.some((s) => s.objects?.length)
      )
        throw Error("请先移动附加对象，避免重组时丢失。");
      const originals = structuredClone(targets),
        pid = project.id;
      setBusy(true);
      try {
        const replacements = await transform(host, targets, scope, instruction);
        if (store.current.active === pid)
          propose({ pid, originals, replacements });
      } finally {
        setBusy(false);
      }
      return;
    }
    const items = targetItems();
    if (!items.length) throw Error("请选择至少一个可编辑、未锁定的目标。");
    const references = [...instruction.matchAll(/第\s*(\d+)\s*页/g)].map(
      (m) => project.pages[Number(m[1]) - 1]?.id,
    );
    if (references.some((sid) => !items.some((x) => x.sid === sid)))
      throw Error("指令中的页码与选区不一致，请调整范围或修改指令。");
    const pid = project.id;
    setBusy(true);
    propose(null);
    try {
      const visualReview = scope === "region" ? createDeckAgent(host) : null;
      let answer;
      try {
        answer = await rewrite(
          host,
          {
            instruction,
            items: items.map((x) => ({ field: x.key, text: x.text })),
            context: project.title,
            region:
              scope === "region"
                ? "附图仅显示框选区域。结合图像理解排列与语境，仅建议改写下面提供的可编辑字段。按原序返回。"
                : undefined,
          },
          {
            agent: visualReview,
            attachments: visualReview
              ? [
                  {
                    type: "image/png",
                    data: region.image,
                    filename: "slide-selection.png",
                  },
                ]
              : undefined,
          },
        );
      } finally {
        await visualReview?.close();
      }
      if (store.current.active === pid)
        propose({ pid, items, texts: answer.texts });
    } finally {
      setBusy(false);
    }
  }
  async function suggestPicture() {
    if (!instruction.trim()) throw Error("请输入要怎样修改图片。");
    if (
      !region?.pictureSelected ||
      region.pageId !== page.id ||
      region.source !== JSON.stringify(page) ||
      !page.image
    )
      throw Error("请重新框选整张图片。");
    const pid = project.id,
      sid = page.id,
      sourceImage = page.image;
    setBusy(true);
    propose(null);
    try {
      const next = await createPictureProposal(host, sourceImage, instruction);
      if (store.current.active === pid)
        propose({ pid, imagePatch: { sid, sourceImage, ...next } });
    } finally {
      setBusy(false);
    }
  }
  function apply(only = null) {
    const { pid, originals, replacements, imagePatch, slidePatch } = proposal;
    if (slidePatch) {
      const { original, next, regional } = slidePatch;
      if (JSON.stringify(pg(pid, original.id)) !== JSON.stringify(original))
        throw Error("原页已变更，请重新生成修改建议。");
      change(
        (p) => {
          checkpoint(p, regional ? "AI 选区修改前" : "AI 整页修改前");
          p.pages = p.pages.map((item) =>
            item.id === original.id ? next : item,
          );
        },
        true,
        pid,
      );
      propose(null);
      setRegion(null);
      msg("修改已应用，可撤销。");
      return;
    }
    if (imagePatch) {
      const s = pg(pid, imagePatch.sid);
      if (!s || s.locked || s.image !== imagePatch.sourceImage)
        throw Error("原图片已发生修改，请重新框选。");
      change(
        (p) => {
          checkpoint(p, "图片修改前");
          Object.assign(
            p.pages.find((s) => s.id === imagePatch.sid),
            { image: imagePatch.image, imageRatio: imagePatch.imageRatio },
          );
        },
        true,
        pid,
      );
      propose(null);
      setRegion(null);
      return;
    }
    const indices =
        proposal.items
          ?.map((_, i) => i)
          .filter((i) => !only || proposal.items[i].sid === only) || [],
      items = indices.map((i) => proposal.items[i]),
      texts = indices.map((i) => proposal.texts[i]);
    if (originals) {
      if (
        originals.some(
          (s) => JSON.stringify(pg(pid, s.id)) !== JSON.stringify(s),
        )
      )
        throw Error("原页已发生修改，请重新生成建议。");
      const ids = new Set(originals.map((s) => s.id));
      change(
        (p) => {
          checkpoint(p, "页面重组前");
          const pos = p.pages.findIndex((s) => ids.has(s.id));
          p.pages = p.pages.filter((s) => !ids.has(s.id));
          p.pages.splice(pos, 0, ...replacements);
        },
        true,
        pid,
      );
      select(replacements[0].id);
      mark([]);
      propose(null);
      return;
    }
    if (
      items.some((x) => {
        const s = pg(pid, x.sid);
        const target = patchContainer(s, x);
        return (
          !s ||
          s.locked ||
          s.state !== "就绪" ||
          !target ||
          target.locked ||
          target[x.key] !== x.full
        );
      })
    )
      throw Error("选区内容已变更。请保留手工稿，重新生成建议。");
    change(
      (p) => {
        checkpoint(p, "AI 修改前");
        items.forEach((x, i) => {
          const s = p.pages.find((s) => s.id === x.sid),
            target = patchContainer(s, x);
          target[x.key] = x.full.slice(0, x.a) + texts[i] + x.full.slice(x.b);
        });
      },
      true,
      pid,
    );
    if (only && items.length < proposal.items.length) {
      const rest = proposal.items
        .map((_, i) => i)
        .filter((i) => !indices.includes(i));
      propose({
        ...proposal,
        items: rest.map((i) => proposal.items[i]),
        texts: rest.map((i) => proposal.texts[i]),
      });
    } else propose(null);
    if (scope === "region") setRegion(null);
    msg("修改已应用，可撤销。");
  }
  function askEditor(options) {
    return new Promise((resolve) => {
      dialogAnswer.current?.(null);
      dialogAnswer.current = resolve;
      setEditorDialog({ ...options, id: id() });
    });
  }
  function answerEditor(value) {
    dialogAnswer.current?.(value);
    dialogAnswer.current = null;
    setEditorDialog(null);
  }
  const askText = (title, initial = "") => askEditor({ title, initial });
  const confirmEditor = (
    title,
    message = "",
    acceptLabel = "确定",
    cancelLabel = "取消",
  ) => askEditor({ title, message, confirm: true, acceptLabel, cancelLabel });
  function textRange() {
    const key = field === "title" ? "title" : "body",
      text = page[key],
      s = selection.current;
    return {
      key,
      text,
      a: s?.sid === page.id && s.key === key && s.source === text ? s.a : 0,
      b:
        s?.sid === page.id && s.key === key && s.source === text
          ? s.b
          : text.length,
    };
  }
  function replaceText(range, value) {
    const { key, text, a, b } = range,
      shift = value.length - (b - a);
    const marks = (page.marks?.[key] || []).flatMap((m) => {
      if (m.b <= a) return [m];
      if (m.a >= b) return [{ ...m, a: m.a + shift, b: m.b + shift }];
      return [
        ...(m.a < a ? [{ ...m, b: a }] : []),
        ...(m.b > b ? [{ ...m, a: a + value.length, b: m.b + shift }] : []),
      ];
    });
    edit(page.id, {
      [key]: text.slice(0, a) + value + text.slice(b),
      marks: { ...page.marks, [key]: marks },
    });
  }
  async function useClipboard(action) {
    const range = textRange(),
      { key, a, b, text } = range;
    if (action === "paint") {
      if (brush.current) {
        format(brush.current);
        brush.current = null;
        msg("已应用格式。");
      } else {
        brush.current = Object.assign(
          {},
          ...(page.marks?.[key] || [])
            .filter((m) => m.a <= a && m.b > a)
            .map((m) => m.style),
        );
        msg("已复制格式。点击目标文字，再点一次格式刷。");
      }
      return;
    }
    if (action === "paste") {
      const value =
        (await navigator.clipboard?.readText().catch(() => null)) ??
        textClipboard.current;
      if (!value) {
        msg("剪贴板中没有可粘贴的文字。");
        return;
      }
      // No selection means append, protecting the whole box from accidental replacement.
      const hasSelection =
        selection.current?.sid === page.id &&
        selection.current?.key === key &&
        selection.current?.source === text;
      replaceText(
        hasSelection ? range : { ...range, a: text.length, b: text.length },
        value,
      );
    } else {
      textClipboard.current = text.slice(a, b);
      await navigator.clipboard
        ?.writeText(textClipboard.current)
        .catch(() => {});
      if (action === "cut" && textClipboard.current) replaceText(range, "");
    }
  }
  function resizeFont(delta) {
    if (activeObject?.type === "text") {
      formatObject({
        size: Math.max(8, Math.min(100, activeObject.size + delta)),
      });
      return;
    }
    const { key, a } = textRange(),
      current =
        (page.marks?.[key] || [])
          .filter((m) => m.a <= a && m.b > a && m.style.fontSize)
          .at(-1)?.style.fontSize || (key === "title" ? 33 : 21);
    format({ fontSize: Math.max(8, Math.min(80, current + delta)) });
  }
  function editParagraph(type, value) {
    if (type === "line" || type === "indent") {
      edit(page.id, { paragraph: { ...page.paragraph, [type]: value } });
      return;
    }
    const lines = page.body
      .split("\n")
      .map((line) => line.replace(/^(?:•\s*|\d+[.)、]\s*)/, ""));
    let n = 0;
    edit(page.id, {
      body: lines
        .map((line) =>
          line.trim() ? (type === "number" ? ++n + ". " : "• ") + line : line,
        )
        .join("\n"),
      marks: { ...page.marks, body: [] },
    });
  }
  async function findText(replace = false) {
    const needle = (
      await askText(replace ? "输入要替换的文字" : "输入要查找的文字")
    )?.trim();
    if (!needle) return;
    const candidates = project.pages.flatMap((s) =>
      ["title", "body"]
        .filter((k) => s[k]?.includes(needle))
        .map((key) => ({ page: s, key })),
    );
    if (!candidates.length) {
      msg("没有找到匹配项。");
      return;
    }
    if (replace) {
      const value = await askText("将匹配的文字替换为");
      if (value === null) return;
      const available = candidates.filter(
        (x) => !x.page.locked && x.page.state === "就绪",
      );
      if (!available.length) {
        msg("匹配页均不可编辑。");
        return;
      }
      if (
        !(await confirmEditor(
          "确认替换",
          "替换 " + available.length + " 个标题或正文框中的匹配项？",
          "替换",
        ))
      )
        return;
      change((p) => {
        for (const f of available) {
          const s = p.pages.find((s) => s.id === f.page.id);
          s[f.key] = s[f.key].split(needle).join(value);
          s.marks = { ...s.marks, [f.key]: [] };
        }
      });
    } else {
      const first =
        candidates.find((x) => x.page.id === page.id) || candidates[0];
      activatePage(first.page.id);
      setTimeout(() => {
        const input = canvasRef.current?.querySelector("textarea." + first.key);
        if (input) {
          const a = input.value.indexOf(needle);
          input.focus();
          input.setSelectionRange(a, a + needle.length);
        }
      }, 70);
      msg("找到 " + candidates.length + " 个匹配的标题或正文框。");
    }
  }
  async function translatePage() {
    const language = (await askText("翻译成哪种语言？", "English"))?.trim();
    if (!language) return;
    const pid = project.id,
      items = ["title", "body"]
        .filter((key) => page[key].trim())
        .map((key) => ({
          sid: page.id,
          key,
          a: 0,
          b: page[key].length,
          full: page[key],
          text: page[key],
        }));
    if (!items.length) throw Error("此页没有可翻译文字。");
    setBusy(true);
    propose(null);
    setScope("page");
    try {
      const result = await rewrite(host, {
        instruction:
          "把各项精确翻译成 " + language + "，保留数字、单位与事实。",
        items: items.map((x) => ({ field: x.key, text: x.text })),
        context: project.title,
      });
      if (store.current.active === pid)
        propose({ pid, items, texts: result.texts });
    } finally {
      setBusy(false);
    }
  }
  function format(style) {
    if (activeObject?.type === "text") {
      if (!style) {
        formatObject({
          bold: false,
          italic: false,
          underline: false,
          strike: false,
          font: "Microsoft YaHei",
          size: 20,
          ink: "#201b54",
        });
        return;
      }
      const styles = {
        fontFace: "font",
        fontSize: "size",
        color: "ink",
        highlight: "highlight",
      };
      formatObject(
        Object.fromEntries(
          Object.entries(style).map(([key, value]) => [
            styles[key] || key,
            key === "color" || key === "highlight" ? "#" + value : value,
          ]),
        ),
      );
      return;
    }
    const key = field === "title" ? "title" : "body",
      s = selection.current;
    const span =
      scope === "text" &&
      s?.sid === page.id &&
      s?.key === key &&
      s.source === page[key]
        ? { a: s.a, b: s.b }
        : { a: 0, b: page[key].length };
    edit(page.id, {
      marks: {
        ...page.marks,
        [key]: style
          ? [...(page.marks?.[key] || []), { ...span, style }]
          : (page.marks?.[key] || []).flatMap((m) => [
              ...(m.a < span.a ? [{ ...m, b: Math.min(m.b, span.a) }] : []),
              ...(m.b > span.b ? [{ ...m, a: Math.max(m.a, span.b) }] : []),
            ]),
      },
    });
  }
  function range(e, key) {
    const el = e.currentTarget;
    setField(key);
    if (el.selectionEnd > el.selectionStart) {
      selection.current = {
        sid: page.id,
        key,
        a: el.selectionStart,
        b: el.selectionEnd,
        source: el.value,
      };
      setScope("text");
    } else if (document.activeElement === el) selection.current = null;
  }
  async function exportFile(type, previous = null) {
    if (previous) {
      const ver = project.versions?.find((v) => v.key === previous.version);
      if (!ver) throw Error("对应历史版本已过期。");
      const source = ver.content,
        slides = source.pages.filter((s) => previous.pageIds.includes(s.id));
      if (type === "md")
        download(
          new Blob(
            [
              slides
                .map(
                  (s, i) => "## " + (i + 1) + ". " + s.title + "\n\n" + s.notes,
                )
                .join("\n\n"),
            ],
            { type: "text/markdown" },
          ),
          previous.filename,
        );
      else download(await writePptx(source, slides), previous.filename);
      return;
    }
    const pages = marked.length
      ? project.pages.filter((s) => marked.includes(s.id))
      : project.pages;
    if (!pages.length || pages.some((s) => s.state !== "就绪"))
      throw Error("请先完成页面，或勾选要导出的就绪页。");
    const warnings = preflight(pages, project);
    if (
      warnings.length &&
      !(await confirmEditor("导出检查", warnings.join("\n"), "继续导出"))
    )
      return;
    const started = Date.now();
    const filename = project.title.replace(/[\\/:*?"<>|]/g, "_");
    if (type === "md")
      download(
        new Blob(
          [
            pages
              .map(
                (s, i) => "## " + (i + 1) + ". " + s.title + "\n\n" + s.notes,
              )
              .join("\n\n"),
          ],
          { type: "text/markdown;charset=utf-8" },
        ),
        filename + ".md",
      );
    else {
      download(await writePptx(project, pages), filename + ".pptx");
    }
    change(
      (p) => {
        checkpoint(p, "导出版本");
        p.exports = [
          {
            version: p.versions[0].key,
            filename: filename + "." + (type === "md" ? "md" : "pptx"),
            pageIds: pages.map((s) => s.id),
            type,
          },
          ...(p.exports || []),
        ].slice(0, 10);
        p.tasks = [
          taskRecord("导出", started, "完成"),
          ...(p.tasks || []),
        ].slice(0, 100);
      },
      false,
      project.id,
    );
    msg("已生成下载文件。");
  }
  function openPreview() {
    setShowPageIndex(
      Math.max(
        0,
        project.pages.findIndex((item) => item.id === page.id),
      ),
    );
    setShowStep(0);
    setPreview(true);
  }
  const shownPage = project?.pages[showPageIndex];
  const hasMoreAnimation =
    preview && !!shownPage && showStep < pageEntrances(shownPage).length;
  const finalSlide = showPageIndex >= (project?.pages.length || 1) - 1;
  function changeShownPage(index) {
    if (index === showPageIndex || index < 0 || index >= project.pages.length)
      return;
    setShowPageIndex(index);
    setShowStep(0);
  }
  function nextAnimation() {
    if (hasMoreAnimation) setShowStep((step) => step + 1);
    else if (finalSlide) setPreview(false);
    else changeShownPage(showPageIndex + 1);
  }
  useEffect(() => {
    const dialog = playDialog.current;
    if (!preview || !dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    return () => {
      dialog.close();
      previousFocus?.focus({ preventScroll: true });
    };
  }, [preview]);
  function card(p) {
    const firstSlide = p.pages[0];
    const coverTheme = firstSlide ? pageTheme(p, firstSlide) : resolveTheme(p);
    const updated = new Date(p.updated);
    const cover = (
      <div
        className="project-cover"
        style={cssTheme(coverTheme)}
        aria-hidden="true"
      >
        <span>{firstSlide?.title?.trim() || p.title}</span>
      </div>
    );
    return (
      <article className="project-card" key={p.id}>
        <h3 className="project-card-title" title={p.title}>
          {p.title}
        </h3>
        {p.deleted ? (
          cover
        ) : (
          <button
            className="project-open"
            type="button"
            aria-label={"打开 " + p.title}
            title="打开演示文稿"
            onClick={() => nav(p)}
          >
            {cover}
            <span className="project-open-icon">
              <ArrowUpRight size={15} aria-hidden="true" />
            </span>
          </button>
        )}
        <div className="project-card-footer">
          <div className="project-meta">
            <span>{p.pages.length} 页</span>
            <time dateTime={p.updated} title={updated.toLocaleString()}>
              {updated.toLocaleDateString("zh-CN")}
            </time>
          </div>
          <div className="project-card-actions">
            {p.deleted ? (
              <button
                type="button"
                className="project-icon"
                title="恢复"
                aria-label={"恢复 " + p.title}
                onClick={() => change((x) => (x.deleted = false), true, p.id)}
              >
                <RotateCcw size={16} aria-hidden="true" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="project-icon"
                  title="复制"
                  aria-label={"复制 " + p.title}
                  onClick={() => {
                    const copy = structuredClone(p);
                    copy.id = id();
                    copy.title += " 副本";
                    copy.updated = new Date().toISOString();
                    commit((d) => d.projects.unshift(copy));
                  }}
                >
                  <Copy size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="project-icon project-recycle"
                  title="移入回收站"
                  aria-label={"回收 " + p.title}
                  onClick={() => change((x) => (x.deleted = true), true, p.id)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </article>
    );
  }
  const themeSelect = (v, fn) => (
    <select aria-label="主题" value={v} onChange={(e) => fn(e.target.value)}>
      {project?.design && (
        <option value="custom">{project.design.name}（AI 自定义）</option>
      )}
      {Object.entries(themes).map(([k, t]) => (
        <option value={k} key={k}>
          {t.name}
        </option>
      ))}
    </select>
  );
  const disabled = page?.state !== "就绪" || page?.locked;
  const activeObject = page?.objects?.find((o) => objects.includes(o.id));
  const objectContext =
    page?.image && pictureSelection === page.id
      ? { key: "picture:" + page.id, kind: "picture" }
      : activeObject
        ? {
            key: activeObject.id,
            kind: activeObject.type === "text" ? "text" : "shape",
            object: activeObject,
          }
        : null;
  function formatObject(patch) {
    if (disabled || !activeObject || activeObject.locked) return;
    edit(page.id, {
      objects: page.objects.map((o) =>
        o.id === activeObject.id ? { ...o, ...patch } : o,
      ),
    });
  }
  const pictureGesture = useCanvasGesture((sid, patch) => {
    const live = pg(project.id, sid);
    if (!live?.image || live.locked || live.state !== "就绪") return;
    let original = live.boxes?.image;
    if (!original) {
      const [x, y, w, h] = positions(
        live,
        project.theme,
        project.visualVersion,
        pageTheme(project, live),
      ).image;
      original = {
        x: (x / 13.33333) * 100,
        y: (y / 7.5) * 100,
        w: (w / 13.33333) * 100,
        h: (h / 7.5) * 100,
      };
    }
    edit(sid, { boxes: { ...live.boxes, image: { ...original, ...patch } } });
  });
  function clearCanvasSelection() {
    pickObjects([]);
    selectPicture(null);
  }
  function activatePicture() {
    pickObjects([]);
    selectPicture(page.id);
  }
  function openCanvasMenu(event) {
    if (selecting) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const objectId = event.target.closest("[data-object-id]")?.dataset.objectId;
    const picture = !!event.target.closest("[data-region-picture]");
    let target = null;
    if (objectId) {
      const ids = objects.includes(objectId) ? objects : [objectId];
      selectPicture(null);
      pickObjects(ids);
      target = { ids };
    } else if (picture) {
      activatePicture();
      target = { picture: true };
    }
    setCanvasMenu({
      target,
      left: Math.max(
        6,
        Math.min(window.innerWidth - 225, event.clientX || rect.left + 16),
      ),
      top: Math.max(
        6,
        Math.min(
          window.innerHeight - (target ? 55 : 223),
          event.clientY || rect.top + 16,
        ),
      ),
    });
  }
  function updateImageSlot(
    asBackground,
    data,
    ratio,
    sid = page.id,
    pid = project.id,
  ) {
    const live = pg(pid, sid);
    if (!live || live.locked || live.state !== "就绪") return;
    const patch = asBackground
      ? { backgroundImage: data }
      : { image: data, imageRatio: ratio, zoom: 100 };
    edit(sid, patch, true, pid);
  }
  async function uploadSlideImage(event, asBackground = false) {
    const input = event.currentTarget;
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    const sid = page.id,
      pid = project.id;
    const image = await readImage(file);
    updateImageSlot(asBackground, image.data, image.ratio, sid, pid);
  }
  async function copyBackdrop(cut) {
    const data = page.backgroundImage;
    if (!data) return;
    backgroundClipboard.current = data;
    if (cut) edit(page.id, { backgroundImage: "" });
    if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": pngBlob(data) }),
        ]);
      } catch {}
    }
    msg(cut ? "已剪切背景图片。" : "已复制背景图片。");
  }
  async function pasteBackdrop(asBackground) {
    const sid = page.id,
      pid = project.id;
    let blob;
    try {
      const items = await navigator.clipboard?.read();
      for (const item of items || []) {
        const type = item.types.find((type) => type.startsWith("image/"));
        if (type) {
          blob = await item.getType(type);
          break;
        }
      }
    } catch {}
    if (!blob && backgroundClipboard.current)
      blob = await (await fetch(backgroundClipboard.current)).blob();
    if (!blob) {
      pendingImagePaste.current = { sid, asBackground };
      canvasRef.current?.focus();
      msg("请在画布上按 Ctrl+V 粘贴图片，或从本地选择图片。");
      return;
    }
    const image = await readImage(blob);
    updateImageSlot(asBackground, image.data, image.ratio, sid, pid);
  }
  async function saveBackdrop() {
    const blob = await (await fetch(page.backgroundImage)).blob();
    download(
      blob,
      page.title + "-背景." + (blob.type === "image/jpeg" ? "jpg" : "png"),
    );
  }
  function toggleTextStyle(key) {
    if (activeObject?.type === "text") {
      formatObject({ [key]: !activeObject[key] });
      return;
    }
    const { key: field, a } = textRange();
    const source = (page.marks?.[field] || [])
      .filter((m) => m.a <= a && m.b > a && key in m.style)
      .at(-1)?.style[key];
    const inherited = key === "bold" && field === "title";
    format({ [key]: !(source ?? inherited) });
  }
  const regionStyle = (r) => ({
    left: r.x * 100 + "%",
    top: r.y * 100 + "%",
    width: r.w * 100 + "%",
    height: r.h * 100 + "%",
  });
  function toggleRegion(mode = "regionDesign") {
    if (disabled) return;
    if (selecting) {
      dragStart.current = null;
      setDrawing(null);
      setSelecting(false);
      return;
    }
    setRegion(null);
    setScope(mode);
    setSelecting(true);
    propose(null);
  }
  function beginRegion(e) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = canvasPoint(e, canvasRef.current);
    setDrawing(rectangle(dragStart.current, dragStart.current));
  }
  function moveRegion(e) {
    if (dragStart.current)
      setDrawing(
        rectangle(dragStart.current, canvasPoint(e, canvasRef.current)),
      );
  }
  async function endRegion(e) {
    if (!dragStart.current) return;
    const sourceCanvas = canvasRef.current,
      area = rectangle(dragStart.current, canvasPoint(e, sourceCanvas));
    dragStart.current = null;
    setDrawing(null);
    if (area.w < 0.015 || area.h < 0.015) return;
    const pageId = page.id,
      source = JSON.stringify(page);
    setCapturing(true);
    try {
      const preview = await captureRegion(sourceCanvas, area);
      setRegion({ pageId, source, area, ...preview });
      setSelecting(false);
    } catch (error) {
      msg("无法截取选区：" + error.message);
    } finally {
      setCapturing(false);
    }
  }
  function insertDiagram(kind) {
    const box = (x, y, w, h, text) => [
      { ...createSlideObject("roundRect"), x, y, w, h, color: "#eae5fb" },
      {
        ...createSlideObject("text"),
        x: x + 1,
        y: y + 2,
        w: w - 2,
        h: h - 3,
        text,
        align: "center",
        bold: true,
        ink: "#31266a",
      },
    ];
    const connector = (type, x, y, w, h) => ({
      ...createSlideObject(type),
      x,
      y,
      w,
      h,
      color: "#7665d1",
    });
    const diagram =
      kind === "flow"
        ? [
            ...box(6, 48, 23, 17, "步骤一"),
            connector("rightArrow", 30, 53, 8, 6),
            ...box(39, 48, 23, 17, "步骤二"),
            connector("rightArrow", 63, 53, 8, 6),
            ...box(72, 48, 23, 17, "步骤三"),
          ]
        : kind === "org"
          ? [
              ...box(35, 34, 30, 15, "负责人"),
              connector("downArrow", 47, 49, 6, 9),
              connector("rect", 18, 56, 64, 1),
              connector("downArrow", 16, 56, 5, 9),
              connector("downArrow", 79, 56, 5, 9),
              ...box(7, 66, 24, 14, "小组一"),
              ...box(38, 66, 24, 14, "小组二"),
              ...box(69, 66, 24, 14, "小组三"),
            ]
          : [
              ...box(39, 45, 22, 17, "中心主题"),
              connector("leftArrow", 32, 51, 6, 5),
              connector("rightArrow", 62, 51, 6, 5),
              ...box(6, 45, 24, 17, "方向一"),
              ...box(70, 45, 24, 17, "方向二"),
              connector("downArrow", 47, 63, 6, 8),
              ...box(39, 72, 22, 15, "方向三"),
            ];
    edit(page.id, { objects: [...(page.objects || []), ...diagram] });
    pickObjects(diagram.map((o) => o.id));
  }
  async function generateSingle(layout) {
    const source = (
      await askText(
        layout === "封面" ? "这张封面要表达什么？" : "这张幻灯片要表达什么？",
        project.title,
      )
    )?.trim();
    if (!source) return;
    const s = {
      ...blank(source.slice(0, 55)),
      source,
      layout,
      generationMode: project.generationMode || agentMode,
      visual: "text",
      state: "排队",
    };
    change((p) =>
      p.pages.splice(p.pages.findIndex((x) => x.id === page.id) + 1, 0, s),
    );
    activatePage(s.id);
    await fill(project.id, s.id);
  }
  async function promptText(title, initial, options = {}) {
    const text = (await askText(title, initial))?.trim();
    if (text) insertShape("text", { text, ...options });
  }
  async function insertLink() {
    const value = (
      await askText("输入网页链接（http 或 https）", "https://")
    )?.trim();
    if (!value) return;
    let url;
    try {
      const parsed = new URL(value);
      if (!["http:", "https:"].includes(parsed.protocol)) throw Error();
      url = parsed.href;
    } catch {
      msg("请输入有效的 HTTP 或 HTTPS 链接。");
      return;
    }
    promptText("链接显示文字", "查看链接", {
      url,
      ink: "#5143d5",
      underline: true,
    });
  }
  async function setFooter() {
    const text = await askText("页脚文字（可以留空）", page.footer?.text || "");
    if (text === null) return;
    const number = await confirmEditor(
      "在右下角显示页码？",
      "",
      "显示页码",
      "仅设置页脚",
    );
    edit(page.id, { footer: text || number ? { text, number } : null });
  }
  async function loadMedia(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = "";
    if (file) await attachSlideMedia(file);
  }
  async function attachSlideMedia(file) {
    const ext = file.name.split(".").at(-1).toLowerCase();
    const mime = { mp4: "video/mp4", mp3: "audio/mpeg", wav: "audio/wav" }[ext];
    if (!mime || file.size > 8 * 1024 * 1024)
      throw Error("支持 MP4、MP3 或 WAV，文件须小于 8 MB。");
    const sid = page.id,
      pid = project.id;
    const data = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(new Blob([file], { type: mime }));
    });
    edit(
      sid,
      {
        media: {
          data,
          type: ext === "mp4" ? "video" : "audio",
          ext,
          name: file.name,
        },
      },
      true,
      pid,
    );
  }
  function pickMedia(type) {
    const input = mediaPicker.current;
    input.accept = type === "video" ? ".mp4" : ".mp3,.wav";
    input.click();
  }
  async function masterImageOptions(entry, deck) {
    const image = await rasterMasterAsset(entry);
    const [width, height] = slideSize(deck);
    const aspect = width / height;
    const w = Math.min(
      entry.category === "icons" ? 12 : 64,
      (58 * image.ratio) / aspect,
    );
    return {
      x: (100 - w) / 2,
      y: 27,
      w,
      h: (w * aspect) / image.ratio,
      image: image.data,
      assetName: entry.name,
      sourceAsset: entry.id,
    };
  }
  async function insertMasterAsset(entry) {
    if (disabled) throw Error("请先选择可编辑的幻灯片。");
    if (entry.type.startsWith("audio/")) {
      const audio = await readMasterAsset(entry);
      await attachSlideMedia(
        new File([audio], entry.id.split("/").at(-1), { type: audio.type }),
      );
    } else {
      insertShape("asset", await masterImageOptions(entry, project));
    }
  }
  function insertShape(type, options = {}) {
    const object = {
      ...createSlideObject(type),
      ...(typeof options === "object" ? options : {}),
    };
    edit(page.id, { objects: [...(page.objects || []), object] });
    selectPicture(null);
    pickObjects([object.id]);
    canvasRef.current?.focus({ preventScroll: true });
  }
  function removePicture() {
    if (disabled || !page.image) return;
    const { image, ...boxes } = page.boxes || {};
    edit(page.id, {
      image: "",
      boxes,
      zoom: 100,
      entrances: page.entrances?.filter((effect) => effect.target !== "image"),
    });
    selectPicture(null);
  }
  function changeObjects(action, ids = objects) {
    if (disabled) return;
    const all = page.objects || [],
      active = all.filter((o) => ids.includes(o.id) && !o.locked);
    if (!active.length) return;
    const rest = all.filter((o) => !active.includes(o));
    if (action === "delete") {
      const removed = new Set(active.map((o) => o.id));
      edit(page.id, {
        objects: rest,
        entrances: page.entrances?.filter(
          (effect) => !removed.has(effect.target),
        ),
      });
      pickObjects((ids) => ids.filter((id) => !removed.has(id)));
    } else if (action === "copy") {
      const copies = active.map((o) => ({
        ...o,
        id: id(),
        x: Math.min(100 - o.w, o.x + 3),
        y: Math.min(100 - o.h, o.y + 3),
      }));
      edit(page.id, { objects: [...all, ...copies] });
      pickObjects(copies.map((o) => o.id));
    } else
      edit(page.id, {
        objects: action === "top" ? [...rest, ...active] : [...active, ...rest],
      });
  }
  useEffect(() => {
    if (
      screen !== "editor" ||
      disabled ||
      preview ||
      editorDialog ||
      canvasMenu ||
      selecting
    )
      return;
    function removeSelection(event) {
      if (
        event.key !== "Delete" ||
        event.defaultPrevented ||
        event.isComposing ||
        event.target.closest?.(
          "input, textarea, select, [contenteditable], .slides-pane, [role=menu], dialog",
        )
      )
        return;
      if (page.image && pictureSelection === page.id) {
        event.preventDefault();
        removePicture();
      } else if (
        page.objects?.some(
          (object) => objects.includes(object.id) && !object.locked,
        )
      ) {
        event.preventDefault();
        changeObjects("delete");
      }
    }
    window.addEventListener("keydown", removeSelection);
    return () => window.removeEventListener("keydown", removeSelection);
  }, [
    screen,
    disabled,
    page,
    preview,
    editorDialog,
    canvasMenu,
    selecting,
    pictureSelection,
    objects,
  ]);
  function canvas(read = false, pageOverride = page, thumbnail = false) {
    const page = pageOverride;
    if (!page) return null;
    const playback = read && !thumbnail && preview;
    const list = playback ? pageEntrances(page) : [];
    const animated = (key) => {
      const index = list.findIndex((o) => o.target === key);
      if (index < 0) return {};
      const e = list[index];
      return index >= showStep
        ? { visibility: "hidden" }
        : {
            animation:
              index === showStep - 1
                ? "deck-" +
                  e.effect +
                  " " +
                  ({ fast: 300, med: 600, slow: 1000 }[e.speed] || 600) +
                  "ms ease both"
                : undefined,
          };
    };
    const palette = pageTheme(project, page);
    const positionsForPage = positions(
      page,
      project.theme,
      project.visualVersion,
      palette,
    );
    const importedCover =
      !page.importedLayout && page.layout === "封面" && !page.image
        ? palette.coverLayout
        : null;
    const textBox = (key) => ({
      ...box(key),
      ...(page.layers?.[key] ? { zIndex: page.layers[key] } : {}),
      ...(importedCover
        ? {
            textAlign: importedCover[key].align,
            color: importedCover[key].color,
            fontSize: importedCover[key].size / 9.6 + "cqw",
          }
        : {}),
      ...(page.align?.[key] ? { textAlign: page.align[key] } : {}),
      ...(key === "body"
        ? {
            lineHeight: page.paragraph?.line || undefined,
            paddingLeft: page.paragraph?.indent
              ? page.paragraph.indent / 9.6 + "cqw"
              : undefined,
          }
        : {}),
      ...cssStyle(
        Object.assign(
          {},
          ...(page.marks?.[key] || [])
            .filter((mark) => mark.a === 0 && mark.b === page[key].length)
            .map((mark) => mark.style),
        ),
      ),
    });
    const box = (key) => {
      const [x, y, w, h] = positionsForPage[key];
      return {
        left: (x / 13.33333) * 100 + "%",
        top: (y / 7.5) * 100 + "%",
        width: (w / 13.33333) * 100 + "%",
        height: (h / 7.5) * 100 + "%",
      };
    };
    return (
      <div
        className={
          (thumbnail ? "thumb-canvas " : "") +
          "canvas " +
          project.theme +
          " " +
          (page.layout === "封面" || page.layout === "结束" ? "cover" : "") +
          (page.image ? " has-image" : "") +
          (project.visualVersion ? " redesign" : "") +
          (isTall(project) ? " tall" : "")
        }
        ref={read ? undefined : canvasRef}
        data-slide-id={page.id}
        tabIndex={read ? undefined : 0}
        aria-label={read ? undefined : "当前幻灯片画布"}
        onContextMenu={read ? undefined : openCanvasMenu}
        onKeyDown={
          read
            ? undefined
            : (e) => {
                if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10"))
                  openCanvasMenu(e);
              }
        }
        onPointerDown={
          read
            ? undefined
            : (e) => {
                if (
                  e.button === 0 &&
                  !e.target.closest(
                    ".obj, [data-region-picture], .region-overlay",
                  )
                )
                  clearCanvasSelection();
              }
        }
        onPaste={
          read || disabled
            ? undefined
            : run(async (e) => {
                const file = Array.from(e.clipboardData.files).find((item) =>
                  item.type.startsWith("image/"),
                );
                if (!file) return;
                e.preventDefault();
                const sid = page.id,
                  pid = project.id;
                const target = pendingImagePaste.current;
                pendingImagePaste.current = null;
                const image = await readImage(file);
                updateImageSlot(
                  target?.sid === sid && target.asBackground,
                  image.data,
                  image.ratio,
                  sid,
                  pid,
                );
              })
        }
        style={{
          ...cssTheme(palette),
          aspectRatio: slideSize(project).join(" / "),
          backgroundImage: page.backgroundImage
            ? 'url("' + page.backgroundImage + '")'
            : undefined,
          backgroundSize: page.backgroundImage ? "100% 100%" : undefined,
          backgroundRepeat: page.backgroundImage ? "no-repeat" : undefined,
        }}
      >
        {!page.backgroundImage &&
          ornament(project, page, palette).map((o, i) => (
            <div
              key={i}
              className="ornament"
              style={{
                left: o.x + "%",
                top: o.y + "%",
                width: o.w + "%",
                height: o.h + "%",
                background: o.color,
                borderRadius: o.type === "ellipse" ? "50%" : 0,
              }}
            />
          ))}
        {arrangeVisual(page, palette, isTall(project)).map((c) => (
          <div
            key={c.i}
            className={
              "visual-card" +
              (c.timeline ? " timeline" : "") +
              (c.metric ? " metric" : "")
            }
            style={{
              left: c.x + "%",
              top: c.y + "%",
              width: c.w + "%",
              height: c.h + "%",
              background: c.fill,
              color: c.ink,
            }}
          >
            {["label", "detail"].map((key) =>
              read ? (
                <div
                  key={key}
                  className={key}
                  style={key === "label" ? { color: c.labelInk } : undefined}
                >
                  {c[key]}
                </div>
              ) : (
                <textarea
                  key={key}
                  className={key}
                  style={key === "label" ? { color: c.labelInk } : undefined}
                  aria-label={(key === "label" ? "标签 " : "说明 ") + (c.i + 1)}
                  data-design-target={"item:" + c.i}
                  data-region-target={JSON.stringify({ key, itemIndex: c.i })}
                  disabled={disabled}
                  value={page.items[c.i][key]}
                  onChange={(e) =>
                    edit(page.id, {
                      items: page.items.map((item, i) =>
                        i === c.i ? { ...item, [key]: e.target.value } : item,
                      ),
                    })
                  }
                />
              ),
            )}
          </div>
        ))}
        {["title", "body"].map((key) => {
          const marks = page.marks?.[key] || [];
          const mixed =
            !read &&
            marks.some((mark) => mark.a > 0 || mark.b < page[key].length);
          const formatted = () =>
            fontRuns(page[key], marks).map((r, i) => (
              <span key={i} style={cssStyle(r.style)}>
                {r.text}
              </span>
            ));
          if (read)
            return (
              <div
                key={key}
                className={key}
                style={{ ...textBox(key), ...animated(key) }}
              >
                {formatted()}
              </div>
            );
          return (
            <React.Fragment key={key}>
              <textarea
                className={key + (mixed ? " has-mixed-format" : "")}
                style={textBox(key)}
                aria-label={key === "title" ? "页面标题" : "页面正文"}
                data-design-target={key}
                data-region-target={JSON.stringify({ key })}
                disabled={disabled}
                value={page[key]}
                onFocus={() => {
                  clearCanvasSelection();
                  setField(key);
                  if (selection.current?.key !== key) selection.current = null;
                }}
                onSelect={(e) => range(e, key)}
                onChange={(e) => {
                  const value = e.target.value;
                  edit(page.id, {
                    [key]: value,
                    marks: {
                      ...page.marks,
                      [key]: retainTextMarks(page[key], value, marks),
                    },
                  });
                }}
              />
              {mixed && (
                <div
                  className={key + " field-format-preview"}
                  style={textBox(key)}
                  aria-hidden="true"
                >
                  {formatted()}
                </div>
              )}
            </React.Fragment>
          );
        })}
        {page.chart && (
          <SlideChart
            chart={page.chart}
            thumbnail={thumbnail}
            palette={palette}
            style={box("chart")}
          />
        )}
        {!!page.table.length && (
          <table
            data-design-target="table"
            style={
              {
                ...box("table"),
                height: page.importedLayout ? box("table").height : "auto",
                zIndex: page.layers?.table,
                "--header": page.headerColor || "var(--accent)",
                "--header-ink": contrasting(page.headerColor || palette.accent),
              } as any
            }
          >
            <colgroup>
              {page.table[0]?.map((_, i) => (
                <col
                  key={i}
                  style={{
                    width:
                      ((page.widths?.[i] || 1) /
                        page.table[0].reduce(
                          (sum, _, j) => sum + (page.widths?.[j] || 1),
                          0,
                        )) *
                        100 +
                      "%",
                  }}
                />
              ))}
            </colgroup>
            {
              <tbody>
                {page.table.map((r, i) => (
                  <tr key={i}>
                    {r.map((cell, j) => (
                      <td key={j}>
                        {read ? (
                          cell
                        ) : (
                          <input
                            aria-label={"单元格 " + (i + 1) + "-" + (j + 1)}
                            data-region-target={JSON.stringify({
                              row: i,
                              key: j,
                            })}
                            value={cell}
                            disabled={disabled}
                            onChange={(e) => {
                              const table = structuredClone(page.table);
                              table[i][j] = e.target.value;
                              edit(page.id, { table });
                            }}
                          />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            }
          </table>
        )}
        {page.image && (
          <div
            className={
              "canvas-picture" +
              (!read && pictureSelection === page.id ? " picture-selected" : "")
            }
            data-region-picture="true"
            tabIndex={read || disabled ? undefined : 0}
            onFocus={read || disabled ? undefined : activatePicture}
            onPointerDown={
              read || disabled
                ? undefined
                : (e) => {
                    if (e.button !== 0) return;
                    activatePicture();
                    const geometry = Object.fromEntries(
                      Object.entries(box("image")).map(([key, value]) => [
                        { left: "x", top: "y", width: "w", height: "h" }[key],
                        parseFloat(value),
                      ]),
                    );
                    pictureGesture.start(e, { ...geometry, id: page.id }, true);
                  }
            }
            {...(!read && !disabled ? pictureGesture.handlers : {})}
            style={{ ...box("image"), ...animated("image") }}
          >
            <img
              src={page.image}
              alt="页面插图"
              draggable={false}
              style={{ transform: "scale(" + (page.zoom || 100) / 100 + ")" }}
            />
            {!read && !disabled && pictureSelection === page.id && (
              <span
                aria-hidden="true"
                className="obj-resize"
                title="拖动调整大小"
              />
            )}
          </div>
        )}
        <ObjectLayer
          motion={animated}
          linkEnabled={playback}
          page={page}
          read={read || disabled}
          selected={objects}
          choose={(id, multi) => {
            selectPicture(null);
            pickObjects(
              multi
                ? objects.includes(id)
                  ? objects.filter((v) => v !== id)
                  : [...objects, id]
                : [id],
            );
          }}
          edit={(id, patch) =>
            edit(page.id, {
              objects: page.objects.map((o) =>
                o.id === id ? { ...o, ...patch } : o,
              ),
            })
          }
        />
        {page.footer && (
          <div className="slide-footer">
            <span>{page.footer.text}</span>
            {page.footer.number && (
              <span>
                {project.pages.findIndex((p) => p.id === page.id) + 1}
              </span>
            )}
          </div>
        )}
        {page.media && (
          <div className={"slide-media " + page.media.type}>
            {thumbnail ? (
              <span>{page.media.type === "video" ? "▶" : "♪"}</span>
            ) : page.media.type === "video" ? (
              <video
                controls
                preload="metadata"
                src={page.media.data}
                aria-label={page.media.name}
              />
            ) : (
              <audio
                controls
                preload="metadata"
                src={page.media.data}
                aria-label={page.media.name}
              />
            )}
          </div>
        )}
        {!read && selecting && (
          <div
            className="region-overlay"
            onPointerDown={beginRegion}
            onPointerMove={moveRegion}
            onPointerUp={endRegion}
            onPointerCancel={() => {
              dragStart.current = null;
              setDrawing(null);
            }}
          >
            {drawing && (
              <div className="region-box" style={regionStyle(drawing)} />
            )}
          </div>
        )}
        {!read && !selecting && region?.pageId === page.id && (
          <div className="region-marker" style={regionStyle(region.area)} />
        )}
      </div>
    );
  }
  function createPanel() {
    return (
      <CreatePanel
        advancedOpen={screen === "create"}
        openMasterAssets={() => setMasterAssets("layouts")}
        composer={{
          brief,
          setBrief,
          attachments,
          setAttachments,
          givenTitle,
          setGivenTitle,
          count,
          setCount,
          extra,
          setExtra,
        }}
        options={{
          ratio,
          setRatio,
          mode,
          setMode,
          review,
          setReview,
          theme,
          setTheme: (value) => {
            setTheme(value);
            if (themes[value]?.masterRatio) setRatio(themes[value].masterRatio);
          },
          templates: db.personalTemplates || [],
        }}
        actions={{
          busy,
          reading,
          loaded,
          plan: run(plan),
          attach: run(attach),
          uploadTemplate: run(uploadTemplate),
          importDeck: run(importDeck),
          manual,
        }}
        host={host}
        onError={msg}
        materialsPanel={
          <details className="reference-images">
            <summary>
              <ImagePlus size={17} aria-hidden="true" /> 参考图片
              {materials.length ? " · " + materials.length : ""}
            </summary>
            <label className="reference-upload">
              <span className="reference-upload-icon">
                <ImagePlus size={20} aria-hidden="true" />
              </span>
              <span>
                <strong>添加参考图片</strong>
                <small>PNG、JPG</small>
              </span>
              <input
                aria-label="添加参考图片"
                type="file"
                accept="image/jpeg,image/png"
                onChange={run(async (e) => {
                  const input = e.currentTarget;
                  const file = input.files[0];
                  input.value = "";
                  if (!file) return;
                  const image = await readImage(file);
                  setMaterials((items) => [
                    ...items,
                    { id: id(), n: 1, caption: file.name, ...image },
                  ]);
                })}
              />
            </label>
            {materials.map((m) => (
              <div className="reference-item" key={m.id}>
                <img width="52" src={m.data} alt={m.caption} />
                <label>
                  页码
                  <input
                    type="number"
                    min={1}
                    value={m.n}
                    onChange={(e) =>
                      setMaterials(
                        materials.map((v) =>
                          v.id === m.id ? { ...v, n: +e.target.value } : v,
                        ),
                      )
                    }
                  />
                </label>
                <input
                  aria-label="图片说明"
                  value={m.caption}
                  onChange={(e) =>
                    setMaterials(
                      materials.map((v) =>
                        v.id === m.id ? { ...v, caption: e.target.value } : v,
                      ),
                    )
                  }
                />
                <button
                  type="button"
                  title="移除参考图片"
                  aria-label="移除参考图片"
                  onClick={() =>
                    setMaterials((items) => items.filter((v) => v.id !== m.id))
                  }
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            ))}
          </details>
        }
        outlinePanel={
          draft && (
            <section>
              <h2>确认大纲</h2>
              <OutlineEditor
                plan={draft}
                update={setDraft}
                host={host}
                source={brief}
                onError={msg}
              />
              <button
                onClick={run(() => {
                  if (
                    draft.pages.length > 30 ||
                    draft.pages.some((p) => !p.title.trim())
                  )
                    throw Error("请保留 1–30 个非空标题。");
                  return start(draft);
                })}
              >
                按此大纲生成
              </button>
            </section>
          )
        }
      />
    );
  }
  return (
    <>
      <header>
        <b className="studio-brand">
          <span>
            <PanelsTopLeft size={20} />
          </span>
          Slide Studio
        </b>
        <span>{persistence}</span>
        <small>{saveStatus}</small>
        <button
          type="button"
          className="workspace-theme-button"
          title={chromeTheme === "dark" ? "切换到浅色" : "切换到深色"}
          aria-label={chromeTheme === "dark" ? "切换到浅色" : "切换到深色"}
          onClick={() =>
            setChromeTheme((theme) => (theme === "dark" ? "light" : "dark"))
          }
        >
          {chromeTheme === "dark" ? (
            <Sun size={17} aria-hidden="true" />
          ) : (
            <Moon size={17} aria-hidden="true" />
          )}
        </button>
        {saveStatus === "保存失败" && (
          <button onClick={() => commit(() => {})}>重试保存</button>
        )}
      </header>
      {message && (
        <div role="status" className="message">
          {message}
          {persistence === "载入失败" && (
            <button
              onClick={() => {
                msg("");
                persistence = "连接中";
                reloadWorkspace((v) => v + 1);
              }}
            >
              重试载入
            </button>
          )}
          <button onClick={() => msg("")}>关闭</button>
        </div>
      )}
      {screen === "home" && (
        <main className="home">
          <div className="headline">
            <h1>创建演示文稿</h1>
            <button
              className="primary"
              aria-label="＋ 新建演示"
              disabled={!loaded}
              onClick={openNew}
            >
              <Plus size={17} aria-hidden="true" /> 新建演示
            </button>
          </div>
          {createPanel()}
          <section
            className="project-library"
            aria-labelledby="project-library-title"
          >
            <div className="project-library-heading">
              <h2 id="project-library-title">
                {trash ? "回收站" : "我的演示文稿"}
              </h2>
              <button
                type="button"
                className="project-library-switch"
                onClick={() => setTrash(!trash)}
              >
                {trash ? (
                  <ArrowLeft size={16} aria-hidden="true" />
                ) : (
                  <Trash2 size={16} aria-hidden="true" />
                )}
                {trash ? "返回项目" : "回收站"}
              </button>
            </div>
            {db.projects.some((p) => !!p.deleted === trash) ? (
              <div className="project-grid">
                {db.projects.filter((p) => !!p.deleted === trash).map(card)}
              </div>
            ) : (
              <p className="project-library-empty">
                {trash
                  ? "回收站为空。"
                  : "创建第一份演示文稿，从一段话或一套模板开始。"}
              </p>
            )}
          </section>
        </main>
      )}
      {screen === "create" && (
        <main className="home">
          <button onClick={() => show("home")}>← 工作台</button>
          <h1>创建演示文稿</h1>
          {createPanel()}
        </main>
      )}
      {screen === "editor" && project && (
        <>
          <div className="toolbar">
            <button aria-label="← 项目" onClick={() => show("home")}>
              <ArrowLeft size={16} aria-hidden="true" /> 项目
            </button>
            <input
              aria-label="项目名称"
              value={project.title}
              onChange={(e) => change((p) => (p.title = e.target.value))}
            />
            {themeSelect(project.theme, (v) => change((p) => (p.theme = v)))}
            <button onClick={() => timeTravel(undo, redo)}>撤销</button>
            <button onClick={() => timeTravel(redo, undo)}>重做</button>
            <select
              aria-label="版本记录"
              value=""
              onChange={(e) => {
                const version = project.versions?.find(
                  (x) => x.key === e.target.value,
                );
                if (version) change((p) => restore(p, version));
              }}
            >
              <option value="">恢复历史版本</option>
              {project.versions?.map((v) => (
                <option key={v.key} value={v.key}>
                  {v.label} · {new Date(v.at).toLocaleTimeString()}
                </option>
              ))}
            </select>
            <button onClick={openPreview} disabled={!page}>
              <Presentation size={17} aria-hidden="true" /> 放映
            </button>
            <button onClick={run(() => exportFile("md"))}>导出讲稿</button>
            <button className="primary" onClick={run(() => exportFile("pptx"))}>
              <Download size={17} aria-hidden="true" /> 导出 PPTX
            </button>
          </div>
          <EditorRibbon
            page={page}
            disabled={disabled}
            zoom={zoom}
            setZoom={setZoom}
            selected={!!activeObject}
            objectContext={objectContext}
            backgroundRequest={backgroundRequest}
            animations={
              <AnimationRibbon
                page={page}
                selected={objects}
                update={(patch) => edit(page.id, patch)}
                disabled={disabled}
                play={openPreview}
              />
            }
            insertExtras={
              page && (
                <React.Fragment>
                  <InsertExtras
                    disabled={disabled}
                    mediaInput={pickMedia}
                    actions={{
                      generate: run(generateSingle),
                      diagram: insertDiagram,
                      openMaster: (category) => setMasterAssets(category),
                      wordArt: () =>
                        promptText("艺术字文字", "强调标题", {
                          size: 35,
                          bold: true,
                          ink: resolveTheme(project).accent,
                        }),
                      symbol: () => promptText("输入符号", "Ω"),
                      formula: () =>
                        promptText("输入线性公式文本", "a² + b² = c²", {
                          font: "Cambria Math",
                          size: 25,
                          w: 55,
                        }),
                      capture: () => toggleRegion("region"),
                      hasSnapshot: region?.pageId === page.id,
                      insertSnapshot: async () => {
                        if (!region?.image) return;
                        if (
                          page.image &&
                          !(await confirmEditor(
                            "用截图替换当前图片？",
                            "",
                            "替换",
                          ))
                        )
                          return;
                        edit(page.id, {
                          image: region.image,
                          imageRatio:
                            (region.area.w * slideSize(project)[0]) /
                            (region.area.h * slideSize(project)[1]),
                        });
                        setRegion(null);
                      },
                      link: insertLink,
                      footer: setFooter,
                      comment: async () => {
                        const text = (await askText("输入页面批注"))?.trim();
                        if (text)
                          edit(page.id, {
                            comments: [...(page.comments || []), text],
                          });
                      },
                      hasMedia: !!page.media,
                      removeMedia: () => edit(page.id, { media: null }),
                    }}
                  />
                  {!disabled && (page.table?.length > 0 || page.image) && (
                    <RibbonGroup label="当前页内容">
                      <RibbonMedia
                        page={page}
                        disabled={disabled}
                        palette={resolveTheme(project)}
                        update={(patch) => edit(page.id, patch)}
                      />
                    </RibbonGroup>
                  )}
                </React.Fragment>
              )
            }
            actions={{
              addPage: newPage,
              move: (delta) => move(page.id, delta),
              format,
              toggleTextStyle,
              formatObject,
              editPicture: (patch) => edit(page.id, patch),
              removePicture,
              clipboard: (action) => run(() => useClipboard(action))(),
              adjustFont: resizeFont,
              paragraph: editParagraph,
              find: () => findText(),
              replace: () => findText(true),
              translate: run(translatePage),
              reset: () =>
                edit(page.id, {
                  marks: {},
                  align: {},
                  paragraph: null,
                  background: "",
                  boxes: {},
                }),
              selectObjects: () => {
                pickObjects((page.objects || []).map((o) => o.id));
                msg("已选择当前页自由对象。");
              },
              section: async () => {
                const value = await askText(
                  "输入节标题，留空可移除",
                  page.section || "",
                );
                if (value !== null) edit(page.id, { section: value.trim() });
              },
              newSingle: run(() => generateSingle("正文")),
              align: (value) => {
                if (activeObject?.type === "text") {
                  formatObject({ align: value });
                  return;
                }
                const key = field === "title" ? "title" : "body";
                edit(page.id, { align: { ...page.align, [key]: value } });
              },
              shape: insertShape,
              picture: () => imageInput.current?.click(),
              table: () => {
                if (page.chart) {
                  msg("请先移除此页图表，或在新页插入表格。");
                  return;
                }
                if (!page.table.length)
                  edit(page.id, {
                    table: [
                      ["项目", "说明"],
                      ["", ""],
                    ],
                  });
              },
              chart: () => {
                if (page.table.length) {
                  msg("请先移除此页表格，或在新页插入图表。");
                  return;
                }
                if (!page.chart)
                  edit(page.id, {
                    chart: {
                      kind: "bar",
                      unit: "",
                      points: [
                        { label: "类别 1", value: 0 },
                        { label: "类别 2", value: 0 },
                      ],
                    },
                  });
              },
              background: (value) =>
                edit(page.id, { background: value, backgroundImage: "" }),
              backgroundColor: page && pageTheme(project, page).bg,
              resetBackground: () =>
                edit(page.id, { background: "", backgroundImage: "" }),
              pickBackground: () => backgroundInput.current?.click(),
              layout: (value) => edit(page.id, { layout: value }),
              order: (top) => changeObjects(top ? "top" : "bottom"),
              duplicateObject: () => changeObjects("copy"),
              removeObjects: () => changeObjects("delete"),
              present: openPreview,
              notes: () => notesInput.current?.focus(),
            }}
          />
          <main className="editor">
            <aside className="slides-pane">
              <h2>
                页面{" "}
                <small>
                  {project.pages.filter((s) => s.state === "就绪").length}/
                  {project.pages.length}
                </small>
              </h2>
              {project.pages.map((s, i) => (
                <div
                  key={s.id}
                  className={"thumb " + (s.id === page?.id ? "active" : "")}
                  draggable
                  onContextMenu={(e) => openSlideMenu(s.id, e)}
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", s.id)
                  }
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const sid = e.dataTransfer.getData("text/plain"),
                      from = project.pages.findIndex((x) => x.id === sid);
                    if (from >= 0) move(sid, i - from);
                  }}
                >
                  <input
                    className="thumb-select"
                    type="checkbox"
                    aria-label={"选择第" + (i + 1) + "页"}
                    checked={marked.includes(s.id)}
                    onChange={(e) =>
                      mark(
                        e.target.checked
                          ? [...marked, s.id]
                          : marked.filter((x) => x !== s.id),
                      )
                    }
                  />
                  <button
                    className="thumb-button"
                    aria-label={i + 1 + ". " + s.title}
                    aria-current={s.id === page?.id ? "page" : undefined}
                    onClick={() => activatePage(s.id)}
                    onKeyDown={(e) => {
                      if (
                        (e.ctrlKey || e.metaKey) &&
                        e.key.toLowerCase() === "d"
                      ) {
                        e.preventDefault();
                        copyPage(s.id);
                      }
                      if (e.key === "Delete") {
                        e.preventDefault();
                        deletePage(s.id);
                      }
                      if (
                        e.key === "ContextMenu" ||
                        (e.shiftKey && e.key === "F10")
                      )
                        openSlideMenu(s.id, e);
                    }}
                  >
                    <span className="thumb-number">{i + 1}</span>
                    <div className="thumb-preview" aria-hidden="true">
                      {canvas(true, s, true)}
                    </div>
                    <small className="thumb-state sr-only">{s.state}</small>
                  </button>
                  <button
                    type="button"
                    className="slide-more"
                    aria-label={"第 " + (i + 1) + " 页操作"}
                    onClick={(e) => openSlideMenu(s.id, e)}
                  >
                    <Ellipsis size={16} aria-hidden="true" />
                  </button>
                </div>
              ))}
              <button
                className="add-slide"
                aria-label="＋ 添加页面"
                onClick={newPage}
              >
                <PlusSquare size={16} aria-hidden="true" /> 添加页面
              </button>
            </aside>
            <section className="stage">
              {page && (
                <>
                  {page.state !== "就绪" && (
                    <div className="message">
                      {page.error || page.state}{" "}
                      {["排队", "生成中"].includes(page.state) ? (
                        <button onClick={() => stop(page)}>取消此页</button>
                      ) : (
                        <button onClick={run(() => fill(project.id, page.id))}>
                          重试此页
                        </button>
                      )}
                      <button
                        onClick={() => {
                          jobs.current.delete(page.id);
                          edit(page.id, { state: "就绪" });
                        }}
                      >
                        转为手工编辑
                      </button>
                    </div>
                  )}
                  <div className="canvas-scroll">
                    <div
                      className={
                        "zoom-frame" + (isTall(project) ? " portrait" : "")
                      }
                      style={{ width: zoom + "%" }}
                    >
                      {canvas()}
                    </div>
                  </div>
                  <input
                    type="file"
                    hidden
                    aria-label="当前页图片"
                    accept="image/png,image/jpeg"
                    ref={imageInput}
                    disabled={disabled}
                    onChange={run(uploadSlideImage)}
                  />
                  <input
                    type="file"
                    hidden
                    aria-label="幻灯片背景图片"
                    accept="image/png,image/jpeg"
                    ref={backgroundInput}
                    disabled={disabled}
                    onChange={run((e) => uploadSlideImage(e, true))}
                  />
                  <CanvasMenu
                    position={canvasMenu}
                    canEdit={!disabled}
                    hasBackground={!!page.backgroundImage}
                    onClose={() => setCanvasMenu(null)}
                    onReturnFocus={() => canvasRef.current?.focus()}
                    canEditObject={
                      !disabled &&
                      (canvasMenu?.target?.picture
                        ? !!page.image
                        : page.objects?.some(
                            (o) =>
                              canvasMenu?.target?.ids?.includes(o.id) &&
                              !o.locked,
                          ))
                    }
                    actions={{
                      deleteObject: () => {
                        if (canvasMenu.target.picture) removePicture();
                        else changeObjects("delete", canvasMenu.target.ids);
                        canvasRef.current?.focus({ preventScroll: true });
                      },
                      copy: run(copyBackdrop),
                      paste: run(pasteBackdrop),
                      save: run(saveBackdrop),
                      pick: () => backgroundInput.current?.click(),
                      remove: () => edit(page.id, { backgroundImage: "" }),
                      format: () => requestBackground((request) => request + 1),
                    }}
                  />
                  <input
                    type="file"
                    hidden
                    aria-label="当前页媒体"
                    ref={mediaPicker}
                    onChange={run(loadMedia)}
                  />
                  {page.chart && (
                    <div className="chart-controls">
                      <button
                        disabled={disabled}
                        onClick={() =>
                          edit(page.id, { chart: null, visual: "text" })
                        }
                      >
                        移除图表
                      </button>
                      <ChartData
                        chart={page.chart}
                        update={(chart) => edit(page.id, { chart })}
                        disabled={disabled}
                      />
                    </div>
                  )}
                  {project.exports?.length > 0 && (
                    <details>
                      <summary>导出历史</summary>
                      {project.exports
                        .filter((x) =>
                          project.versions?.some((v) => v.key === x.version),
                        )
                        .map((x) => (
                          <button
                            key={x.version}
                            onClick={run(() => exportFile(x.type, x))}
                          >
                            {x.filename} ·{" "}
                            {project.versions
                              .find((v) => v.key === x.version)
                              ?.at.slice(11, 19)}
                          </button>
                        ))}
                    </details>
                  )}
                  <label>
                    演讲者备注
                    <textarea
                      aria-label="演讲者备注"
                      ref={notesInput}
                      rows={3}
                      disabled={disabled}
                      value={page.notes}
                      onSelect={(e) => range(e, "notes")}
                      onChange={(e) => edit(page.id, { notes: e.target.value })}
                    />
                  </label>
                </>
              )}
            </section>
            <aside className="ai-pane">
              {page && !disabled && (
                <section className="slide-properties">
                  <h2>格式</h2>{" "}
                  {!disabled && (
                    <details>
                      <summary>标题与正文字体</summary>
                      <div className="actions">
                        <button onClick={() => format({ bold: true })}>
                          选区加粗
                        </button>
                        <button onClick={() => format({ italic: true })}>
                          选区斜体
                        </button>
                        <input
                          type="color"
                          aria-label="选区颜色"
                          onChange={(e) =>
                            format({ color: e.target.value.slice(1) })
                          }
                        />
                        <select
                          aria-label="字体"
                          defaultValue=""
                          onChange={(e) => format({ fontFace: e.target.value })}
                        >
                          <option value="">选择字体</option>
                          <FontOptions />
                        </select>
                        <select
                          aria-label="字号"
                          defaultValue=""
                          onChange={(e) =>
                            format({ fontSize: +e.target.value })
                          }
                        >
                          <option value="">选择字号</option>
                          {[14, 18, 22, 28, 32, 42].map((k) => (
                            <option key={k}>{k}</option>
                          ))}
                        </select>
                        <button
                          onClick={() =>
                            edit(page.id, {
                              body: page.body
                                .split("\n")
                                .map((s) => "• " + s)
                                .join("\n"),
                            })
                          }
                        >
                          正文加项目符号
                        </button>
                        <button onClick={openPreview}>查看排版</button>
                      </div>
                    </details>
                  )}
                  {!disabled && (
                    <ObjectTools
                      page={page}
                      selected={objects}
                      setSelected={pickObjects}
                      update={(objects) => edit(page.id, { objects })}
                    />
                  )}
                </section>
              )}
              {!!page?.comments?.length && (
                <details className="slide-comments">
                  <summary>本页批注 ({page.comments.length})</summary>
                  {page.comments.map((c, i) => (
                    <div key={i}>
                      <p>{c}</p>
                      <button
                        disabled={disabled}
                        aria-label={"删除批注 " + (i + 1)}
                        onClick={() =>
                          edit(page.id, {
                            comments: page.comments.filter((_, j) => i !== j),
                          })
                        }
                      >
                        删除
                      </button>
                    </div>
                  ))}
                </details>
              )}
              <div className="ai-heading">
                <span>
                  <Sparkles size={19} />
                </span>
                <h2>AI 修改</h2>
              </div>
              <button
                type="button"
                className="region-select-button"
                aria-pressed={selecting}
                disabled={disabled || capturing}
                onClick={() => toggleRegion()}
              >
                <ScanLine size={17} />
                {selecting ? "取消框选" : "在画布上框选"}
              </button>
              {selecting && (
                <p className="region-help">
                  在幻灯片上按住并拖动鼠标，截取需要修改的区域。
                </p>
              )}
              {region?.pageId === page?.id && (
                <figure className="region-preview">
                  <img src={region.image} alt="框选区域截图" />
                  <figcaption>
                    {scope === "regionDesign"
                      ? "可修改完整框入的元素，也可在选区内新增形状。"
                      : region.targets.length
                        ? "将截图与选中的 " +
                          region.targets.length +
                          " 个可编辑字段一同提交"
                        : region.pictureSelected
                          ? "已选中一张图片，可提交图片修改"
                          : "当前选区内无可编辑字段"}
                  </figcaption>
                </figure>
              )}
              <label>
                作用范围
                <select
                  aria-label="作用范围"
                  value={scope}
                  onChange={(e) => {
                    const value = e.target.value;
                    setScope(value);
                    if (["region", "regionDesign"].includes(value) && !region) {
                      setSelecting(true);
                      return;
                    }
                    if (!["region", "regionDesign"].includes(value)) {
                      setSelecting(false);
                      setDrawing(null);
                      dragStart.current = null;
                    }
                  }}
                >
                  {Object.entries({
                    slideDesign: "当前整页 · 内容与版式",
                    regionDesign: "框选区域 · 内容与版式",
                    page: "当前页文案",
                    region: "框选区域 · 仅改文字",
                    text: "选中文字",
                    field: "指定字段",
                    objects: "选中的文本框",
                    cards: "当前页卡片与时间轴",
                    marked: "已勾选页文案",
                    all: "全稿文案",
                    notes: "当前或勾选页讲稿",
                    merge: "合并勾选页",
                    split: "拆分当前页",
                    table: "本页要点转表格",
                  }).map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              {scope === "field" && (
                <select
                  value={field}
                  onChange={(e) => setField(e.target.value)}
                >
                  <option value="title">标题</option>
                  <option value="body">正文</option>
                  <option value="notes">讲稿</option>
                </select>
              )}
              <textarea
                aria-label="修改要求"
                rows={4}
                placeholder="希望怎样修改？"
                value={instruction}
                onChange={(e) => instruct(e.target.value)}
              />
              <div className="ai-quick">
                <button onClick={() => instruct("精简内容，保留事实和数字。")}>
                  精简
                </button>
                <button onClick={() => instruct("突出结论，保留关键数字。")}>
                  突出重点
                </button>
                <button onClick={() => instruct("统一措辞和语气。")}>
                  统一语气
                </button>
              </div>
              <button
                className="primary ai-send"
                disabled={
                  busy ||
                  !page ||
                  (scope === "region" && !region?.targets.length) ||
                  (scope === "regionDesign" && region?.pageId !== page?.id) ||
                  (["regionDesign", "slideDesign"].includes(scope) && disabled)
                }
                onClick={run(suggest)}
              >
                <Send size={16} aria-hidden="true" />
                {busy ? "处理中…" : "生成修改建议"}
              </button>
              {region?.pictureSelected && region.pageId === page?.id && (
                <button
                  className="region-image-edit"
                  disabled={busy}
                  onClick={run(suggestPicture)}
                >
                  AI 修改选中图片
                </button>
              )}
              {project.tasks?.length > 0 && (
                <details>
                  <summary>任务记录</summary>
                  {project.tasks.slice(0, 12).map((t) => (
                    <div key={t.id}>
                      <small>
                        {t.stage} · {t.status} · {(t.ms / 1000).toFixed(1)} 秒 ·{" "}
                        {t.id.slice(0, 8)}
                      </small>
                    </div>
                  ))}
                </details>
              )}
              {proposal && (
                <section className="ai-proposal">
                  <h3>修改预览</h3>
                  {proposal.slidePatch && (
                    <>
                      <p>{proposal.slidePatch.summary}</p>
                      <div
                        className="slide-design-preview"
                        aria-label="AI 幻灯片修改预览"
                      >
                        {canvas(true, proposal.slidePatch.next, true)}
                      </div>
                    </>
                  )}
                  {proposal.imagePatch && (
                    <img
                      className="image-proposal"
                      src={proposal.imagePatch.image}
                      alt="AI 图片修改预览"
                    />
                  )}
                  {proposal.replacements?.map((s) => (
                    <div key={s.id}>
                      <b>{s.title}</b>
                      <p>{s.body}</p>
                    </div>
                  ))}
                  {proposal.items?.map((x, i) => (
                    <div key={i} className="diff-block">
                      <del>{x.text}</del>
                      <p>{proposal.texts[i]}</p>
                    </div>
                  ))}
                  {proposal.items &&
                    new Set(proposal.items.map((x) => x.sid)).size > 1 &&
                    project.pages
                      .filter((s) => proposal.items.some((x) => x.sid === s.id))
                      .map((s) => (
                        <button key={s.id} onClick={run(() => apply(s.id))}>
                          仅应用到 {s.title}
                        </button>
                      ))}
                  <button className="primary" onClick={run(() => apply())}>
                    <Check size={16} aria-hidden="true" /> 应用修改
                  </button>
                  <button onClick={() => propose(null)}>
                    <X size={16} aria-hidden="true" /> 放弃
                  </button>
                </section>
              )}
            </aside>
          </main>
          {menuPage && (
            <div
              className="slide-context"
              role="menu"
              aria-label="幻灯片操作"
              style={{ left: slideMenu.x, top: slideMenu.y }}
            >
              {[
                [
                  FilePlus2,
                  "在此页后插入",
                  () => newPage(slideMenu.sid),
                  false,
                ],
                [Copy, "复制幻灯片", () => copyPage(slideMenu.sid), false],
                [
                  ArrowUp,
                  "向上移动",
                  () => move(slideMenu.sid, -1),
                  project.pages[0]?.id === slideMenu.sid,
                ],
                [
                  ArrowDown,
                  "向下移动",
                  () => move(slideMenu.sid, 1),
                  project.pages.at(-1)?.id === slideMenu.sid,
                ],
                [
                  menuPage.locked ? LockKeyholeOpen : LockKeyhole,
                  menuPage.locked ? "解锁幻灯片" : "锁定幻灯片",
                  () => edit(menuPage.id, { locked: !menuPage.locked }),
                  false,
                ],
                [Trash2, "删除幻灯片", () => deletePage(slideMenu.sid), false],
              ].map(([Icon, label, action, inactive]) => (
                <button
                  key={label}
                  type="button"
                  role="menuitem"
                  disabled={inactive}
                  onClick={() => {
                    action();
                    setSlideMenu(null);
                  }}
                >
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {editorDialog && (
        <StudioDialog
          key={editorDialog.id}
          request={editorDialog}
          answer={answerEditor}
        />
      )}
      {masterAssets && (
        <MasterAssetPicker
          initial={masterAssets}
          close={() => setMasterAssets(null)}
          insert={screen === "editor" ? insertMasterAsset : undefined}
        />
      )}
      {preview && shownPage && (
        <dialog
          ref={playDialog}
          className="play"
          aria-label="幻灯片放映"
          tabIndex={-1}
          onCancel={(e) => {
            e.preventDefault();
            setPreview(false);
          }}
          onKeyDown={(e) => {
            if (e.repeat) return;
            if (
              ["ArrowRight", "ArrowDown", "PageDown"].includes(e.key) ||
              (e.key === " " && !e.target.closest("button, a, video, audio"))
            ) {
              e.preventDefault();
              nextAnimation();
            } else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) {
              e.preventDefault();
              changeShownPage(showPageIndex - 1);
            } else if (e.key === "Home" || e.key === "End") {
              e.preventDefault();
              changeShownPage(e.key === "Home" ? 0 : project.pages.length - 1);
            }
          }}
        >
          <div
            key={shownPage.id}
            className={
              "play-slide trans-" + (shownPage.transition?.type || "none")
            }
            style={{
              "--play-aspect": slideSize(project)[0] / slideSize(project)[1],
              animationDuration:
                ({ fast: 300, med: 600, slow: 1000 }[
                  shownPage.transition?.speed
                ] || 600) + "ms",
            }}
            onClick={(e) => {
              if (!e.target.closest("a, video, audio")) nextAnimation();
            }}
          >
            {canvas(true, shownPage)}
          </div>
          <div className="play-controls">
            <button
              onClick={() => changeShownPage(showPageIndex - 1)}
              disabled={showPageIndex === 0}
            >
              上一页
            </button>
            <span aria-live="polite">
              {showPageIndex + 1} / {project.pages.length}
            </span>
            <button onClick={nextAnimation}>
              {hasMoreAnimation
                ? "播放下一动画"
                : finalSlide
                  ? "结束放映"
                  : "下一页"}
            </button>
            <button onClick={() => setPreview(false)}>退出放映</button>
          </div>
        </dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
