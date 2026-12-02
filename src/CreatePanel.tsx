import React from "react";
import VoiceInput from "./VoiceInput";
import Templates from "./Templates";
import { themes } from "./themes";
import {
  Paperclip,
  ArrowUp,
  Sparkles,
  Upload,
  PenLine,
  PanelsTopLeft,
  Monitor,
  Smartphone,
  SlidersHorizontal,
} from "lucide-react";

export default function CreatePanel({
  composer,
  options,
  actions,
  host,
  onError,
  materialsPanel,
  outlinePanel,
  advancedOpen,
  openMasterAssets,
}) {
  const {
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
  } = composer;
  const {
    ratio,
    setRatio,
    review,
    setReview,
    theme,
    setTheme,
    templates,
    mode,
    setMode,
  } = options;
  const {
    busy,
    reading,
    loaded,
    plan,
    attach,
    uploadTemplate,
    importDeck,
    manual,
  } = actions;
  const wide = ["16:9", "4:3", "1:1"].includes(ratio);
  const pick = (handler) => (e) => {
    const files = Array.from(e.currentTarget.files);
    e.currentTarget.value = "";
    if (files.length) handler(files);
  };
  const disabled = !loaded || reading || busy;
  const templateName =
    theme === "auto"
      ? "AI 自定义主题"
      : themes[theme]?.name ||
        templates.find((t) => "personal:" + t.id === theme)?.name;
  return (
    <div className="create-panel">
      <div className="compose-layout">
        <section aria-label="演示需求" className="brief-panel">
          <label htmlFor="deck-brief">演示需求</label>
          <textarea
            id="deck-brief"
            rows={5}
            placeholder="输入主题、一段话或已有正文…"
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
          />
          {!!attachments.length && (
            <div className="attachment-list">
              {attachments.map((file) => (
                <div key={file.id}>
                  <span>
                    {file.name}
                    {file.truncated ? "（部分文本）" : ""}
                  </span>
                  <button
                    type="button"
                    aria-label={"移除 " + file.name}
                    onClick={() =>
                      setAttachments(
                        attachments.filter((f) => f.id !== file.id),
                      )
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="composer-bar">
            <div className="format-choice">
              <div className="orientation" aria-label="幻灯片方向">
                <button
                  type="button"
                  aria-pressed={wide}
                  onClick={() => setRatio("16:9")}
                >
                  <Monitor size={16} />
                  <span>横向</span>
                </button>
                <button
                  type="button"
                  aria-pressed={!wide}
                  onClick={() => setRatio("9:16")}
                >
                  <Smartphone size={16} />
                  <span>纵向</span>
                </button>
              </div>
              <select
                aria-label="幻灯片比例"
                value={ratio}
                onChange={(e) => setRatio(e.target.value)}
              >
                {(wide ? ["16:9", "4:3", "1:1"] : ["9:16", "3:4"]).map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
              <label className="review-toggle">
                <input
                  type="checkbox"
                  checked={review}
                  onChange={(e) => setReview(e.target.checked)}
                />{" "}
                先编辑大纲
              </label>
            </div>
            <div className="compose-actions">
              <VoiceInput
                host={host}
                onError={onError}
                append={(t) =>
                  setBrief((old) => (old.trim() ? old + "\n" + t : t))
                }
              />
              <label className="file-picker icon-control" title="上传资料">
                <Paperclip size={19} aria-hidden="true" />
                <input
                  aria-label="上传资料"
                  type="file"
                  multiple
                  accept=".pdf,.docx,.ppt,.pot,.pps,.pptx,.potx,.pptm,.potm,.ppsx,.ppsm,.txt,.md,.csv,.tsv,.json"
                  disabled={disabled}
                  onChange={pick(attach)}
                />
              </label>
              <button
                className="primary generate-button"
                disabled={disabled}
                onClick={plan}
              >
                {busy ? (
                  <span className="working-spinner" aria-hidden="true" />
                ) : (
                  <ArrowUp size={19} aria-hidden="true" />
                )}
                {busy ? "正在编排…" : reading ? "正在读取…" : "生成演示"}
              </button>
            </div>
          </div>
        </section>
        <aside className="creation-paths">
          <label className="path-choice file-picker">
            <span className="path-icon">
              <Upload size={21} />
            </span>
            <strong>导入已有 PPT</strong>
            <small>打开并编辑已有文稿</small>
            <input
              aria-label="导入已有 PPT"
              type="file"
              accept=".ppt,.pot,.pps,.pptx,.potx,.pptm,.potm,.ppsx,.ppsm"
              disabled={disabled}
              onChange={pick(([file]) => importDeck(file))}
            />
          </label>
          <button
            type="button"
            className="path-choice"
            disabled={disabled}
            onClick={manual}
          >
            <span className="path-icon">
              <PenLine size={21} />
            </span>
            <strong>手动创建</strong>
            <small>从空白幻灯片开始</small>
          </button>
        </aside>
      </div>
      <div className="composition-selection">
        <p className="active-template">
          <PanelsTopLeft size={15} /> 当前模板 · {templateName}
        </p>
        <label className="engine-select">
          <Sparkles size={15} />
          <select
            aria-label="生成模式"
            value={mode}
            disabled={busy}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="agent">Agent 制作</option>
            <option value="direct">快速生成</option>
          </select>
        </label>
      </div>
      <details className="create-options" open={advancedOpen || undefined}>
        <summary>
          <SlidersHorizontal size={15} /> 文稿设置与图片
        </summary>
        <div className="actions">
          <label>
            文稿标题{" "}
            <input
              placeholder="由 AI 拟定"
              value={givenTitle}
              onChange={(e) => setGivenTitle(e.target.value)}
            />
          </label>
          <label>
            页数{" "}
            <input
              type="number"
              min={1}
              max={30}
              placeholder="自动"
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </label>
          <label>
            其他要求{" "}
            <input
              placeholder="受众、语言、语气、参考信息"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
          </label>
        </div>
        {materialsPanel}
      </details>
      {outlinePanel}
      <div className="library-heading">
        <h2>模板库</h2>
        <button
          type="button"
          className="master-library-open"
          onClick={openMasterAssets}
        >
          <PanelsTopLeft size={16} aria-hidden="true" /> 素材库
        </button>
      </div>
      <Templates
        key={templates.length}
        value={theme}
        choose={setTheme}
        personal={templates}
        upload={loaded && !busy && !reading ? uploadTemplate : null}
      />
    </div>
  );
}
