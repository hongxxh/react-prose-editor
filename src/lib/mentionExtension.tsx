import React, { useEffect, useRef, useState } from 'react';
import { Fragment, NodeSpec, Slice } from 'prosemirror-model';
import { Command, EditorState, Plugin, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { RichExtension, RichExtensionContext, defineExtension } from './extension';
import { ToolbarItem } from './Toolbar';

export interface MentionItem {
  id: string | number;
  label: string;
  avatar?: string;
  description?: string;
}

export interface MentionExtensionOptions {
  /** 触发字符（单个字符），默认 '@'（也可设为 '#' 用于话题等） */
  trigger?: string;
  /** 静态候选列表（与 loadItems 可同时存在，优先使用 loadItems） */
  items?: MentionItem[];
  /** 外部异步/同步搜索工具（如远程接口搜索用户），返回候选数组 */
  loadItems?: (query: string) => MentionItem[] | Promise<MentionItem[]>;
  /** 外部候选数据源返回 Promise 时的加载提示文案，默认 '搜索中…' */
  loadingText?: string;
  /** 无匹配结果提示，默认 '未找到匹配项' */
  emptyText?: string;
  /** 最多展示的候选条数，默认 20 */
  maxItems?: number;
  /** 自定义菜单项 React 渲染 */
  renderMenuItem?: (item: MentionItem, active: boolean) => React.ReactNode;
  /** 自定义编辑器内提及标签渲染（操作 DOM 容器），适合接入外部头像组件等 */
  renderMentionDom?: (container: HTMLElement, item: MentionItem) => void;
  /** 点击文档中已有的提及标签回调（可用于弹出用户名片等外部 UI） */
  onMentionClick?: (item: MentionItem) => void;
  /** 是否显示工具栏 '@' 插入按钮，默认 true（key 为 'mention'） */
  toolbar?: boolean;
  /** 提及节点类型名，默认 'mention' */
  nodeName?: string;
}

interface ActiveTriggerMatch {
  query: string;
  from: number; // 触发字符 '@' 的位置
  to: number;   // 查询文本末尾（光标位置）
}

/** 查找光标前是否处于活跃的触发符输入中（如 '@query'）；邮箱等前接字母数字的场景不会误触发 */
export function findActiveTrigger(
  state: EditorState,
  trigger = '@'
): ActiveTriggerMatch | null {
  const { selection } = state;
  if (!selection.empty || !trigger) return null;
  const { $from } = selection;
  if (!$from.parent.isTextblock || $from.parent.type.spec.code) return null;

  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '￼');
  const idx = before.lastIndexOf(trigger);
  if (idx < 0) return null;
  const query = before.slice(idx + trigger.length);
  if (/[\s\n]/.test(query)) return null;
  if (idx > 0 && /[A-Za-z0-9一-龥]/.test(before[idx - 1])) return null; // 前接文字或字母数字不视为提及起点
  const from = $from.start() + idx;
  return { query, from, to: from + trigger.length + query.length };
}

export function insertMention(
  item: MentionItem,
  options: { trigger?: string; nodeName?: string } = {}
): Command {
  return (state, dispatch) => {
    const nodeName = options.nodeName || 'mention';
    const type = state.schema.nodes[nodeName];
    if (!type) return false;
    const mentionNode = type.createChecked({
      id: item.id,
      label: item.label,
      avatar: item.avatar || null,
    });
    const trailingSpace = state.schema.text(' ');
    const { from, to } = state.selection;
    const content = Fragment.fromArray([mentionNode, trailingSpace]);
    const tr = state.tr.replace(from, to, new Slice(content, 0, 0)).scrollIntoView();
    const cursorPos = Math.min(from + content.size, tr.doc.content.size);
    tr.setSelection(TextSelection.create(tr.doc, cursorPos));
    if (dispatch) dispatch(tr);
    return true;
  };
}

function buildMentionNodeSpec(nodeName: string, options: MentionExtensionOptions): NodeSpec {
  return {
    inline: true,
    group: 'inline',
    atom: true,
    selectable: true,
    attrs: {
      id: { default: '' },
      label: { default: '' },
      avatar: { default: null },
    },
    parseDOM: [
      {
        tag: `span[data-type="${nodeName}"]`,
        getAttrs: (dom) => ({
          id: (dom as HTMLElement).getAttribute('data-id') || '',
          label: (dom as HTMLElement).getAttribute('data-label') || '',
          avatar: (dom as HTMLElement).getAttribute('data-avatar') || null,
        }),
      },
    ],
    toDOM: (node) => {
      const span = document.createElement('span');
      span.setAttribute('data-type', nodeName);
      span.setAttribute('data-id', String(node.attrs.id ?? ''));
      span.setAttribute('data-label', String(node.attrs.label || ''));
      if (node.attrs.avatar) span.setAttribute('data-avatar', String(node.attrs.avatar));
      span.className = 're-mention';
      span.textContent = '@' + String(node.attrs.label || '');
      return { dom: span };
    },
  };
}

