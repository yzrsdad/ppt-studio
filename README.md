# Slide Studio 演示工作室

在 Anna 工作台中把一句话、自然语言需求或已有正文生成可编辑演示。支持 AI 自定义主题、25 套内置模板、逐页编辑、AI 选区建议、演讲者备注以及 PowerPoint 和 Markdown 导出。

## 本地启动

使用 Node.js 22 或更新版本，安装 uv 和 Anna CLI。首次连接 staging 时运行设备授权命令。此工程使用已安装的 Anna CLI 0.1.70 参数。

```powershell
npm install -g @anna-ai/cli
anna-app login --host https://staging.anna.partners
npm ci
npm run build
anna-app validate --strict
npm run dev
```

开发工作台默认位于 http://localhost:5180/。模型使用 Anna 账号的默认模型并消耗该账号额度。项目使用 Anna APS，图片存为对象，项目状态由 APS KV 保存。创作 Skill 位于 `skills/ppt-author/SKILL.md`。服务调用自动加入演示设计师角色与下载的 Anthropic PPTX Skill 中的叙事和视觉设计规则。选“AI 自定义主题”时，模型先输出主题名、配色、视觉元素和逐页版式，再逐页生成可编辑内容。模板库含 16 套 SlideForge 原生 PowerPoint 模板和原有 9 套预设（含三个 Marp 官方主题适配）。首页支持按来源、用途、行业、风格和色系筛选。来源、版本和授权见 `vendor/presentation/README.md`。

## 首页操作

- 在演示需求中粘贴文字，或上传 PDF、DOCX、PPTX、TXT、MD、CSV 等资料。每次最多保留 8 份，单份 20 MB。PDF 读取可选中文本，图片和扫描页需要先 OCR。
- 选择横向 16:9 / 4:3 或纵向 9:16 / 3:4，可勾选先编辑大纲。手动创建从空白页进入编辑器。
- “导入已有 PPT”和个人模板支持 PPTX、POTX、严格 Open XML，以及在配有 PowerPoint 或 LibreOffice 的 Anna 转换环境中打开旧版 PPT、POT、PPS。读取可识别的页序、文字、版面和插图。复杂母版、嵌入对象、原有动画和受保护文件可能无法完整复现。
- 点击对象选中，拖动位置或拖右下角手柄调大小。双击文本框进入输入模式，按 Escape 返回对象选择。选中对象后可用 Delete 或右键删除。放映从当前页开始，可用方向键翻页或逐步播放动画。
- “上传个人 PPT 模板”支持 PPTX/POTX，提取标题框、配色与基础形状，用于新稿。保持原有文稿及其中内容私有。
- “语音输入”经麦克风录制后走 Anna 语音转写，结果填回编辑框。录音选项另有浏览器听写，取决于浏览器语音服务是否可用。Staging 的同步转写联调目前收到上游 `AUDIO_PROVIDER_ERROR`。录制、上传与回填使用模拟识别结果验证通过。

## 制作引擎和编辑器

模板库含 PPT Master 的七套版式，封面标题与副标题采用原始 SVG 的占位位置，导出为可编辑文字。编辑器从「插入 → 更多插入」打开图标和素材库。库内含原版版式、设计风格、整套模板、品牌预设、图标、图表、表格、音效、图片参考及技能源码。插入 SVG 素材时保留为独立图片，音效以媒体嵌入。生成时可按要求从实际素材 ID 中选择图标。用 `python scripts/import-ppt-master.py` 重新打包固定版本，并保留上游许可与第三方声明。

默认“Agent 制作”通过 Anna Agent 会话运行适配的 PPT Master 工作流。Strategist 先确定大纲、页面任务和设计约束。Executor 用同一会话逐页产出结构化数据。Checker 对版式、原生表格、图表与对象几何做校验，失败页可重试。需要简化操作时可选择“快速生成”。模型输出使用受约束的数据，渲染与可编辑 PPTX 导出使用同一套页面对象。柱状图及折线图包含嵌入工作簿。

编辑器左侧显示编号与内容缩略图，右键可复制、插入、删除或移动，中间按开始、插入、设计、排列和视图分组，右侧提供选区和修改预览。点击“在画布上框选”可拖出截图，App 只把截图和框内对应的可编辑字段提交给 Anna Agent。修改可在预览中选择应用、放弃，并支持撤销。如果选区包含整张插图，可使用“AI 修改选中图片”提交 Anna 图片编辑服务，预览后替换图片。当前 staging 的真实图片编辑测试已完成输入上传，但图片服务读取上传件返回 422。区域截图驱动的 Agent 文案修改已通过真实测试。

已接入页面创建、复制、排序、字体字号和字体颜色、加粗斜体下划线及文字对齐、文本框、矩圆三角形、图片与裁剪、表格与图表、页面背景、对象层级、编辑缩放、放映与备注。“插入”含基础形状、块箭头、流程图形、可编辑图示、AI 单页/封面、音视频、符号和线性公式文本、超链接及页脚。右侧“格式”包含文字和对象属性。“动画”含页面淡化、推进和擦除，以及标题、正文、主图和自由对象的出现、淡入和飞入。可调整播放顺序。PPTX 保留原生切换及进入动画。SmartArt 数据关系编辑、OMML 公式和 OLE 附件需要逐项扩展。批注保存在项目中，导出时附到讲者备注。

## 联调测试

测试使用已安装的桌面 Chrome 和正在运行的本地工作台。生成用例调用真实模型并在账号下创建示例项目。请依次运行，避免影响用例对同一示例的查找。

```powershell
node tests/staging.mjs
node tests/multipage.mjs
node tests/resume.mjs
node tests/assets.mjs
node tests/concurrent.mjs
node tests/selection.mjs
node tests/templates.mjs
node tests/generate-showcase.mjs
node tests/homepage.mjs
node tests/attachments.mjs
node tests/master-agent.mjs
node tests/editor-region.mjs
node tests/editor-picture.mjs
node tests/slide-thumbnails.mjs
node tests/ribbon-cleanup.mjs
node tests/powerpoint-ribbon.mjs
node tests/home-ribbon.mjs
```

导出测试文件在 `tests/output/`。目前运行于 staging 模型与本地 Anna 宿主，商店候选版、独立 Skill 上架和正式宿主验收另行完成。

## 许可证

本项目的原创代码采用 [MIT 许可证](LICENSE)。随附的第三方模板、图标、音效和其他素材适用各自的许可证及署名要求，见 [第三方来源与许可](vendor/presentation/README.md) 和相关素材包内的声明。
