import React from "react";
import {
  AudioLines,
  Film,
  Frame,
  ScanLine,
  GitFork,
  Link2,
  ListEnd,
  MessageSquarePlus,
  Network,
  Omega,
  Shapes,
  Sigma,
  Sparkles,
  Workflow,
  Ellipsis,
  Trash2,
} from "lucide-react";
import { RibbonButton, RibbonGroup, RibbonMenu } from "./RibbonControls";

export default function InsertExtras({ actions, disabled, mediaInput }) {
  const command = (Icon, label, action) => (
    <RibbonButton
      icon={Icon}
      label={label}
      action={action}
      disabled={disabled}
    />
  );
  return (
    <RibbonGroup label="其他内容">
      <RibbonMenu icon={Workflow} label="图示">
        <section aria-label="图示">
          {command(Workflow, "三步流程图", () => actions.diagram("flow"))}
          {command(Network, "组织结构图", () => actions.diagram("org"))}
          {command(GitFork, "思维导图", () => actions.diagram("mind"))}
        </section>
      </RibbonMenu>
      <RibbonMenu icon={Ellipsis} label="更多插入">
        <section aria-label="文字和页面">
          <h3>文字和页面</h3>
          {command(Link2, "插入超链接", actions.link)}
          {command(ListEnd, "页脚与页码", actions.footer)}
          {command(MessageSquarePlus, "添加批注", actions.comment)}
          {command(Sparkles, "插入艺术字", actions.wordArt)}
          {command(Shapes, "插入图标", () => actions.openMaster("icons"))}
          {command(Frame, "素材库", () => actions.openMaster("layouts"))}
          {command(Omega, "插入符号", actions.symbol)}
          {command(Sigma, "插入公式文本", actions.formula)}
        </section>
        <section aria-label="音视频和截图">
          <h3>音视频和截图</h3>
          {command(Film, "插入视频", () => mediaInput("video"))}
          {command(AudioLines, "插入音频", () => mediaInput("audio"))}
          {actions.hasMedia && command(Trash2, "移除媒体", actions.removeMedia)}
          {command(ScanLine, "截取当前幻灯片区域", actions.capture)}
          {actions.hasSnapshot &&
            command(Frame, "插入选区截图", actions.insertSnapshot)}
        </section>
        <section aria-label="AI 生成">
          <h3>AI 生成</h3>
          {command(Sparkles, "AI 生成封面", () => actions.generate("封面"))}
        </section>
      </RibbonMenu>
    </RibbonGroup>
  );
}
