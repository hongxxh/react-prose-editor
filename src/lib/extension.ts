import type { ReactNode } from 'react';
import type { MarkSpec, NodeSpec } from 'prosemirror-model';
import type { EditorState, Plugin } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { InsertNodeInput } from './commands';
import type { ToolbarItem } from './Toolbar';

/**
 * 扩展在运行期可访问的编辑器上下文：
 * - 在 renderOverlay 中随每次 EditorState 更新（文档、选区、storedMarks 变化）刷新
 * - 供 React 浮层、菜单、弹窗读取最新 view/state 并执行插入操作
 */
export interface RichExtensionContext {
  view: EditorView | null;
  state: EditorState | null;
  readOnly: boolean;
  insertHTML: (html: string) => boolean;
  insertNode: (input: InsertNodeInput) => boolean;
  focus: () => void;
}

/**
 * 统一的功能扩展插件包协议。
 * 五个组成部分可按需组合：
 * 1. nodes / marks   —— Schema 数据模型
 * 2. plugins         —— ProseMirror 行为（按键、粘贴、filterTransaction、plugin.view().update 等）
 * 3. toolbarItems    —— 工具栏入口
 * 4. renderOverlay   —— 在 RichEditor 内部渲染 React 浮层/弹窗（可使用 Hooks 与任意 React UI，响应式读取 ctx.state）
 * 5. setup           —— 编辑器实例就绪时挂载外部工具/事件监听，返回清理函数
 */
export interface RichExtension {
  /** 扩展唯一名称（如 'mention'、'linkCard'、'formula'） */
  name: string;
  /** 追加的 Schema 节点定义（与顶层 customNodes 合并；同名时顶层 customNodes 优先） */
  nodes?: Record<string, NodeSpec>;
  /** 追加的 Mark 定义（与顶层 customMarks 合并；同名时顶层 customMarks 优先） */
  marks?: Record<string, MarkSpec>;
  /** ProseMirror 插件：排在顶层 plugins 之后、编辑器默认插件之前 */
  plugins?: Plugin[];
  /** 工具栏按钮：默认追加到工具栏末尾；若已在 toolbar.items 中手动放置同 key 项则不重复追加，toolbar.exclude 同样生效 */
  toolbarItems?: ToolbarItem[];
  /** 扩展的 React 浮层 / 菜单 / 弹窗渲染入口，返回 ReactNode */
  renderOverlay?: (ctx: RichExtensionContext) => ReactNode;
  /** 编辑器 view 创建完成时调用一次（view 因 Schema 变化重建时会重新 setup），可返回清理函数 */
  setup?: (view: EditorView) => void | (() => void);
}

/** 类型友好的扩展定义辅助函数（纯标识，提供完整 IDE 自动补全与类型检查） */
export function defineExtension<T extends RichExtension>(extension: T): T {
  return extension;
}