function renderMentionContent(dom: HTMLElement, item: MentionItem, trigger: string, options: MentionExtensionOptions) {
  dom.innerHTML = '';
  if (options.renderMentionDom) {
    options.renderMentionDom(dom, item);
    return;
  }
  if (item.avatar) {
    const img = document.createElement('img');
    img.src = item.avatar;
    img.alt = '';
    img.className = 're-mention-avatar';
    dom.appendChild(img);
  }
  dom.appendChild(document.createTextNode(`${trigger}${item.label}`));
}

interface MentionMenuState {
  from: number;
  to: number;
  query: string;
  left: number;
  top: number;
}

interface MentionBridge {
  handleKeyDown?: (view: EditorView, event: KeyboardEvent) => boolean;
}

function MentionOverlay({
  ctx,
  trigger,
  nodeName,
  options,
  bridge,
}: {
  ctx: RichExtensionContext;
  trigger: string;
  nodeName: string;
  options: MentionExtensionOptions;
  bridge: MentionBridge;
}) {
  const [menu, setMenu] = useState<MentionMenuState | null>(null);
  const [items, setItems] = useState<MentionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const dismissedFromRef = useRef<number | null>(null);
  const requestSeqRef = useRef(0);
  const maxItems = options.maxItems || 20;

  // 每次文档/选区更新时重新计算当前 '@' 触发状态（覆盖打字、IME、粘贴、退格、鼠标移动光标等）
  useEffect(() => {
    const view = ctx.view;
    if (!view || !ctx.state || !view.editable) {
      setMenu(null);
      return;
    }
    const match = findActiveTrigger(ctx.state, trigger);
    if (!match) {
      dismissedFromRef.current = null;
      setMenu(null);
      return;
    }
    if (dismissedFromRef.current !== null && dismissedFromRef.current === match.from) {
      return; // 按 Esc 关闭后，在同一触发位置继续输入不自动弹出
    }
    const coords = view.coordsAtPos(match.from);
    const menuHeight = 240;
    const top = coords.bottom + 6 + menuHeight > window.innerHeight
      ? Math.max(8, coords.top - menuHeight - 4)
      : coords.bottom + 6;
    const left = Math.max(8, Math.min(coords.left, window.innerWidth - 312));
    setMenu({ from: match.from, to: match.to, query: match.query, left, top });
  }, [ctx.view, ctx.state, trigger]);

  // 拉取/过滤候选（支持外部异步搜索源）
  useEffect(() => {
    if (!menu) {
      setItems([]);
      setLoading(false);
      return undefined;
    }
    const seq = ++requestSeqRef.current;
    if (options.loadItems) {
      setLoading(true);
      Promise.resolve(options.loadItems(menu.query))
        .then((list) => {
          if (seq !== requestSeqRef.current) return;
          setItems((list || []).slice(0, maxItems));
          setActiveIndex(0);
          setLoading(false);
        })
        .catch(() => {
          if (seq !== requestSeqRef.current) return;
          setItems([]);
          setLoading(false);
        });
      return undefined;
    }
    const q = menu.query.toLowerCase();
    const filtered = (options.items || [])
      .filter((item) => !q || item.label.toLowerCase().includes(q) || String(item.id).toLowerCase().includes(q))
      .slice(0, maxItems);
    setItems(filtered);
    setActiveIndex(0);
    setLoading(false);
    return undefined;
  }, [menu, options, maxItems]);

  const choose = (item: MentionItem) => {
    const view = ctx.view;
    if (!view) return;
    const match = findActiveTrigger(view.state, trigger);
    if (!match) return;
    const type = view.state.schema.nodes[nodeName];
    if (!type) return;
    const mentionNode = type.createChecked({ id: item.id, label: item.label, avatar: item.avatar || null });
    const trailingSpace = view.state.schema.text(' ');
    const content = Fragment.fromArray([mentionNode, trailingSpace]);
    const tr = view.state.tr.replace(match.from, match.to, new Slice(content, 0, 0)).scrollIntoView();
    const cursorPos = Math.min(match.from + content.size, tr.doc.content.size);
    tr.setSelection(TextSelection.create(tr.doc, cursorPos));
    dismissedFromRef.current = null;
    setMenu(null);
    view.dispatch(tr);
    view.focus();
  };

  // 向 PM 插件桥接菜单打开时的按键事件
  useEffect(() => {
    if (!menu) {
      bridge.handleKeyDown = undefined;
      return undefined;
    }
    bridge.handleKeyDown = (view, event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
        return true;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
        return true;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        const item = items[activeIndex];
        if (item) choose(item);
        return true;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        dismissedFromRef.current = menu.from;
        setMenu(null);
        return true;
      }
      return false;
    };
    return () => {
      bridge.handleKeyDown = undefined;
    };
  });

  if (!menu) return null;

  return (
    <div
      className="re-mention-menu"
      data-trigger={trigger}
      style={{ position: 'fixed', left: menu.left, top: menu.top, zIndex: 1050 }}
      role="listbox"
    >
      <div className="re-mention-menu-header">
        {loading ? options.loadingText || '搜索中…' : `${trigger}${menu.query || ''}`}
      </div>
      {items.length === 0 && !loading && (
        <div className="re-mention-empty">{options.emptyText || '未找到匹配项'}</div>
      )}
      {items.map((item, index) => (
        <div
          key={String(item.id)}
          role="option"
          aria-selected={index === activeIndex}
          className={`re-mention-item${index === activeIndex ? ' active' : ''}`}
          onMouseDown={(e) => e.preventDefault()} // 保留编辑器选区
          onMouseEnter={() => setActiveIndex(index)}
          onClick={() => choose(item)}
        >
          {options.renderMenuItem ? (
            options.renderMenuItem(item, index === activeIndex)
          ) : (
            <>
              {item.avatar ? (
                <img src={item.avatar} alt="" className="re-mention-avatar" />
              ) : (
                <span className="re-mention-avatar re-mention-avatar-fallback">
                  {(item.label || '?').slice(0, 1)}
                </span>
              )}
              <span className="re-mention-item-label">{item.label}</span>
              {item.description && <span className="re-mention-item-desc">{item.description}</span>}
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * 创建 '@' 提及功能插件包（同样遵循统一 RichExtension 协议，演示 renderOverlay + PM 插件协同开发方式）。
 * 候选数据可由静态 items 或外部异步搜索源 loadItems 注入。
 */
export function createMentionExtension(options: MentionExtensionOptions = {}): RichExtension {
  const trigger = options.trigger || '@';
  const nodeName = options.nodeName || 'mention';
  const bridge: MentionBridge = {};

  const plugin = new Plugin({
    props: {
      handleKeyDown(view, event) {
        return bridge.handleKeyDown ? bridge.handleKeyDown(view, event) : false;
      },
    },
  });

  const nodeSpec: NodeSpec = buildMentionNodeSpec(nodeName, options);

  const nodeViewPlugin = new Plugin({
    props: {
      nodeViews: {
        [nodeName]: (node) => {
          let current = node;
          const dom = document.createElement('span');
          dom.className = 're-mention';
          dom.setAttribute('data-type', nodeName);
          const refreshAttrs = (n: typeof current) => {
            dom.setAttribute('data-id', String(n.attrs.id));
            dom.setAttribute('data-label', String(n.attrs.label || ''));
            dom.title = `@${n.attrs.label}（单击选中后可 Backspace 整体删除）`;
            renderMentionContent(dom, {
              id: n.attrs.id,
              label: String(n.attrs.label || ''),
              avatar: n.attrs.avatar || undefined,
            }, trigger, options);
          };
          refreshAttrs(current);
          dom.onclick = (event) => {
            if (!options.onMentionClick) return;
            event.stopPropagation();
            options.onMentionClick({
              id: current.attrs.id,
              label: String(current.attrs.label || ''),
              avatar: current.attrs.avatar || undefined,
            });
          };
          return {
            dom,
            update(updated) {
              if (updated.type !== current.type) return false;
              current = updated;
              refreshAttrs(current);
              return true;
            },
            ignoreMutation: () => true,
            selectNode: () => dom.classList.add('ProseMirror-selectednode'),
            deselectNode: () => dom.classList.remove('ProseMirror-selectednode'),
          };
        },
      },
    },
  });

  const toolbarItems: ToolbarItem[] = options.toolbar === false
    ? []
    : [{
        kind: 'button',
        key: 'mention',
        title: '插入 @ 提及',
        icon: <span style={{ fontWeight: 700, fontSize: 16 }}>@</span>,
        onClick: (view) => {
          if (!view.editable) return;
          const { from, to } = view.state.selection;
          view.dispatch(view.state.tr.insertText(trigger, from, to).scrollIntoView());
          view.focus();
        },
      }];

  return defineExtension({
    name: 'mention',
    nodes: { [nodeName]: nodeSpec },
    plugins: [plugin, nodeViewPlugin],
    toolbarItems,
    renderOverlay: (ctx: RichExtensionContext) => (
      <MentionOverlay
        ctx={ctx}
        trigger={trigger}
        nodeName={nodeName}
        options={options}
        bridge={bridge}
      />
    ),
  });
}
