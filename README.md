# react-prose-editor

[![npm version](https://img.shields.io/npm/v/react-prose-editor.svg)](https://www.npmjs.com/package/react-prose-editor)
[![npm downloads](https://img.shields.io/npm/dm/react-prose-editor.svg)](https://www.npmjs.com/package/react-prose-editor)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://opensource.org/licenses/MIT)

基于 [ProseMirror](https://prosemirror.net/) + [React](https://react.dev/) 19 的富文本编辑器组件库（**内置轻量 UI 组件与插件扩展机制**），支持标题、列表、引用、代码块、表格、图片、链接、对齐、行高、首行缩进、字号/字体、颜色/背景色、全屏、HTML 源码编辑，以及自定义 Schema 节点扩展。

- **在线 Demo 演示**：<http://blog.bambooh.ccwu.cc/richeditor/>（由 GitHub Pages 托管，`https://hongxxh.github.io/richeditor/` 亦会跳转至此）
- **npm 包地址**：<https://www.npmjs.com/package/react-prose-editor>
- **内核与文档跳转**：底层使用 ProseMirror，相关概念与本库 Props 映射、官方文档链接见下文 [ProseMirror 内核说明与官方文档链接](#prosemirror-内核说明与官方文档链接)。

## 特性

- 受控组件接口（`value` / `onChange`）+ `ref` 命令式 API
- 内置工具栏（轻量内置组件 + 内联 SVG 图标 + CSS Modules 样式，构建后为纯 CSS，消费方无需配置 Less）
- 双格式产物：ESM（`dist/index.mjs`）与 CommonJS（`dist/index.cjs`），附带完整 `.d.ts` 类型声明
- 支持通过 `customNodes` 扩展 ProseMirror `NodeSpec`，并支持通过 `insertNode` 插入 HTML / JSON / Node

## 本地开发、Demo 与构建

```bash
npm install            # 安装本地开发与 demo 依赖

npm run dev            # 启动交互式 demo 开发服务器（默认 http://localhost:5173）
npm run build:demo     # 构建静态 demo 到 demo-dist/（可用 npm run preview:demo 预览）
npm run deploy:demo    # 构建 demo 并发布到 origin 的 gh-pages 分支（用于 GitHub Pages 在线演示）
npm run typecheck      # TypeScript 类型检查（覆盖 src 与 demo）
npm run build          # 构建 npm 库产物到 dist/
npm pack               # 生成 .tgz 包（prepack 会自动先执行 npm run build）
```

### `dist/` 产物结构

| 文件 | 说明 |
| --- | --- |
| `dist/index.mjs` | ESM 入口（`import` 条件导出） |
| `dist/index.cjs` | CommonJS 入口（`require` 条件导出） |
| `dist/index.d.ts` + `dist/lib/*.d.ts` + `dist/ui/*.d.ts` | TypeScript 类型声明 |
| `dist/style.css` | 组件样式、内置轻量 UI 样式与 ProseMirror 排版样式（`.less` 已编译合并） |

## 安装与基本用法

直接从公共 npm 安装 [`react-prose-editor`](https://www.npmjs.com/package/react-prose-editor)：

```bash
npm install react-prose-editor
```

包内没有任何 `dependencies`（工具栏、弹窗、下拉、Toast 提示与 SVG 图标均已内置）。`npm@7+` 会自动安装它的 `peerDependencies`（`react` / `react-dom` 需 `>=19.0.0`，以及 11 个 `prosemirror-*` 包）；若使用 `pnpm` 请确保开启 `auto-install-peers=true`，或手动显式安装：

```bash
npm install react-prose-editor react react-dom \
  prosemirror-commands prosemirror-history prosemirror-keymap prosemirror-model \
  prosemirror-schema-basic prosemirror-schema-list prosemirror-state \
  prosemirror-tables prosemirror-transform prosemirror-view
```

> 关于 `prosemirror-*` 为什么要作为 peer 依赖而不是直接捆绑，以及各包职责、官方文档入口，详见下文 [ProseMirror 内核说明与官方文档链接](#prosemirror-内核说明与官方文档链接)。内置 UI 的全局样式类均带 `re-` 前缀与宿主页面样式隔离。

> 使用本地构建产物调试时，可执行 `npm pack` 后在业务项目中 `npm i ./react-prose-editor-0.1.0.tgz`，或使用 `file:../rich-editor` / `yalc`。

### 引入样式（必做）

构建产物不会自动注入 CSS。消费方需要在应用入口或组件文件中显式引入一次样式：

```tsx
import 'react-prose-editor/style.css';
```

> webpack 5 / Vite / Next.js 均支持从包 `exports` 解析 `./style.css`。若 webpack 4 不支持 `exports` 子路径，可直接引用文件路径 `react-prose-editor/dist/style.css`。

### ProseMirror 内核说明与官方文档链接

本编辑器不是自研文档模型，而是构建在 [ProseMirror](https://prosemirror.net/) 内核之上的 React 封装。ProseMirror 是由 ProseMirror 作者 Marijn Haverbeke 团队维护的模块化富文本编辑器框架（在 [GitHub 仓库](https://github.com/ProseMirror/prosemirror) 开源，各 `prosemirror-*` 子模块在该仓库的 `packages/` 目录下维护）。

**核心文档入口（建议收藏）：**

| 文档 | 链接 | 用途 |
| --- | --- | --- |
| 官网首页 | <https://prosemirror.net/> | 在线 demo、示例（Example Editor / Dino 等）与生态入口 |
| 官方指南（Guide） | <https://prosemirror.net/docs/guide/> | 理解 Schema、文档树、Transaction、Plugin、DOM 序列化的必读教程 |
| 完整 API 参考（Reference） | <https://prosemirror.net/docs/ref/> | 查每个包的确切类型与方法签名 |
| `prosemirror-state` | <https://prosemirror.net/docs/ref/#state> | `EditorState`、`Plugin`、`Transaction`、选区 `TextSelection` |
| `prosemirror-view` | <https://prosemirror.net/docs/ref/#view> | `EditorView`、`EditorProps`（`handleKeyDown`、`handlePaste` 等钩子）、`NodeView` |
| `prosemirror-model` | <https://prosemirror.net/docs/ref/#model> | `Schema`、`NodeSpec`、`MarkSpec`、`Node`、`Fragment`、`Slice` |

**与本库 API 的对应关系（去哪写原生 ProseMirror 代码）：**

| 本库入口 / 参数 | 对应 ProseMirror 类型与官方文档 | 说明 |
| --- | --- | --- |
| `customNodes` / `extensions[].nodes` | [`NodeSpec`](https://prosemirror.net/docs/ref/#model.NodeSpec) | 用 `parseDOM` / `toDOM` 定义 HTML 与 PM 节点互转，用 `attrs`、`group`、`atom` 等约束结构 |
| `customMarks` / `extensions[].marks` | [`MarkSpec`](https://prosemirror.net/docs/ref/#model.MarkSpec) | 行内样式/标注（如链接、自定义批注 mark）的定义 |
| `plugins` / `extensions[].plugins` | [`Plugin`](https://prosemirror.net/docs/ref/#state.Plugin) | 行为扩展：`props.handleKeyDown`（拦截按键）、`props.handlePaste`（拦截粘贴）、`filterTransaction`（拦截事务）、`appendTransaction`、`view`（插件视图生命周期） |
| `extensions[].plugins` 中的 `props.nodeViews` | [`NodeView`](https://prosemirror.net/docs/ref/#view.NodeView) | 自定义节点 DOM 外观与交互（公式渲染、链接卡片即由此实现） |
| `onClick(view)` / `editFormula({ ... })` / `RichExtensionContext.view` | [`EditorView`](https://prosemirror.net/docs/ref/#view.EditorView) | 拿到原生视图实例后可直接 `view.dispatch(view.state.tr...)` 修改文档，通过 [`view.state.tr`](https://prosemirror.net/docs/ref/#state.EditorState.tr) 构造事务 |
| `insertNodeCommand` 等内置命令 | [`Command`](https://prosemirror.net/docs/ref/#state.Command) | `(state, dispatch?) => boolean` 标准命令签名，与 `prosemirror-commands` 命令互通 |

**`peerDependencies` 中的 11 个 ProseMirror 包各自负责什么：**

| 包名（点击跳转 npm） | 职责 |
| --- | --- |
| [`prosemirror-model`](https://www.npmjs.com/package/prosemirror-model) | 文档 Schema、节点树、HTML 解析与序列化（最核心，其他包共享它的类型） |
| [`prosemirror-state`](https://www.npmjs.com/package/prosemirror-state) | 编辑器状态、选区、事务 `tr`、插件状态机 `Plugin` |
| [`prosemirror-view`](https://www.npmjs.com/package/prosemirror-view) | 把文档渲染成 DOM、处理 DOM 事件映射回事务、NodeView |
| [`prosemirror-transform`](https://www.npmjs.com/package/prosemirror-transform) | 事务步骤 `Step` / `Transform`（替换、删除、设属性等底层变换） |
| [`prosemirror-commands`](https://www.npmjs.com/package/prosemirror-commands) | 基础编辑命令（加粗、切换块类型、lift/sink 等） |
| [`prosemirror-keymap`](https://www.npmjs.com/package/prosemirror-keymap) | 键盘快捷键绑定插件 |
| [`prosemirror-history`](https://www.npmjs.com/package/prosemirror-history) | 撤销 / 重做（`undo`、`redo` 与 history 插件） |
| [`prosemirror-schema-basic`](https://www.npmjs.com/package/prosemirror-schema-basic) | 基础节点与 Mark（段落、标题、引用、粗斜体、链接等默认来源） |
| [`prosemirror-schema-list`](https://www.npmjs.com/package/prosemirror-schema-list) | 有序 / 无序列表节点定义与列表命令（`wrapInList`、`liftList` 等） |
| [`prosemirror-tables`](https://www.npmjs.com/package/prosemirror-tables) | 表格 Schema、`tableEditing` 插件与行列增删命令 |

**为什么 `prosemirror-*` 不直接打包进 `dist`，而是作为 `peerDependencies` + external？**

因为 ProseMirror 大量依赖「同一个类 / 同一个 `PluginKey` 实例」的身份判断（如 `instanceof Node`、`state[plugin.key]`）。如果把 `prosemirror-model` 打进本包，而你的业务代码（或自定义插件）从 npm 又装了另一份 `prosemirror-model`，就会出现「明明传入了合法 Node 却报 `instanceof` 失败 / 插件状态取不到」的诡异问题。让它们全部解析到业务项目里**唯一的一份实例**，是 ProseMirror 插件生态的标准做法。

> **排障小技巧**：如果你的自定义 `plugins` 报 `state[plugin.key] is undefined` 或类型不兼容，先在业务项目根目录跑 `npm ls prosemirror-model prosemirror-state prosemirror-view`——若打印出多个版本分支（未全部显示 `deduped`），用包管理器的 overrides / resolutions 把它们对齐到同一版本即可。

### 受控 + ref 示例

```tsx
import React, { useRef, useState } from 'react';
import RichEditor, { RichEditorHandle } from 'react-prose-editor';
import 'react-prose-editor/style.css';

export default function Demo() {
  const editorRef = useRef<RichEditorHandle>(null);
  const [html, setHtml] = useState('<p>初始内容</p>');

  return (
    <RichEditor
      ref={editorRef}
      value={html}
      onChange={setHtml}
      placeholder="请输入正文…"
      height={360}
      uploadImage={async (file) => {
        const form = new FormData();
        form.append('file', file);
        const res = await fetch('/api/upload', { method: 'POST', body: form }).then((r) => r.json());
        return res.url as string; // 返回图片 URL 后由编辑器自动插入
      }}
    />
  );
}
```

支持 CommonJS 与命名导入：

```js
const { RichEditor, htmlToDoc, docToHtml } = require('react-prose-editor');
// 或
import { RichEditor, htmlToDoc, docToHtml } from 'react-prose-editor';
```

---

## API 说明

### 导出总览

```ts
export { default, RichEditor } from './lib/RichEditor';
export type { RichEditorProps, RichEditorHandle, InsertNodeInput } from './lib/RichEditor';
export type {
  ToolbarConfig, ToolbarCustomItem, ToolbarItem, ToolbarKey,
  ToolbarInsertNodeItem, ToolbarAttrField, ToolbarAttrFieldOption,
  BeforeCommandFn, BeforeApplySourceFn,
} from './lib/Toolbar';
export { DEFAULT_TOOLBAR_ITEMS } from './lib/Toolbar';
export type {
  ImageUploadObject, ImageUploadResult, UploadImageFn,
  VideoUploadObject, VideoUploadResult, UploadVideoFn,
} from './lib/upload';
export { isImageFile, isVideoFile } from './lib/upload';
export type { ProseMirrorPlugin } from './lib/RichEditor';
export { richSchema, createRichSchema } from './lib/schema';
export type { NodeSpec } from 'prosemirror-model';
export { htmlToDoc, docToHtml, normalizeUrl } from './lib/html';
export { insertNode as insertNodeCommand, insertVideo } from './lib/commands';
export type { RichExtension, RichExtensionContext } from './lib/extension';
export { defineExtension } from './lib/extension';
export { message } from './ui'; // 内置轻量全局提示，可直接用于插件与业务回调
export type { MarkSpec } from 'prosemirror-model';
export { createFormulaExtension, insertFormula } from './lib/formulaExtension';
export type {
  FormulaExtensionOptions, FormulaEditHandler, FormulaEditRequest,
  RenderFormulaHtmlFn, RenderFormulaIntoFn,
} from './lib/formulaExtension';
export { createMarkdownExtension, looksLikeMarkdown } from './lib/markdownExtension';
export type { MarkdownExtensionOptions } from './lib/markdownExtension';
export { createMentionExtension, insertMention, findActiveTrigger } from './lib/mentionExtension';
export type { MentionExtensionOptions, MentionItem } from './lib/mentionExtension';
export { createLinkCardExtension, insertLinkCard } from './lib/linkCardExtension';
export type { LinkCardExtensionOptions, LinkCardMeta } from './lib/linkCardExtension';
```

### `<RichEditor />` Props

组件为 `forwardRef<RichEditorHandle, RichEditorProps>`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `string` | - | 受控 HTML 字符串。仅当传入值与编辑器内部已同步的 HTML 不一致时才替换文档（不会触发 `onChange`）。不传则为非受控初始值之外的纯内部状态 |
| `onChange` | `(html: string) => void` | - | 文档变更（transaction `docChanged`）时回调，参数为序列化后的 HTML 字符串 |
| `placeholder` | `string` | `'请输入内容…'` | 文档为空且非只读时显示的占位文案 |
| `height` | `number \| string` | `320` | 编辑内容区的最小高度 `minHeight`（数字自动转 `px`，也可传 `'20rem'` 等 CSS 值）；全屏时忽略 |
| `readOnly` | `boolean` | `false` | 只读模式：设置 `editable: false` 并禁用工具栏按钮，同时隐藏 placeholder |
| `uploadImage` | `UploadImageFn` | - | 图片上传函数接口：接收 `File`，返回 URL 字符串或 `{ url, alt? }`（同步值或 `Promise` 均可）。支持工具栏本地上传、直接粘贴截图/图片文件、拖拽图片文件到编辑器三种触发方式。详见「图片上传函数接口」 |
| `uploadVideo` | `UploadVideoFn` | - | 视频上传函数接口：接收 `File`，返回 URL 字符串或 `{ url, poster?, width? }`（同步值或 `Promise` 均可）。支持工具栏本地上传、粘贴视频文件、拖拽视频文件三种方式。详见「视频插入与上传」 |
| `className` | `string` | - | 追加到最外层容器上的自定义 class，便于覆盖尺寸或主题样式 |
| `customNodes` | `Record<string, NodeSpec>` | - | 追加到默认 schema 上的自定义节点定义（`NodeSpec` 见 [ProseMirror 内核说明](#prosemirror-内核说明与官方文档链接)）。注意：引用变化会按当前 schema 重建 `EditorView`（请用 `useMemo` 保持引用稳定；也可用 `extensions` 统一组合） |
| `customMarks` | `Record<string, MarkSpec>` | - | 追加到默认 schema 上的自定义 Mark 定义（`MarkSpec` 见 [ProseMirror 内核说明](#prosemirror-内核说明与官方文档链接)；与 `extensions[].marks` 合并，同名时 `customMarks` 优先）。同样建议 `useMemo` 固定引用 |
| `toolbar` | `boolean \| ToolbarConfig` | `true` | 工具栏配置：`false` 隐藏整个工具栏；对象支持 `visible`、`items`、`exclude`、`className`，详见下文「工具栏配置」 |
| `plugins` | `ProseMirrorPlugin[] \| ((defaultPlugins: ProseMirrorPlugin[]) => ProseMirrorPlugin[])` | - | 扩展/劫持编辑器底层行为（`filterTransaction`、`appendTransaction`、`props.handleKeyDown` 等）。数组形式追加在默认插件**之前**（优先生效），函数形式可拿到默认数组自行组合。请用 `useMemo` 固定引用，详见「编辑与操作拦截扩展」 |
| `transformPastedHTML` | `(html: string) => string` | - | 粘贴 HTML 解析前清洗/改写（对应 PM `transformPastedHTML`），如去除行内样式、白名单过滤标签属性 |
| `transformPastedText` | `(text: string, plain: boolean) => string` | - | 粘贴纯文本解析前清洗/改写（对应 PM `transformPastedText`），如敏感词替换；`plain` 表示本次粘贴是否按纯文本处理 |
| `beforeApplySource` | `BeforeApplySourceFn` | - | 工具栏「HTML 源码」弹窗点击「应用」前调用：返回 `false` 拒绝并保留弹窗；返回字符串则用改写后的 HTML 替换全文；不返回（`void`）则按原文本正常应用 |
| `beforeCommand` | `BeforeCommandFn` | - | 工具栏内置 PM 命令执行前调用，返回 `false` 拦截本次命令（弹窗保持打开、不发通用提示）。适用于禁用按钮的细粒度条件控制、操作审计等 |
| `extensions` | `RichExtension[]` | - | 统一功能插件包列表（内置 `createFormulaExtension`、`createMarkdownExtension`、`createMentionExtension`、`createLinkCardExtension` 或 `defineExtension` 自定义扩展），聚合 `nodes` / `marks` / `plugins` / `toolbarItems` / `renderOverlay` / `setup`。详见「插件包扩展：统一插件开发范式与内置插件包」 |

工具栏内置功能（默认 28 项）：段落/1-6 级标题、字号、字体、粗体/斜体/下划线/删除线、文字颜色/背景色、行高、列表（含列表缩进）、链接、图片（URL + 本地上传）、视频（URL/封面 + 本地上传）、对齐（左/中/右/两端）、引用、代码块、表格（插入与行列增删/删表）、首行缩进、分割线、HTML 源码查看与修改、全屏切换、清除格式、撤销/重做。

### 工具栏配置（`toolbar`）

`toolbar` 支持布尔值或配置对象：

```tsx
<RichEditor toolbar={false} />                           // 隐藏工具栏（纯文本展示区）
<RichEditor toolbar={{ visible: false }} />               // 等价于 toolbar={false}
<RichEditor toolbar={{ exclude: ['table', 'image'] }} />  // 保持默认布局，仅隐藏指定按钮
<RichEditor toolbar={{ items: ['undo', 'redo', 'divider', 'bold', 'italic'] }} /> // 自定义显示项与顺序
```

#### `ToolbarConfig`

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `visible` | `boolean` | `true` | 是否渲染工具栏。设为 `false` 时完全卸载工具栏 DOM（内容区高度不受影响） |
| `items` | `ToolbarItem[]` | `DEFAULT_TOOLBAR_ITEMS` | 要显示的按钮数组，**同时决定排列顺序**；可混入内置 `ToolbarKey`、`'divider'` 或 `'|'` 分隔线、自定义按钮 `ToolbarCustomItem` 以及插入节点按钮 `ToolbarInsertNodeItem`。传入 `[]` 会渲染空工具栏条（如需不显示请用 `visible: false` 或 `toolbar={false}`） |
| `exclude` | `string[]` | - | 从当前列表（`items` 或默认列表）中排除指定按钮，支持内置 `ToolbarKey` 或自定义/插入按钮的 `item.key`；排除后残留的**首尾分隔线与连续重复分隔线会自动清理** |
| `className` | `string` | - | 追加到工具栏容器（`.toolbar` 网格容器）上的自定义 class |

`items` 数组元素类型（`ToolbarItem`）：

```ts
type ToolbarItem =
  | ToolbarKey                 // 内置按钮 key
  | 'divider' | '|'            // 分隔线
  | ToolbarCustomItem          // 普通自定义按钮（完全自定义 onClick）
  | ToolbarInsertNodeItem;     // 声明式「插入自定义节点」按钮（支持属性弹窗与默认属性）
```

#### `ToolbarCustomItem`（自定义按钮）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `kind` | `'button'` | 可选标识，默认普通按钮 |
| `key` | `string` | 自定义标识（React key 与 `exclude` 匹配用） |
| `title` | `string` | 鼠标悬停提示文案（tooltip / `aria-label`） |
| `icon` | `React.ReactNode` | 按钮图标，可传任意内联 SVG、emoji 或业务图标组件 |
| `className` | `string` | 可选附加 class |
| `disabled` | `boolean` | 可选禁用；编辑器只读（`readOnly`）时自定义按钮也会自动禁用 |
| `onClick` | `(view: EditorView) => void` | 点击回调，参数为 ProseMirror `EditorView` 实例；执行完毕后组件会自动 `view.focus()`。可直接 `view.dispatch(view.state.tr...)` 操作文档 |

#### 内置按钮 `ToolbarKey` 一览（`DEFAULT_TOOLBAR_ITEMS` 默认顺序）

| 分组 | `ToolbarKey` → 按钮 |
| --- | --- |
| 标题与字体 | `heading`（标题）、`fontSize`（字号）、`fontFamily`（字体） |
| 行内样式 | `bold`（粗体）、`italic`（斜体）、`underline`（下划线）、`strike`（删除线）、`textColor`（文字颜色）、`bgColor`（背景色）、`clearFormat`（清除格式） |
| 段落与列表 | `lineHeight`（行高）、`orderedList`（有序列表）、`bulletList`（无序列表）、`align`（对齐方式）、`listIndent`（列表缩进）、`paragraphIndent`（段落缩进） |
| 插入与块级 | `link`（插入链接）、`unlink`（取消链接）、`image`（插入图片）、`video`（插入视频）、`blockquote`（引用）、`codeBlock`（代码块）、`table`（表格）、`hr`（分割线） |
| 视图与历史 | `source`（HTML 源码）、`fullscreen`（全屏/退出全屏）、`undo`（撤销）、`redo`（重做） |

> 提示：默认顺序中按钮并非按表格分组顺序排列，完整精确顺序以导出的 `DEFAULT_TOOLBAR_ITEMS` 常量为准（见下例）。

#### 配置示例

```tsx
import { useMemo } from 'react';
import RichEditor, {
  DEFAULT_TOOLBAR_ITEMS,
  ToolbarConfig,
  ToolbarKey,
} from 'react-prose-editor';
import 'react-prose-editor/style.css';

// 1. 排除少量按钮（保留默认顺序）：DEFAULT_TOOLBAR_ITEMS 也可用于二次派生
const excludeKeys: ToolbarKey[] = ['codeBlock', 'table'];
const partialToolbar: ToolbarConfig = {
  exclude: excludeKeys,
};

// 2. 基于默认顺序排序/派生，避免手写全部 key
const noUndoAtEnd: ToolbarConfig = {
  items: [
    'undo',
    'redo',
    '|',
    ...DEFAULT_TOOLBAR_ITEMS.filter((k) => k !== 'undo' && k !== 'redo'),
  ],
};

// 3. 分组 + 自定义按钮（例如一键插入签名）
const customToolbar: ToolbarConfig = {
  items: [
    'heading', 'fontSize', '|',
    'bold', 'italic', 'underline', 'textColor', '|',
    'orderedList', 'bulletList', 'link', 'image', '|',
    'undo', 'redo',
    {
      key: 'signature',
      title: '插入签名',
      icon: <span>S</span>,
      onClick: (view) => {
        const { schema, tr } = view.state;
        view.dispatch(
          tr.replaceSelectionWith(
            schema.nodes.paragraph.create(null, schema.text('—— 产品部'))
          )
        );
      },
    },
  ],
};
```

#### `ToolbarInsertNodeItem`（声明式插入自定义节点按钮，支持属性定义）

用于「**新增一个工具栏按钮 → 点击插入一种自定义节点 → 节点的属性可配置/可弹窗填写**」的场景，无需自己在 `onClick` 里拼事务。节点本身（含 `attrs`、`parseDOM`、`toDOM`）仍通过 `customNodes` 定义，按钮与节点的关联通过 `nodeType` 指定。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `kind` | `'insertNode'` | **必填**，固定值，用于区分普通自定义按钮 |
| `key` | `string` | **必填**，按钮唯一标识（也可被 `exclude` 排除） |
| `title` | `string` | **必填**，按钮 tooltip / 属性弹窗标题 |
| `nodeType` | `string` | **必填**，要插入的节点类型名（必须与 `customNodes` 的 key 或内置节点名一致；未注册时会提示错误且不插入） |
| `attrs` | `Record<string, unknown>` | 可选，节点的固定/默认属性。未配置 `fields` 时直接作为节点属性插入；配置了 `fields` 时作为表单默认值（表单提交值覆盖同名项） |
| `content` | `string \| Record<string, unknown>[]` | 可选，节点初始子内容：HTML 字符串（按当前 schema 解析）或 PM JSON 子节点数组。**不传时**：叶子节点直接插入；容器节点（如 `content: 'block+'`）会自动按 schema 补全默认空子节点（如 `<p></p>`），插入后光标自动定位到新节点内 |
| `fields` | `ToolbarAttrField[]` | 可选，属性表单字段。**配置后点击弹出属性编辑弹窗**（确定后插入）；**不配置则点击一键直接插入** |
| `icon` | `React.ReactNode` | 可选按钮图标，不传默认显示 `+` 图标 |
| `className` / `disabled` | `string` / `boolean` | 可选样式与禁用（编辑器只读时也会自动禁用） |

`ToolbarAttrField`（属性表单字段）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | **必填**，对应 `NodeSpec.attrs` 中的属性名 |
| `label` | `string` | **必填**，弹窗中显示的表单项名称 |
| `type` | `'text' \| 'textarea' \| 'number' \| 'select'` | 输入控件类型，默认 `'text'` |
| `defaultValue` | `string \| number` | 表单初始默认值（优先级高于 `attrs` 中的同名值） |
| `placeholder` | `string` | 输入占位提示 |
| `options` | `Array<{ label: string; value: string \| number }>` | `type: 'select'` 时的下拉选项 |

**完整示例（自定义属性节点 + 表单弹窗按钮 + 一键插入按钮）**：

```tsx
import { useMemo } from 'react';
import RichEditor, { NodeSpec, RichEditorProps } from 'react-prose-editor';
import 'react-prose-editor/style.css';
// 对应业务样式：.my-badge { display:inline-block; padding:0 6px; border-radius:3px; color:#fff; background:#1890ff; }

// 1. 定义带自定义属性的节点（行内标签节点）
const badgeNodeSpec: NodeSpec = {
  group: 'inline',
  inline: true,
  atom: true,
  attrs: {
    text: { default: '标签' },
    tone: { default: 'blue' },
  },
  parseDOM: [
    {
      tag: 'span[data-badge-tone]',
      getAttrs: (dom) => ({
        text: (dom as HTMLElement).textContent || '',
        tone: (dom as HTMLElement).getAttribute('data-badge-tone') || 'blue',
      }),
    },
  ],
  toDOM: (node) => [
    'span',
    { 'data-badge-tone': String(node.attrs.tone), class: 'my-badge' },
    String(node.attrs.text),
  ],
};

export default function Demo() {
  const customNodes: RichEditorProps['customNodes'] = useMemo(
    () => ({ badge: badgeNodeSpec }),
    []
  );

  return (
    <RichEditor
      customNodes={customNodes}
      toolbar={{
        items: [
          'heading', 'bold', 'italic', '|', 'undo', 'redo', '|',
          // 按钮 A：点击弹窗填写 text 与 tone，确认后插入带属性的节点
          {
            kind: 'insertNode',
            key: 'insertBadge',
            nodeType: 'badge',
            title: '插入标签',
            attrs: { text: '重点', tone: 'blue' },
            fields: [
              { name: 'text', label: '文字', type: 'text', placeholder: '标签文字' },
              {
                name: 'tone',
                label: '颜色',
                type: 'select',
                options: [
                  { label: '蓝色', value: 'blue' },
                  { label: '橙色', value: 'orange' },
                ],
              },
            ],
          },
          // 按钮 B：不弹窗，固定属性一键插入
          {
            kind: 'insertNode',
            key: 'quickOrangeBadge',
            nodeType: 'badge',
            title: '快速插入橙色标签',
            attrs: { text: '热门', tone: 'orange' },
          },
        ],
      }}
    />
  );
}
```

> - 属性值最终会传给节点 `attrs` 并交给你的 `NodeSpec.toDOM` 输出为 HTML 属性；如果自定义属性直接拼进 DOM 文本或 HTML 字符串，请在你的 `toDOM` 里做好转义。
> - 若需要比内置表单更复杂的交互（如选色器、远程搜索选择器、多步弹窗），仍可使用 `ToolbarCustomItem` 的 `onClick(view)` 配合自己的弹窗组件，通过 `ref.insertNode` 或 `view.dispatch` 完成插入。

> 注意：
> - `toolbar` 配置只影响工具栏渲染，**不会重建 `EditorView`**，与 `customNodes` 不同，频繁切换不会造成光标丢失。
> - 全屏状态由组件内部维护，如果通过 `items` / `exclude` 隐藏了 `fullscreen` 按钮且已进入全屏，界面上将没有退出全屏的入口；若不希望用户进入全屏，建议直接排除或省略 `fullscreen`。

### 图片上传函数接口（`uploadImage`）

只要传入一个 `uploadImage` 函数，工具栏本地上传、**直接粘贴截图/剪贴板图片文件**、**拖拽图片文件进编辑器**都会自动调用该函数上传并插入图片：

```ts
interface ImageUploadObject {
  url: string;
  alt?: string;
}

type ImageUploadResult = string | ImageUploadObject;

type UploadImageFn = (file: File) => ImageUploadResult | Promise<ImageUploadResult>;
```

| 类型/工具导出 | 说明 |
| --- | --- |
| `UploadImageFn` | `uploadImage` 的函数类型，业务封装上传方法时可直接标注 |
| `ImageUploadResult` / `ImageUploadObject` | 支持的返回值类型（URL 字符串或 `{ url, alt? }`） |
| `isImageFile` | `(file: File) => boolean`：判断文件是否为图片（按 MIME `image/*` 或常见图片扩展名判断） |

支持的返回形式：

- 同步字符串：`return 'https://cdn.example.com/a.png';`
- 异步字符串：`return Promise.resolve('https://cdn.example.com/a.png');` 或 `async` 函数返回字符串
- 同步/异步对象：`return { url: 'https://cdn.example.com/a.png', alt: file.name };`（`alt` 不传时默认使用文件名 `file.name`）

#### 使用示例

```tsx
import RichEditor, { UploadImageFn } from 'react-prose-editor';
import 'react-prose-editor/style.css';

// 示例 1：fetch 上传到后端
const uploadImageByFetch: UploadImageFn = async (file) => {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch('/api/upload/image', { method: 'POST', body: form });
  if (!res.ok) throw new Error('upload failed'); // throw 会触发内置「图片上传失败」提示
  const data = await res.json();
  return { url: data.url, alt: file.name }; // 或 return data.url;
};

// 示例 2：封装第三方图床 / OSS 上传 SDK
const uploadToOss: UploadImageFn = async (file) => {
  const client = getOssClient();
  const key = `editor/${Date.now()}-${file.name}`;
  await client.put(key, file);
  return `https://your-cdn-domain.com/${key}`;
};

<RichEditor uploadImage={uploadImageByFetch} />;
```

#### 上传行为说明

- **触发位置**：
  - 工具栏图片按钮 → 弹窗切换到「本地上传」选择文件：成功后自动插入并关闭弹窗；
  - 在编辑区**粘贴**剪贴板中的图片文件/截图（不是网页上的 `<img>` HTML）：拦截默认粘贴并调用上传；
  - **拖拽**图片文件到编辑区：图片插入到鼠标拖放位置附近（非图片文件不拦截）。
- **加载与错误提示**：上传期间显示全局 `message.loading('图片上传中…')`，完成后关闭；`uploadImage` reject / 抛错时提示 `图片上传失败`，返回空 URL 或非法协议 URL 时提示 `图片上传返回结果无效`；单个文件失败不影响同一批次其余图片的上传。
- **安全过滤**：返回的 URL 会经过 `normalizeUrl(url, true)` 过滤，`javascript:`、`vbscript:` 协议会被拒绝；`http(s):`、`blob:`、`data:`（本地模拟）均可使用。
- **只读与未配置**：
  - `readOnly` 模式下粘贴/拖拽图片不会触发上传；
  - 未传 `uploadImage` 时拖拽/粘贴图片会提示「当前编辑器未配置图片上传方法」，并阻止浏览器直接打开拖入的图片文件。
- 若只想隐藏工具栏图片按钮但仍允许粘贴上传，配合 `toolbar={{ exclude: ['image'] }}` 即可。

### 视频插入与上传（`uploadVideo`）

编辑器内置了块级 `video` 节点（默认位于图片按钮旁的「插入视频」按钮，key 为 `video`）。支持三种插入方式，并可通过 `uploadVideo` 自定义上传函数：

#### 1. 工具栏「插入视频」弹窗

点击工具栏摄像机图标打开弹窗，包含两个 Tab：

- **网络视频**：直接填写视频 URL（必填）与封面图 URL `poster`（可选）插入；
- **本地上传**：选择本地视频文件，调用 `uploadVideo(file)` 上传，成功后自动插入并关闭弹窗。若未配置 `uploadVideo`，Tab 内会给出提示，需改用网络视频 URL 或传入 `uploadVideo`。

#### 2. 粘贴与拖拽视频文件

只要传入了 `uploadVideo` 函数，在编辑区**粘贴视频文件**或**拖拽视频文件进编辑器**（插入到鼠标落点附近）会自动调用该函数上传并插入 `<video controls>` 标签。只读模式下不触发；未配置 `uploadVideo` 时会提示「当前编辑器未配置视频上传方法」并阻止浏览器直接打开文件。同一批次里图片和视频混在一起时，会先插入图片再插入视频。

#### 3. 自定义上传函数接口（`UploadVideoFn`）

```ts
interface VideoUploadObject {
  url: string;
  poster?: string;             // 封面图 URL（可选）
  width?: number | string;     // 播放宽度，如 640 或 '560px'（可选）
}

type VideoUploadResult = string | VideoUploadObject;

type UploadVideoFn = (file: File) => VideoUploadResult | Promise<VideoUploadResult>;
```

使用示例：

```tsx
import RichEditor, { UploadVideoFn } from 'react-prose-editor';
import 'react-prose-editor/style.css';

const uploadVideo: UploadVideoFn = async (file) => {
  const form = new FormData();
  form.append('file', file);
  // 对接自有后端上传接口（例如返回 { videoUrl, coverUrl } 的接口）
  const res = await fetch('/api/upload/video', { method: 'POST', body: form });
  if (!res.ok) throw new Error('upload failed');
  const data = await res.json();
  return {
    url: data.videoUrl as string,
    poster: data.coverUrl as string | undefined,
    width: 640,
  };
};

<RichEditor uploadImage={uploadImageByFetch} uploadVideo={uploadVideo} />;
```

相关类型与工具导出：`UploadVideoFn`、`VideoUploadResult`、`VideoUploadObject`、`isVideoFile(file)`（MIME `video/*` 或 `mp4/webm/ogg/mov/m4v` 等扩展名判断），以及 ProseMirror 命令 `insertVideo(src, { poster?, width? })`。

#### 视频 Schema、HTML 往返与安全规则

- 序列化输出标准 HTML：`<video src="..." poster="..." controls="controls" width="..."></video>`（未设置的可选属性不输出）。
- 导入 HTML 支持 `<video src="...">` 和常见的 `<video controls><source src="..." type="video/mp4"></video>` 结构，也支持设置 `value` 初始 HTML 或 `ref.insertNode('<video src="..."></video>')`。
- **URL 安全过滤**：`src` 经 `normalizeUrl(src)` 处理——允许 `http(s):`、`blob:` 等，拒绝 `javascript:`、`vbscript:` 以及 `data:` 协议（`data:` 视频体积大，默认禁止，请上传后返回 URL 或使用 `blob:`）；`poster` 封面图允许 `data:` 图片。
- **播放格式提示**：`<video>` 的可播放编码取决于浏览器内核。推荐 MP4（H.264）或 WebM；QuickTime `.mov`、AVI 等封装格式在部分浏览器里可能只插入节点但无法解码播放。
- 若希望隐藏工具栏视频按钮但保留拖拽/粘贴上传，使用 `toolbar={{ exclude: ['video'] }}`。
- 插入视频后组件会在视频后方自动跟一个空段落并将光标置于段内（不会把视频留在选中态），方便连续插入多个视频或紧接着输入正文；`insertVideo` 命令同理。

### 编辑与操作拦截扩展（`plugins` 与 Hooks）

不依赖全局 DOM 事件或 `onChange` 回写，所有拦截都基于 ProseMirror / 编辑器标准扩展点实现，互不冲突且不会破坏光标同步。

| 拦截层 | 对应 Prop | 典型场景 |
| --- | --- | --- |
| 事务与按键层（最强，覆盖键盘、粘贴、命令、拖拽等所有入口） | `plugins` | 字数上限、禁删区域保护、快捷键劫持、自定义 schema 插件 |
| 剪贴板解析前清洗 | `transformPastedHTML` / `transformPastedText` | 清除外部网页的行内样式/class、粘贴敏感词过滤 |
| HTML 源码弹窗 | `beforeApplySource` | 源码安全校验（如禁 `<script>`）、保存前规范化 HTML、违规时保留弹窗让用户继续修改 |
| 工具栏内置命令 | `beforeCommand` | 特定状态下禁用某些按钮功能（如锁定文档结构时禁止清除格式/撤销）、按按钮维度拦截 |

相关导出类型：

- `ProseMirrorPlugin`：即 `prosemirror-state` 的 `Plugin` 类型别名（也可直接从 `prosemirror-state` 导入 `Plugin` 泛型类）。
- `BeforeCommandFn`：`(key: ToolbarKey, command: Command) => boolean | void`；返回 `false` 拦截，其余值（含 `true`/`undefined`/`void`）放行。
- `BeforeApplySourceFn`：`(html: string) => string | false | void`。返回 `false` 时组件**不会**弹通用错误提示，也不关闭弹窗，方便调用方自己用 `message.error` 给出具体原因；返回字符串则替换为改写后的 HTML 应用（替换全文操作正常进入撤销栈）；不返回（`void`）则按原文本应用。

#### 1. `plugins`：ProseMirror 原生插件扩展与拦截

默认插件顺序为 `[history(), keymap(editorKeymap), tableEditing(), keymap(baseKeymap)]`：

- **数组形式**：`plugins={[myPlugin]}` 等价于 `[myPlugin, ...defaults]`。由于 `filterTransaction` 与 `props.handleKeyDown` 均按插件数组顺序执行并在返回 `true`/`false` 短路时生效，自定义插件排在前面对应优先拦截内置快捷键和默认行为。
- **函数形式**：`plugins={(defaults) => [...]}` 拿到默认插件数组后返回完整列表（可过滤或重排默认插件）。
- **引用稳定与撤销栈代价**：请用 `useMemo` 固定 `plugins`（及其依赖的数组元素）引用。引用变化时组件**不会**重建 `EditorView` DOM（光标与选区保留），但会用新插件列表重新 `EditorState.create` 并更新状态——这会重置插件内部状态（**包括 `prosemirror-history` 撤销/重做栈**）。若需频繁开关拦截且不想丢撤销栈，建议只创建一次插件，在插件闭包里读取 `ref.current` 保存的开关状态。

```tsx
import { useMemo, useRef } from 'react';
import { Plugin } from 'prosemirror-state';
import RichEditor, { message, ProseMirrorPlugin } from 'react-prose-editor';
import 'react-prose-editor/style.css';

// 字数上限：过滤掉让文本长度超限的事务
function createMaxLengthPlugin(maxChars: number): ProseMirrorPlugin {
  return new Plugin({
    filterTransaction(tr, state) {
      if (!tr.docChanged) return true;
      const oldLen = state.doc.textContent.length;
      const newLen = tr.doc.textContent.length;
      if (newLen > maxChars && newLen > oldLen) {
        message.warning(`最多输入 ${maxChars} 个字`);
        return false;
      }
      return true;
    },
  });
}

// 禁删区域保护：用 StepMap 检测删除/替换区间是否与受保护节点相交（排除 oldEnd === oldStart 的纯插入）
function createProtectedHeadingPlugin(): ProseMirrorPlugin {
  return new Plugin({
    filterTransaction(tr, state) {
      if (!tr.docChanged) return true;
      const ranges: Array<[number, number]> = [];
      state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading' && node.attrs.level === 1) {
          ranges.push([pos, pos + node.nodeSize]);
          return false;
        }
        return true;
      });
      for (const step of tr.steps) {
        let blocked = false;
        step.getMap().forEach((oldStart, oldEnd) => {
          if (oldEnd <= oldStart) return;
          if (ranges.some(([s, e]) => oldStart < e && oldEnd > s)) blocked = true;
        });
        if (blocked) {
          message.warning('一级标题不可删除或整体覆盖');
          return false;
        }
      }
      return true;
    },
  });
}

// 快捷键劫持：handleKeyDown 返回 true 表示事件已消费，后续内置 Mod-b 不再执行
function createShortcutPlugin(): ProseMirrorPlugin {
  return new Plugin({
    props: {
      handleKeyDown(view, event) {
        if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'b') {
          event.preventDefault();
          message.info('Mod+B 已被自定义插件拦截');
          return true;
        }
        return false;
      },
    },
  });
}

function Demo({ locked }: { locked: boolean }) {
  // 用 ref 存开关，插件数组只创建一次：开关切换不重置撤销栈
  const lockedRef = useRef(locked);
  lockedRef.current = locked;

  const extraPlugins = useMemo(() => [
    createMaxLengthPlugin(500),
    createProtectedHeadingPlugin(),
    new Plugin({
      props: {
        handleKeyDown(view, event) {
          if (lockedRef.current && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
            event.preventDefault();
            return true;
          }
          return false;
        },
      },
    }),
  ], []);

  return <RichEditor plugins={extraPlugins} />;
}
```

#### 2. 粘贴清洗：`transformPastedHTML` / `transformPastedText`

对应 ProseMirror `EditorProps` 同名钩子（组件内部通过 ref 代理，更新这两个回调引用不会重建插件或编辑器状态）：

- 粘贴图片/视频文件上传走的是编辑器优先的 `handlePaste` 文件分支，不会进入这两个文本/HTML 清洗回调。
- 剪贴板同时含 HTML 和纯文本时，浏览器默认优先粘贴 HTML，此时 `transformPastedHTML` 生效；纯文本粘贴或纯文本模式粘贴走 `transformPastedText`。如需对文本也统一过滤敏感词，可同时设置两者。

```tsx
<RichEditor
  transformPastedHTML={(html) => {
    // 例：剥离外部网页带来的 style / class（也可用 DOMParser 做标签白名单）
    const div = document.createElement('div');
    div.innerHTML = html;
    div.querySelectorAll('*').forEach((el) => {
      el.removeAttribute('style');
      el.removeAttribute('class');
    });
    return div.innerHTML;
  }}
  transformPastedText={(text) => text.replace(/违禁词/g, '***')}
/>
```

#### 3. 源码弹窗校验：`beforeApplySource`

```tsx
<RichEditor
  beforeApplySource={(html) => {
    if (/<script\b/i.test(html)) {
      message.error('HTML 源码不能包含 <script> 标签');
      return false; // 弹窗保持打开，文档不变
    }
    return html.replace(/\s+style="[^"]*"/gi, ''); // 也可返回改写后的 HTML 正常应用
  }}
/>
```

#### 4. 工具栏命令执行拦截：`beforeCommand`

覆盖所有内置按钮对应的 ProseMirror 命令调用（`key` 即该按钮的 `ToolbarKey`）：`heading`、`fontSize`、`fontFamily`、`lineHeight`、`listIndent`、`paragraphIndent`、`align`、`bold`、`italic`、`underline`、`strike`、`orderedList`、`bulletList`、`textColor`、`bgColor`、`link`（确认设置链接）、`unlink`、`image`（确认插入/上传成功回填）、`video`（确认插入/上传成功回填）、`blockquote`、`codeBlock`、`table`（插入表格与所有表格行列/删表操作，统一用 `'table'`）、`hr`、`clearFormat`、`undo`、`redo`。

不触发 `beforeCommand` 的情况：纯 UI 行为（打开链接/图片/视频/表格/源码弹窗、`fullscreen` 切换全屏、自定义 `ToolbarCustomItem` 按钮的 `onClick`——后者可自行在 `onClick` 里判断拦截，或用 `toolbar.items` 条件渲染禁用）。其中源码弹窗「应用」由 `beforeApplySource` 单独负责。

```tsx
<RichEditor
  beforeCommand={(key, command) => {
    if (key === 'clearFormat') {
      message.warning('当前区域禁止清除格式');
      return false;
    }
    if (key === 'undo' && isLocked) {
      message.warning('当前版本已锁定，不可撤销');
      return false;
    }
    return true;
  }}
/>
```

> Demo 中「编辑与操作拦截 Hooks」卡片提供了以上全部场景的开关演示（`demo/intercept-plugins.ts` 为插件示例实现）。

### 插件包扩展（`extensions`）：统一插件开发范式与内置插件包

`extensions` 提供一套**统一的功能插件包开发范式**，覆盖 `@ 提及`、`链接卡片`、`公式`、`Markdown` 以及任意业务自定义功能。所有内置扩展都严格使用这一套公开协议实现，没有私有接口。库本身**不捆绑、不依赖** KaTeX、MathJax、markdown-it、marked、turndown 或任何数据/元数据服务，所有外部渲染器、解析器、搜索源、链接信息接口均由业务方按需注入。

内置扩展包一览（可自由组合、混用）：

| 工厂函数 | 主要用途 | 注册的 `nodes` | 追加的工具栏 key |
| --- | --- | --- | --- |
| `createFormulaExtension` | 数学公式（KaTeX/MathJax 等外部渲染器注入） | `formula`、`formula_block`（可改名） | `formula`、`formulaBlock` |
| `createMarkdownExtension` | Markdown 粘贴/导入/导出/快捷输入 | 无 | `markdownImport`、`markdownExport` |
| `createMentionExtension` | `@` 提及（静态或外部异步搜索源注入） | `mention`（可改名） | `mention` |
| `createLinkCardExtension` | 链接卡片（外部元数据接口注入、粘贴/悬停转卡片） | `link_card`（可改名） | `linkCard` |

#### 1. 统一插件开发方式：`RichExtension` 五要素与生命周期

一个扩展就是一个普通 JS/TS 对象（可用导出的 `defineExtension` 获得完整类型提示），按功能复杂度自由组合以下五个部分：

```ts
interface RichExtension {
  name: string;                        // 必填：扩展唯一标识
  nodes?: Record<string, NodeSpec>;    // ① 数据模型：追加节点（与顶层 customNodes 合并，同名 customNodes 优先）
  marks?: Record<string, MarkSpec>;    // ① 数据模型：追加行内样式 mark（与顶层 customMarks 合并）
  plugins?: Plugin[];                  // ② 行为层：PM 插件（按键、粘贴、filterTransaction、DOM 事件等）
  toolbarItems?: ToolbarItem[];        // ③ 入口层：工具栏按钮（insertNode 声明式 或 button 自定义点击）
  renderOverlay?: (ctx: RichExtensionContext) => ReactNode; // ④ 表现/交互层：在 RichEditor 内渲染 React 菜单/浮层/弹窗
  setup?: (view: EditorView) => void | (() => void);        // ⑤ 外部工具/监听器挂载：view 就绪时调用，返回清理函数
}

interface RichExtensionContext {
  view: EditorView | null;
  state: EditorState | null;           // 每次事务后同步更新，可直接在 useEffect/useMemo 中依赖它
  readOnly: boolean;
  insertHTML: (html: string) => boolean;
  insertNode: (input: InsertNodeInput) => boolean;
  focus: () => void;
}
```

**各层的职责与选型原则（最重要）：**
1. **`nodes` / `marks`（Schema 层）**：需要落进文档、随 HTML 保存/还原的内容一律做成节点或 mark，并配好 `parseDOM` / `toDOM`。推荐「内容可寻址」设计：把关键原始数据放在 `data-*` 属性（如 `data-latex`、`data-label`、`data-url`），HTML 内只放轻量可读兜底内容，富展示交给编辑器 `NodeView` 或外部页面渲染。
2. **`plugins`（ProseMirror 行为层）**：涉及文本变更、按键拦截、粘贴/拖拽拦截的交互必须走 PM `Plugin` 或 `EditorProps`（保证光标、撤销栈、只读判断正确）。复杂浮层也可以写 `NodeView` 挂在外部 `plugins` 的 `props.nodeViews` 中（公式和链接卡片就是这样做的）。
3. **`toolbarItems`（工具栏入口层）**：支持现有 `ToolbarKey`、`'divider'` / `'|'`、`ToolbarInsertNodeItem`（属性表单弹窗）和 `ToolbarCustomItem`（自定义 `onClick(view)`）。
4. **`renderOverlay`（React 浮层/弹窗层）**：`@` 候选框、链接悬停预览卡、业务自定义气泡等需要跟随 `state` 响应式刷新的 React UI，在这里返回组件。它在 `RichEditor` React 树内部渲染，可直接使用任意 React Hooks 与 UI 组件。
5. **`setup(view)`（外部工具/监听器挂载层）**：适合挂载第三方非 React 实例、全局事件监听、IntersectionObserver 等，返回函数会在卸载或 `EditorView` 重建时自动调用。

**PM 插件与 React 浮层如何协同（Bridge 桥接模式）：**
`@` 提及是最典型的例子——键盘事件必须先交给 PM 插件（否则方向键会移动编辑器光标），但菜单列表状态在 React 里。标准做法是工厂函数闭包里维护一个轻量 `bridge` 对象：PM `handleKeyDown` 调 `bridge.handleKeyDown?.(view, event)`；React 浮层组件在 `useEffect` 里当菜单打开时挂上 `bridge.handleKeyDown = (view, e) => ...` 处理上下键/回车/Esc，关闭时清掉。链接卡片的鼠标悬停（`handleDOMEvents.mouseover/mouseout` → `bridge.onEnter/onLeave` → React 浮层）也是同一套模式。`src/lib/mentionExtension.tsx` 和 `src/lib/linkCardExtension.tsx` 就是这份模式的可运行范本。

**合并规则与注意事项：**
- **`plugins` 优先级**：顶层 `plugins` 数组（最高）→ 各 `extension.plugins`（按传入顺序）→ 编辑器默认插件。顶层 `plugins` 为函数形式时，回调参数为 `[...extensionPlugins, ...defaultPlugins]`。
- **`toolbarItems` 合并**：默认接在解析后的工具栏末尾；如果已在 `toolbar.items` 中手动放入同 `key` 项（例如想控制按钮位置），不会重复追加；`toolbar.exclude` 中的 key 同样会被过滤。
- **`nodes` / `marks` 浅相等缓存与引用稳定**：请用 `useMemo` 固定 `extensions` 数组及各扩展实例引用。组件会对合并后的 `nodes` / `marks` 做浅相等缓存——**只切换不含 Schema 变化的扩展配置不会重建 Schema 和 `EditorView` DOM**，但 `plugins` 变化仍会重建 `EditorState` 插件实例（**重置撤销栈**）。移除带 `nodes` 的扩展会改变 Schema 并重建 `EditorView`，文档中已有的对应节点将无法被解析，因此含 Schema 的扩展建议初始化后保持启用。
- **异步安全与选区保护**：点击菜单/浮层按钮时用 `onMouseDown={(e) => e.preventDefault()}` 避免编辑器失焦丢选区；外部异步接口（如搜索用户、抓取链接信息）回来后，不要假定原位置未变，应通过节点类型与关键属性（如 `url`）重新定位节点再 `setNodeMarkup`。浮层 `position: fixed` 时记得根据 `window.innerHeight` 做上下翻转防超出屏幕（内置提及与链接悬停浮层已内置处理）。

自定义扩展类型友好声明：`defineExtension({ ... })` 只是纯类型标识函数，不做运行时包装。另外顶层也新增了 `customMarks?: Record<string, MarkSpec>`（与 `extensions[].marks` 合并），以及 `MarkSpec` 类型导出。

#### 2. Formula 公式插件包（`createFormulaExtension`）

支持行内公式（默认节点名 `formula`）与块级公式（默认节点名 `formula_block`），节点均为 `atom` 叶子节点，通过 KaTeX / MathJax / 自定义渲染器实时渲染。

```tsx
import { useMemo } from 'react';
import katex from 'katex';
import RichEditor, { createFormulaExtension } from 'react-prose-editor';
import 'react-prose-editor/style.css';
import 'katex/dist/katex.min.css'; // KaTeX 字体与公式排版样式（外部工具样式由业务引入）

function FormulaEditorDemo() {
  const formulaExt = useMemo(() => createFormulaExtension({
    // 外部渲染工具：同步返回公式 HTML（KaTeX 最方便）
    renderHtml: (latex, displayMode) => katex.renderToString(latex, {
      throwOnError: false,
      displayMode,
      trust: false,
    }),
  }), []);

  return <RichEditor extensions={[formulaExt]} />;
}
```

**交互与内置能力：**
- **工具栏按钮**：行内 `ƒx`（`ToolbarCustomItem.key = 'formula'`）与块级 `∑`（`key = 'formulaBlock'`）。点击弹出内置「LaTeX 输入 + 实时 KaTeX 预览」弹窗（若当前选中了文本，会预填为初始 LaTeX）。可通过 `toolbar: 'inline' | 'block' | 'both' | false` 控制。
- **编辑已有公式**：单击公式节点将其选中（蓝框），**再次单击（或双击）已选中的公式**即打开编辑弹窗修改；可用键盘方向键移动、Backspace/Delete 正常删除。`clickToEdit: false` 可关闭单击编辑。
- **命令式插入**：`insertFormula(latex, { displayMode?: boolean })` 命令可直接调用，或通过 `ref.insertNode` 传入 JSON `{ type: 'formula', attrs: { latex: '...' } }` 插入。
- **HTML 往返与导出**：默认 `value`/`onChange` 只保存**轻量标签**（不内嵌庞大的 KaTeX 渲染结果，避免每次按键产生大段重复 HTML）：
  - 行内：`<span data-type="formula" class="re-formula re-formula-inline" data-latex="E = mc^2">E = mc^2</span>`
  - 块级：`<div data-type="formula_block" class="re-formula re-formula-block" data-latex="..." style="text-align: center;">...</div>`
  - 非编辑器页面展示这些 HTML 时，只需遍历 `[data-type="formula"]` 用 KaTeX/MathJax 渲染 `data-latex` 填充内容即可（Demo 的「实时渲染结果」面板演示了这种水合方式）。
  - 若希望 `value` 中直接带渲染好的 HTML，设置 `serializeRenderedHtml: true`（会增大序列化 HTML 体积，按需开启）。

**`FormulaExtensionOptions` 配置表：**

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `renderHtml` | `(latex: string, displayMode: boolean) => string` | - | 同步渲染返回 HTML 字符串（KaTeX 推荐方式）；未配置时节点内显示 LaTeX 原文兜底 |
| `renderInto` | `(container: HTMLElement, latex: string, displayMode: boolean) => void \| (() => void)` | - | 容器接管渲染（优先级高于 `renderHtml`），支持异步渲染（如 MathJax `typesetPromise`）并返回卸载清理函数 |
| `editFormula` | `FormulaEditHandler` | - | 外部公式编辑器（如 MathLive `<math-field>`、MathQuill 或业务自己的弹窗）。接收 `{ latex, displayMode, isBlock, isNew, onConfirm(latex) }`；调用 `onConfirm` 提交修改。**返回 `false` 可回退到内置默认弹窗**（方便按条件分流） |
| `toolbar` | `boolean \| 'both' \| 'inline' \| 'block'` | `true` | 控制工具栏按钮显示范围 |
| `clickToEdit` | `boolean` | `true` | 已选中节点再次单击是否打开编辑器 |
| `serializeRenderedHtml` | `boolean` | `false` | 序列化 HTML 是否内嵌渲染后的公式 HTML（带缓存） |
| `inlineNodeName` | `string` | `'formula'` | 自定义行内公式节点类型名（`data-type` 属性同步为该名称） |
| `blockNodeName` | `string` | `'formula_block'` | 自定义块级公式节点类型名 |

接入 MathJax（`renderInto`）与外部编辑器（`editFormula`）示例：

```tsx
const formulaExt = createFormulaExtension({
  // MathJax 异步渲染外部工具：在容器内 typeset，卸载时无需手动清理组件外节点
  renderInto: (container, latex, displayMode) => {
    container.textContent = displayMode ? `\\[${latex}\\]` : `\\(${latex}\\)`;
    window.MathJax?.typesetPromise([container]).catch(() => {});
  },
  // 业务外部弹窗编辑器；返回 true/void 表示已接管，返回 false 走内置弹窗
  editFormula: ({ latex, isBlock, isNew, onConfirm }) => {
    openBusinessMathEditor({ value: latex, displayMode: isBlock }).then((next) => {
      if (next) onConfirm(next);
    });
  },
});
```

#### 3. Markdown 插件包（`createMarkdownExtension`）

通过外部工具实现 Markdown 与富文本互转，提供：**纯文本粘贴 Markdown 自动转富文本**、**工具栏「导入 Markdown」「导出 Markdown」按钮**、可选的 **Typora 式快捷输入规则**。

以 `markdown-it`（解析）+ `turndown`（导出）为例：

```tsx
import { useMemo } from 'react';
import MarkdownIt from 'markdown-it';
import TurndownService from 'turndown';
import RichEditor, { createMarkdownExtension } from 'react-prose-editor';
import 'react-prose-editor/style.css';

const md = new MarkdownIt({ html: false, linkify: true });
const turndown = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });

function MarkdownEditorDemo() {
  const markdownExt = useMemo(() => createMarkdownExtension({
    // 外部 Markdown 解析器（可换 marked、remark 等任意工具）
    markdownToHtml: (markdown) => md.render(markdown),
    // 外部 HTML -> Markdown 序列化器
    htmlToMarkdown: (html) => turndown.turndown(html),
    inputRules: true, // 开启 Typora 式输入规则，默认 false
  }), []);

  return <RichEditor extensions={[markdownExt]} />;
}
```

**`MarkdownExtensionOptions` 配置表：**

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `markdownToHtml` | `(markdown: string) => string` | - | Markdown 转 HTML 的外部解析器（粘贴转换与默认导入弹窗需要） |
| `htmlToMarkdown` | `(html: string) => string` | - | HTML 转 Markdown 的外部序列化器（默认导出弹窗需要） |
| `toolbar` | `boolean \| 'both' \| 'import' \| 'export'` | `'both'` | 显示对应工具栏按钮。默认在 `'both'` 下只显示已提供对应转换函数的按钮 |
| `onImportMarkdown` | `(params) => void` | - | 自定义导入界面（如业务上传 `.md` 文件的弹窗），参数含 `{ view, insertAtCursor(md), replaceAll(md) }`（方法内部已自动完成 `markdownToHtml` 与文档插入）。不传则用内置文本输入弹窗（支持「插入光标处 / 替换全文」） |
| `onExportMarkdown` | `(markdown: string, view: EditorView) => void` | - | 自定义导出处理（如上传服务器或另存文件）。不传则用内置弹窗展示 Markdown，支持一键复制与下载 `.md` 文件 |
| `pasteMarkdown` | `boolean` | `true` | 是否启用纯文本粘贴自动转 Markdown 富文本 |
| `isMarkdown` | `(text: string) => boolean` | `looksLikeMarkdown` | 自定义 Markdown 文本判断；默认使用内置保守特征检测（识别标题、列表、引用、代码围栏、表格、粗体、链接等，避免误伤普通文本） |
| `inputRules` | `boolean` | `false` | 开启 Typora 式快捷输入规则 |
| `formulaNodeName` | `string` | `'formula'` | `inputRules` 中 `$...$` 规则转换的目标公式节点名（配合 `createFormulaExtension` 的 `inlineNodeName`） |

**粘贴与工具栏行为细节：**
- **工具栏 key**：导入为 `'markdownImport'`、导出为 `'markdownExport'`，可纳入 `toolbar.items` 指定位置或 `exclude` 隐藏。
- **粘贴识别安全边界**：仅当剪贴板含纯文本、**不含富文本 `text/html`** 且不含文件时触发转换。也就是说，从网页或另一个富文本编辑器复制来的带格式内容仍按正常富文本 HTML 粘贴，不会被误当成 Markdown 字符串解析。
- **行内公式与 `$` 分隔符**：本插件只负责把 Markdown 交给 `markdownToHtml` 解析，本身不解析 `$` 语法。要让 Markdown 中的 `$...$` / `$$...$$` 在导入/粘贴后直接变成 Formula 插件包的公式节点，需给外部解析器（如 `markdown-it`）配公式插件，并让其输出**与公式节点 `parseDOM` 一致的 HTML 标签**：
  - 行内：`<span data-type="formula" data-latex="...">...</span>`
  - 块级：`<div data-type="formula_block" data-latex="...">...</div>`
  - 导出时用 `turndown.addRule(...)` 把上述两个标签转回 `$...$` 与 `$$...$$`。`demo/formula-markdown-tools.ts` 提供了可直接复制的完整 `markdown-it` 自定义规则插件与 `turndown` 规则实现。
- **`inputRules` 支持规则与防误判设计**：
  - 块级（输入空格触发，输入法 composition 期间自动跳过）：`# `~`###### ` 标题、`> ` 引用块、`- `/`* `/`+ ` 无序列表、`1. ` 有序列表（支持起始序号）、``` 三个反引号代码块；
  - 行内：`**文本**` 输入第二个闭合星号转粗体；`$公式$` 输入闭合 `$` 转行内公式节点（需已注册公式节点）；
  - 防误判：`$...$` 和 `**...**` 均要求定界符内侧无首尾空格，例如价格文本 `$10 和 $20` 不会被错误转成公式。

#### 4. `@` 提及插件包（`createMentionExtension`）

基于统一五要素实现：`nodes`（`mention` 行内 `atom` 胶囊节点）+ `plugins`（键盘桥接插件 + NodeView 渲染插件）+ `toolbarItems`（`@` 按钮）+ `renderOverlay`（响应式候选浮层）。

```tsx
import RichEditor, { createMentionExtension } from 'react-prose-editor';

const mentionExt = createMentionExtension({
  trigger: '@', // 可改成 '#' 等实现话题、标签、文档引用等类似交互
  // 外部异步搜索源：可换成任意内部通讯录接口或第三方服务；也可直接传静态 items
  loadItems: async (query) => {
    const res = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`);
    return res.json(); // [{ id: 'u1', label: '张三', avatar?: '...', description?: '产品经理' }]
  },
  onMentionClick: (item) => console.log('点击提及：', item.id), // 可用于打开外部用户名片弹窗
});

<RichEditor extensions={[mentionExt]} />;
```

**交互与安全细节：**
- **触发匹配规则**：光标在非代码块文本中，前方最近一个触发符（`@`）之后到光标之间无空格/换行，且触发符前一个字符不是字母数字或中文（所以输入 `test@example.com` 不会弹出菜单）。触发符前允许是行首、空格或常见括号/引号。
- **键盘导航**：`ArrowDown` / `ArrowUp` 循环高亮、`Enter` / `Tab` 选中、`Escape` 关闭弹窗（在同一触发位置继续输入不会立刻重弹，光标离开或重敲触发符后恢复）。菜单项 `onMouseDown` 阻止默认行为，不会抢占编辑器选区。
- **插入与删除**：选中候选后把 `@query` 区间替换为 `mention` atom 节点 + 一个尾随空格，光标落在空格后方便继续输入；因为是 `atom` 节点，聚焦后按 `Backspace` 会把整个提及标签当作一个单元删除。
- **HTML 序列化**：`<span data-type="mention" data-id="u1" data-label="张三" class="re-mention">@张三</span>`——脱离编辑器直接查看 HTML 也能看到 `@张三` 文本，附带 CSS 即为胶囊样式。

**`MentionExtensionOptions` 配置表：**

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `trigger` | `string` | `'@'` | 触发字符（建议单字符），也可用于话题 `#`、文档引用 `[[` 等扩展场景 |
| `items` | `MentionItem[]` | - | 静态候选数组（无 `loadItems` 时本地按 label / id 大小写不敏感过滤） |
| `loadItems` | `(query: string) => MentionItem[] \| Promise<MentionItem[]>` | - | 外部搜索工具（同步或异步），内部已用序号防过期响应覆盖新结果 |
| `loadingText` / `emptyText` | `string` | `'搜索中…'` / `'未找到匹配项'` | 加载与空态文案 |
| `maxItems` | `number` | `20` | 菜单最大展示条数 |
| `renderMenuItem` | `(item: MentionItem, active: boolean) => ReactNode` | - | 自定义候选列表项 UI（头像、部门标签等外部组件） |
| `renderMentionDom` | `(container: HTMLElement, item: MentionItem) => void` | - | 自定义编辑器内提及标签 DOM 渲染（默认渲染可选头像 + `@label` 胶囊） |
| `onMentionClick` | `(item: MentionItem) => void` | - | 点击文档中提及标签的外部回调（可打开业务名片弹窗） |
| `toolbar` | `boolean` | `true` | 是否显示工具栏 `@` 按钮（插入 `@` 立即唤起候选） |
| `nodeName` | `string` | `'mention'` | 自定义提及节点类型名（`data-type` 同步为该名称） |

相关导出辅助：`MentionItem`、`MentionExtensionOptions`、命令 `insertMention(item, { nodeName? })`（在当前选区直接插入一个提及节点）、纯函数 `findActiveTrigger(state, trigger?)`（返回 `{ query, from, to } | null`，可自行用于自定义面板定位）。

#### 5. 链接卡片插件包（`createLinkCardExtension`）

把 URL 展示成结构化块级卡片（缩略图 + 标题 + 描述 + 站点域名 + 新窗口打开按钮）。元数据来源（标题/封面/摘要）同样不内置死——通过 `fetchLinkMeta` 注入外部元数据服务（通常是业务后端接口，避免浏览器直接抓取网页的 CORS 限制）。

```tsx
import RichEditor, { createLinkCardExtension } from 'react-prose-editor';

const linkCardExt = createLinkCardExtension({
  // 外部链接元数据抓取接口（同步/异步均可）
  fetchLinkMeta: async (url) => {
    const res = await fetch(`/api/link-preview?url=${encodeURIComponent(url)}`);
    return res.json(); // { title, description?, image?, siteName? }
  },
  pasteBehavior: 'ask', // 粘贴纯 URL 时询问；也可设 'card'（直接转卡片）或 'link'（普通超链接文本）
  hoverPreview: true,   // 鼠标悬停文中 <a> 链接显示预览卡，可一键「转为链接卡片」
});

<RichEditor extensions={[linkCardExt]} />;
```

**支持的交互链路：**
- **工具栏按钮 `linkCard`**：弹窗输入 URL 立即插入卡片；若配置了 `fetchLinkMeta` 且 `autoFillMeta` 未关闭，会在外部接口返回后按「类型 + 原始 url」重新定位卡片节点并 `setNodeMarkup` 补全属性（用户同时在别处打字导致位置偏移也不会更新错卡片）。双击已有卡片可修改 URL 并重新拉取元数据。
- **粘贴纯 URL**：剪贴板只有纯文本且整体是一个 `http(s)://...` 地址时（含富文本 HTML 或文件不触发），按 `pasteBehavior` 处理：`'ask'` 弹出「转为链接卡片 / 普通链接文本」选择（普通链接文本会加上 `link` mark 及 `target="_blank"`），`'card'` 直接转卡片，`'link'` 保持普通链接。
- **悬停链接预览与转卡片**：鼠标悬停文档内任意 `<a href>` 约 300ms 弹出预览卡（带外部元数据缓存，多次悬停不重复请求）；点击「转为链接卡片」会把该链接文字所在的 `<a>` mark 连续区间**整体删除并替换为块级 `link_card` 节点**。
- **安全规则**：所有 URL 均经过库内 `normalizeUrl` 校验（拦截 `javascript:` 等危险协议），外链打开均带 `target="_blank" rel="noopener noreferrer"`。

**`LinkCardExtensionOptions` 配置表：**

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `fetchLinkMeta` | `(url: string) => Partial<LinkCardMeta> \| Promise<Partial<LinkCardMeta>>` | - | 外部链接元数据工具，字段含 `title` / `description` / `image` / `siteName`；未配置时卡片只展示 URL 与域名 |
| `autoFillMeta` | `boolean` | `true` | 插入/转换卡片后是否自动调用 `fetchLinkMeta` 补全卡片属性 |
| `pasteBehavior` | `'ask' \| 'card' \| 'link'` | `'ask'` | 纯 URL 粘贴时的处理策略 |
| `hoverPreview` | `boolean` | `true` | 是否启用文中超链接悬停预览浮层 |
| `toolbar` | `boolean` | `true` | 是否显示工具栏「插入链接卡片」按钮 |
| `nodeName` | `string` | `'link_card'` | 自定义卡片节点类型名 |

相关导出：`LinkCardMeta`、`LinkCardExtensionOptions`、命令 `insertLinkCard(url, meta?, { nodeName? })`（在当前选区插入块级链接卡片并自动补空段落定位光标）。

**链接卡片 HTML 往返格式：** 默认只序列化轻量结构与基础 `<a>` 链接（保证纯 HTML 可读可用），卡片封面/描述等存在 `data-*` 属性上：
`<div data-type="link_card" data-url="..." data-title="..." data-description="..." data-image="..." data-site="..." class="re-link-card"><a href="..." target="_blank" rel="noopener noreferrer">标题</a></div>`。在只读展示页可直接用简单 CSS/JS 按 `data-*` 还原富卡片，Demo 右侧「实时渲染结果」演示了这一做法。

#### 6. 用统一范式开发你自己的第三方插件包（完整模板）

下面示例使用 `defineExtension` 组合**全部五个部分**：自定义 `mark`、快捷键插件、工具栏按钮、React 弹窗浮层、外部监听器 `setup`——你可以照此骨架开发评论、批注、引用脚注、附件卡片、投票等任何功能：

```tsx
import { useState } from 'react';
import { Plugin } from 'prosemirror-state';
import RichEditor, { defineExtension, RichExtensionContext } from 'react-prose-editor';
import type { MarkSpec } from 'react-prose-editor';

// 1. 在工厂闭包里创建 PM <-> React 桥接器
function createDemoNoteExtension() {
  const bridge: { openNoteModal?: () => void } = {};

  const noteMarkSpec: MarkSpec = {
    inclusive: false,
    parseDOM: [{ tag: 'span[data-note]' }],
    toDOM: () => ['span', { 'data-note': '1', class: 'my-note-mark', style: 'border-bottom: 2px dashed #faad14' }, 0],
  };

  const applyNote = (ctx: RichExtensionContext, text: string) => {
    const view = ctx.view;
    if (!view) return;
    const type = view.state.schema.marks.note;
    const { from, to } = view.state.selection;
    if (type && !view.state.selection.empty) {
      view.dispatch(view.state.tr.addMark(from, to, type.create({ text })));
    }
  };

  function NoteOverlay({ ctx }: { ctx: RichExtensionContext }) {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState('');
    bridge.openNoteModal = () => setOpen(true);
    if (!open) return null;
    return (
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        onClick={() => setOpen(false)}
      >
        <div style={{ background: '#fff', padding: 20, borderRadius: 8, width: 380 }} onClick={(e) => e.stopPropagation()}>
          <h4 style={{ marginTop: 0 }}>添加批注说明</h4>
          <input style={{ width: '100%', boxSizing: 'border-box', marginBottom: 12 }} value={text} onChange={(e) => setText(e.target.value)} />
          <button type="button" onClick={() => { applyNote(ctx, text); setOpen(false); }}>确定</button>
        </div>
      </div>
    );
  }

  return defineExtension({
    name: 'demo-note',
    marks: { note: noteMarkSpec },                                  // ① Schema
    plugins: [new Plugin({                                          // ② 行为
      props: {
        handleKeyDown(view, event) {
          if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'n') {
            event.preventDefault();
            bridge.openNoteModal?.();
            return true;
          }
          return false;
        },
      },
    })],
    toolbarItems: [{                                                // ③ 工具栏入口
      kind: 'button',
      key: 'noteBtn',
      title: '添加批注',
      icon: '📝',
      onClick: () => bridge.openNoteModal?.(),
    }],
    renderOverlay: (ctx) => <NoteOverlay ctx={ctx} />,              // ④ React 浮层
    setup: (view) => {                                              // ⑤ 外部挂载与清理
      const handler = () => view.dom.setAttribute('data-note-ready', '1');
      document.addEventListener('visibilitychange', handler);
      return () => document.removeEventListener('visibilitychange', handler);
    },
  });
}
```

> Demo 中「功能插件包扩展（统一 RichExtension 插件机制 · 外部工具注入）」面板同时开启了 Formula、Markdown、`@` 提及（模拟异步用户搜索源）和链接卡片（模拟异步元数据接口 + 内联缩略图），可以直接交互验证所有内置扩展在同一个编辑器里协同工作。

### `ref` Handle（`RichEditorHandle`）

| 方法 | 签名 | 说明 |
| --- | --- | --- |
| `getHTML` | `() => string` | 获取当前文档序列化后的 HTML |
| `setHTML` | `(html: string) => void` | 整体替换文档内容（按当前 schema 解析）。事务设置 `addToHistory: false`，**不会进入撤销栈**；会触发 `docChanged`，因此内部缓存与 `onChange` 会同步更新 |
| `insertNode` | `(input: InsertNodeInput) => boolean` | 在当前选区替换/插入节点，成功插入后自动聚焦并返回 `true`；只读、未挂载或输入解析失败时返回 `false` |
| `focus` | `() => void` | 将焦点移入编辑器 |
| `clear` | `() => void` | 清空文档（等价于 `setHTML('')`，不进入撤销栈，会触发 `onChange`） |

#### `InsertNodeInput`

支持四种形式：

```ts
type InsertNodeInput =
  | string                       // HTML 字符串，如 '<p>文本</p>'、'<hr>'、'<div data-callout>…</div>'
  | ProseMirrorNode              // ProseMirror Node 实例（跨 schema 时会按当前 schema 从 JSON 重建）
  | Record<string, unknown>      // 单个 PM JSON 节点对象：{ type: 'paragraph', content: [...] }
  | Record<string, unknown>[];   // PM JSON 节点数组（可一次插入多个顶层节点）
```

- 传入 HTML 时会通过当前编辑器 schema 解析，自定义节点必须带有能被 `parseDOM` 匹配的 DOM 结构（如 `div[data-callout]`）。
- 传入 JSON 时使用 `ProseMirrorNode.fromJSON(schema, json)` 解析；节点类型未在当前 schema 注册或内容不符合约束时返回 `false`。
- 若只想在自定义 ProseMirror 插件/外部代码中调用命令，也可以使用导出的 `insertNodeCommand(input): Command`。

### Schema 与 HTML 工具函数

| 导出 | 签名 | 说明 |
| --- | --- | --- |
| `richSchema` | `Schema` | 默认共享 schema 实例 |
| `createRichSchema` | `(customNodes?: Record<string, NodeSpec>) => Schema` | 创建带自定义节点的 schema；自定义节点追加在内置节点之后 |
| `htmlToDoc` | `(html: string, schema: Schema = richSchema) => ProseMirrorNode` | 将 HTML 解析为 PM 文档节点；空结果自动补一个空段落。解析前会清理危险链接/图片协议 |
| `docToHtml` | `(doc: ProseMirrorNode, schema?: Schema) => string` | 将 PM 文档序列化为 HTML 字符串；若文档含自定义节点，建议显式传入同一个 `schema` |
| `normalizeUrl` | `(url: string, allowDataImage = false) => string` | URL 白名单过滤：拦截 `javascript:`、`vbscript:`；`data:` 仅在 `allowDataImage = true` 时放行（HTML 中的 `<img src>` 默认放行 `data:`，`<a href>` 不放行） |
| `insertNodeCommand` | `(input: InsertNodeInput) => Command` | 生成标准 ProseMirror `Command`（签名 `(state, dispatch, view?) => boolean`） |
| `insertVideo` | `(src: string, options?: { poster?: string; width?: number \| string }) => Command` | 生成插入 `video` 节点的 ProseMirror `Command`，`src` 或 `poster` 经 `normalizeUrl` 安全过滤 |
| `NodeSpec` | type | 从 `prosemirror-model` 透出的类型，定义 `customNodes` 时使用 |

### 默认 Schema 能力

- **块级节点**：`paragraph`、`heading`（`level: 1~6`）、`blockquote`、`codeBlock`、`horizontal_rule`、`image`（行内、`src/alt/title/width`）、`video`（块级原子节点，`src/poster/width`，自带 `controls`）、表格（`table` / `table_row` / `table_cell` / `table_header`），以及 `bullet_list` / `ordered_list` / `list_item`。
- **段落/标题/引用附加属性**：`align`（`left | center | right | justify`）、`lineHeight`（`1 / 1.15 / 1.5 / 1.75 / 2 / 2.5 / 3`）、`indent`（`2em | 4em`），序列化为内联 `style`。
- **Marks**：`em`、`strong`、`link`（`href/title/target`，带 `rel="noopener noreferrer"`）、`underline`（输出 `text-decoration: underline`）、`strike`、`textColor`（`color`）、`textHighlight`（`background-color`）、`fontSize`（`font-size`）、`fontFamily`（`font-family`）。
  - 注意：默认 schema **未包含 `code` 行内 mark**（代码块 `codeBlock` 仍支持），HTML 中的 `<code>` 标签会被解析为纯文本。

### 自定义节点完整示例（Callout）

要让自定义块节点能正常插入文档正文，需满足：

1. 设置 `group: 'block'`（或 `group: 'inline'` 且 `inline: true` 的合法分组），使其匹配文档 `doc` 的内容表达式 `block+`；
2. 定义 `parseDOM` 和 `toDOM`（推荐使用 `data-*` 属性作为解析标识，保证 HTML 导入导出往返一致）；
3. 样式写在业务自己的全局 CSS 中（组件库 CSS Modules 不会包含业务自定义节点的样式）。

```tsx
import { useMemo, useRef } from 'react';
import RichEditor, { NodeSpec, RichEditorHandle } from 'react-prose-editor';
import 'react-prose-editor/style.css';

const calloutNodeSpec: NodeSpec = {
  group: 'block',
  content: 'block+',
  defining: true,
  attrs: { type: { default: 'info' } },
  parseDOM: [
    {
      tag: 'div[data-callout]',
      getAttrs: (dom) => ({
        type: (dom as HTMLElement).getAttribute('data-callout') || 'info',
      }),
    },
  ],
  toDOM: (node) => [
    'div',
    { 'data-callout': String(node.attrs.type), class: `my-callout my-callout-${node.attrs.type}` },
    0,
  ],
};

export default function CustomNodeDemo() {
  const ref = useRef<RichEditorHandle>(null);
  // 必须用 useMemo 固定引用，否则每次父组件 render 都会重建编辑器
  const customNodes = useMemo(() => ({ callout: calloutNodeSpec }), []);

  return (
    <>
      <button
        type="button"
        onClick={() =>
          ref.current?.insertNode(
            '<div data-callout="info"><p>通过 HTML 插入的提示块</p></div>'
          )
        }
      >
        插入 HTML 提示块
      </button>
      <button
        type="button"
        onClick={() =>
          ref.current?.insertNode({
            type: 'callout',
            attrs: { type: 'warning' },
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: '通过 JSON 插入的警告块' }] },
            ],
          })
        }
      >
        插入 JSON 警告块
      </button>
      <RichEditor ref={ref} customNodes={customNodes} />
    </>
  );
}
```

业务侧补充样式与外部回显样式：

```css
.my-callout, [data-callout] {
  margin: 12px 0;
  padding: 10px 14px;
  border-left: 4px solid #1890ff;
  background: #e6f7ff;
  border-radius: 4px;
}
[data-callout="warning"] {
  border-left-color: #faad14;
  background: #fffbe6;
}
```

### 快捷键（内置 `editorKeymap`）

| 快捷键（Mac 中 Mod 为 Cmd） | 功能 |
| --- | --- |
| `Mod-b` / `Mod-i` / `Mod-u` / `Shift-Mod-x` | 粗体 / 斜体 / 下划线 / 删除线 |
| `Mod-z` / `Shift-Mod-z`（或 `Mod-y`） | 撤销 / 重做 |
| 列表内 `Enter` | 拆分列表项 |
| 列表内 `Tab` / `Shift-Tab` | 增加 / 减少列表缩进 |

### 交互行为补充说明

- **`value` 与 `onChange` 同步机制**：内部通过 `lastHtmlRef` 缓存最近一次文档序列化 HTML。输入时先更新缓存再触发 `onChange`，因此父组件把该 HTML 原样回传给 `value` 不会触发二次替换、也不会丢失光标位置。
- **受控回写建议**：不要对 `onChange` 回传的 HTML 做非等价格式化（如改变属性顺序、增删空节点后生成不同字符串）再传回 `value`，否则 `value !== lastHtmlRef` 会触发文档替换并可能导致光标跳动。如需外部重置内容，请直接调用 `ref.current.setHTML(...)`。
- **全屏与工具栏弹窗**：全屏状态为组件内部 state，通过工具栏右上角按钮切换，不提供受控 prop。

## 发布与包管理说明

- `package.json` 已声明 `"files": ["dist", "README.md"]`、`"prepack": "npm run build"`，执行 `npm pack` 或 `npm publish` 前会自动重新构建 `dist`。
- `exports` 仅开放 `"."` 与 `"./style.css"`（以及 `"./package.json"`），包内 `prosemirror-*`、`react` 均作为外部依赖（external）和 `peerDependencies`，不会被打进产物，避免多实例 ProseMirror/React；**工具栏/弹窗/图标/提示已全部内置在 `dist` 中**，不依赖任何第三方 UI 组件库，消费方 `npm install` 不会额外下载 UI 依赖。
- 当前已发布到公共 npm registry：<https://www.npmjs.com/package/react-prose-editor>。后续发布新版本先递增版本号再发布：`npm version patch && npm publish`（`package.json` 已配置 `publishConfig` 指向官方源并公开访问）。

## 目录结构

```text
rich-editor/
├── demo/                 # 交互式示例应用（Props 调试、ref API、自定义节点、上传模拟、拦截 Hooks、Formula/Markdown 外部工具接入示例）
├── dist/                 # npm 包构建产物（gitignore）
├── src/
│   ├── index.ts          # 包公开入口
│   ├── ui/               # 内置零依赖轻量 UI（Button/Input/Modal/message/Menu/Dropdown/Popover 等 + 内联 SVG 图标）
│   └── lib/
│       ├── RichEditor.tsx        # 编辑器组件与 forwardRef Handle
│       ├── Toolbar.tsx           # 工具栏与各类弹窗
│       ├── schema.ts             # ProseMirror schema（marks/nodes）
│       ├── commands.ts           # 命令、快捷键与插件
│       ├── html.ts               # HTML 与 PM 文档互转、URL 过滤
│       └── rich-editor.module.less # 工具栏与 .ProseMirror 全局排版样式
├── index.html            # demo HTML 入口
├── vite.config.ts        # 库构建（默认）与 demo 构建（--mode demo）配置
└── tsconfig.json         # 独立 TypeScript 配置
```
