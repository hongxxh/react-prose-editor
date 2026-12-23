import type { ReactNode } from 'react';
import { message } from '../ui';
import {
  ContentMatch,
  DOMParser,
  Fragment,
  Node as ProseMirrorNode,
  NodeType,
  Schema,
  Slice,
} from 'prosemirror-model';
import { EditorView } from 'prosemirror-view';
import { TextSelection } from 'prosemirror-state';

export interface ToolbarAttrFieldOption {
  label: string;
  value: string | number;
}

export interface ToolbarAttrField {
  /** 属性名，对应 NodeSpec.attrs 的 key */
  name: string;
  /** 弹窗表单中的标签文案 */
  label: string;
  /** 输入控件类型，默认 'text' */
  type?: 'text' | 'textarea' | 'number' | 'select';
  /** 表单初始默认值（优先级高于 attrs 中的同名属性） */
  defaultValue?: string | number;
  placeholder?: string;
  /** type 为 'select' 时的下拉选项 */
  options?: ToolbarAttrFieldOption[];
}

export interface ToolbarInsertNodeItem {
  /** 固定为 'insertNode'，用于和普通自定义按钮区分 */
  kind: 'insertNode';
  /** 按钮唯一标识（React key 与 exclude 匹配用） */
  key: string;
  /** 悬停提示文案 */
  title: string;
  /** 要插入的 ProseMirror 节点类型名（需已内置或通过 customNodes 注册） */
  nodeType: string;
  icon?: ReactNode;
  className?: string;
  disabled?: boolean;
  /** 节点固定/默认属性；若配置了 fields，表单提交值会覆盖同名属性 */
  attrs?: Record<string, unknown>;
  /** 初始子内容：HTML 字符串或 PM JSON 子节点数组；不传时容器节点自动补默认空子节点 */
  content?: string | Record<string, unknown>[];
  /** 可选属性表单字段：配置后点击先弹出属性编辑弹窗，不配置则点击直接插入 */
  fields?: ToolbarAttrField[];
}

export function isInsertNodeItem(item: unknown): item is ToolbarInsertNodeItem {
  return !!item && typeof item === 'object' && (item as { kind?: unknown }).kind === 'insertNode';
}

export function buildInitialFieldValues(item: ToolbarInsertNodeItem): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  (item.fields || []).forEach((field) => {
    if (field.defaultValue !== undefined) {
      values[field.name] = field.defaultValue;
    } else if (item.attrs && item.attrs[field.name] !== undefined) {
      values[field.name] = item.attrs[field.name] as string | number;
    } else {
      values[field.name] = field.type === 'number' ? undefined : '';
    }
  });
  return values;
}

function defaultNodeOfType(type: NodeType, depth: number): ProseMirrorNode | null {
  if (type.isLeaf) return type.createChecked();
  if (depth > 5) return null;
  const content = fillDefaultContent(type.contentMatch, depth + 1);
  try {
    return type.createChecked(null, content);
  } catch {
    return null;
  }
}

function fillDefaultContent(match: ContentMatch, depth: number): Fragment {
  const children: ProseMirrorNode[] = [];
  let current = match;
  for (let guard = 0; guard < 20 && !current.validEnd; guard += 1) {
    const nextType = current.defaultType;
    if (!nextType) break;
    const child = defaultNodeOfType(nextType, depth);
    if (!child) break;
    children.push(child);
    const next = current.matchType(nextType);
    if (!next) break;
    current = next;
  }
  return Fragment.fromArray(children);
}

function buildNodeContent(
  schema: Schema,
  item: ToolbarInsertNodeItem,
  nodeType: NodeType
): Fragment {
  if (item.content !== undefined) {
    if (typeof item.content === 'string') {
      const container = document.createElement('div');
      container.innerHTML = item.content;
      return DOMParser.fromSchema(schema).parseSlice(container).content;
    }
    return Fragment.fromArray(item.content.map((json) => ProseMirrorNode.fromJSON(schema, json)));
  }
  if (nodeType.isLeaf) return Fragment.empty;
  return fillDefaultContent(nodeType.contentMatch, 0);
}

export function insertConfiguredNode(
  view: EditorView,
  item: ToolbarInsertNodeItem,
  formValues?: Record<string, unknown>
): boolean {
  const schema = view.state.schema;
  const nodeType = schema.nodes[item.nodeType];
  if (!nodeType) {
    message.error(`未找到节点类型 "${item.nodeType}"，请确认已通过 customNodes 注册`);
    return false;
  }

  const attrs: Record<string, unknown> = {
    ...(item.attrs || {}),
    ...(formValues || {}),
  };
  Object.keys(attrs).forEach((key) => {
    if (attrs[key] === undefined) delete attrs[key];
  });

  let node: ProseMirrorNode;
  try {
    const content = buildNodeContent(schema, item, nodeType);
    node = nodeType.createChecked(attrs, content);
  } catch {
    message.error('插入节点失败：属性或子内容不符合节点定义');
    return false;
  }

  const { from, to } = view.state.selection;
  try {
    const tr = view.state.tr.replace(from, to, new Slice(Fragment.from(node), 0, 0)).scrollIntoView();
    view.dispatch(tr);
  } catch {
    try {
      view.dispatch(view.state.tr.replaceSelectionWith(node, false).scrollIntoView());
    } catch {
      message.error('当前光标位置不支持插入该节点');
      return false;
    }
  }

  if (!nodeType.isLeaf) {
    try {
      const pos = Math.min(from + 1, view.state.doc.content.size);
      const tr = view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(pos), 1));
      view.dispatch(tr);
    } catch {
      // 光标定位失败不影响已插入的节点
    }
  }
  view.focus();
  return true;
}
