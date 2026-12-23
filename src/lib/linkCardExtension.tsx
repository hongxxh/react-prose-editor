import React, { useEffect, useRef, useState } from 'react';
import { Input, message, Modal } from '../ui';
import { LinkOutlined } from '../ui/icons';
import { Fragment, NodeSpec, Slice } from 'prosemirror-model';
import { Command, Plugin, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { defineExtension, RichExtension, RichExtensionContext } from './extension';
import { normalizeUrl } from './html';
import { ToolbarItem } from './Toolbar';

export interface LinkCardMeta {
  url: string;
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
}

export interface LinkCardExtensionOptions {
  /** 外部链接元数据抓取工具（通常由业务后端/接口提供，避免浏览器 CORS 限制）；支持同步或异步 */
  fetchLinkMeta?: (url: string) => Partial<LinkCardMeta> | Promise<Partial<LinkCardMeta>>;
  /** 插入卡片或粘贴转卡片后自动调用 fetchLinkMeta 补全标题/封面/描述，默认 true（仅在配置了 fetchLinkMeta 时生效） */
  autoFillMeta?: boolean;
  /** 粘贴纯文本 URL 时的行为：'ask' 弹窗询问（默认） / 'card' 直接转卡片 / 'link' 普通超链接文本 */
  pasteBehavior?: 'ask' | 'card' | 'link';
  /** 鼠标悬停文档内超链接时显示链接预览浮层（支持预览卡片与一键转卡片），默认 true */
  hoverPreview?: boolean;
  /** 是否显示工具栏「链接卡片」按钮（key 为 'linkCard'），默认 true */
  toolbar?: boolean;
  /** 链接卡片节点类型名，默认 'link_card' */
  nodeName?: string;
}

function safeUrl(url: string): string {
  const clean = normalizeUrl(url || '', true) || normalizeUrl(url || '');
  return clean || '';
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname || url;
  } catch {
    return url;
  }
}

function buildCardNodeSpec(nodeName: string): NodeSpec {
  return {
    group: 'block',
    atom: true,
    selectable: true,
    draggable: true,
    attrs: {
      url: { default: '' },
      title: { default: '' },
      description: { default: null },
      image: { default: null },
      siteName: { default: null },
    },
    parseDOM: [
      {
        tag: `div[data-type="${nodeName}"][data-url]`,
        getAttrs: (dom) => ({
          url: (dom as HTMLElement).getAttribute('data-url') || '',
          title: (dom as HTMLElement).getAttribute('data-title') || '',
          description: (dom as HTMLElement).getAttribute('data-description') || null,
          image: (dom as HTMLElement).getAttribute('data-image') || null,
          siteName: (dom as HTMLElement).getAttribute('data-site') || null,
        }),
      },
    ],
    toDOM: (node) => {
      const div = document.createElement('div');
      div.setAttribute('data-type', nodeName);
      div.setAttribute('data-url', String(node.attrs.url || ''));
      div.setAttribute('data-title', String(node.attrs.title || ''));
      if (node.attrs.description) div.setAttribute('data-description', String(node.attrs.description));
      if (node.attrs.image) div.setAttribute('data-image', String(node.attrs.image));
      if (node.attrs.siteName) div.setAttribute('data-site', String(node.attrs.siteName));
      div.className = 're-link-card';
      const a = document.createElement('a');
      const href = safeUrl(String(node.attrs.url || ''));
      if (href) {
        a.setAttribute('href', href);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
      }
      a.textContent = String(node.attrs.title || node.attrs.url || '');
      div.appendChild(a);
      return { dom: div };
    },
  };
}

export function insertLinkCard(
  url: string,
  meta: Partial<LinkCardMeta> = {},
  options: { nodeName?: string } = {}
): Command {
  const clean = safeUrl(url);
  if (!clean) return () => false;
  return (state, dispatch) => {
    const nodeName = options.nodeName || 'link_card';
    const type = state.schema.nodes[nodeName];
    const para = state.schema.nodes.paragraph;
    if (!type || !para) return false;
    let node;
    try {
      node = type.createChecked({
        url: clean,
        title: meta.title || clean,
        description: meta.description || null,
        image: meta.image || null,
        siteName: meta.siteName || null,
      });
    } catch {
      return false;
    }
    const trailingPara = para.create();
    const { from, to } = state.selection;
    // 先删除待替换内容再在空点插入块级切片，避免闭合块切片替换行内文本时 Fitter 保留原文本
    const tr = state.tr.delete(from, to);
    const insPos = Math.min(tr.mapping.map(from, -1), tr.doc.content.size);
    tr.replace(insPos, insPos, new Slice(Fragment.fromArray([node, trailingPara]), 0, 0)).scrollIntoView();
    const cursorPos = Math.min(insPos + node.nodeSize + 1, tr.doc.content.size);
    tr.setSelection(TextSelection.near(tr.doc.resolve(cursorPos), 1));
    if (dispatch) dispatch(tr);
    return true;
  };
}

function applyMetaAtNearPosition(
  view: EditorView,
  nodeName: string,
  approxPos: number,
  url: string,
  meta: Partial<LinkCardMeta>
) {
  const doc = view.state.doc;
  let foundPos: number | null = null;
  const start = Math.max(0, approxPos - 5000);
  const end = Math.min(doc.content.size, approxPos + 5000);
  doc.nodesBetween(start, end, (node, pos) => {
    if (foundPos !== null) return false;
    if (node.type.name === nodeName && node.attrs.url === url) foundPos = pos;
    return true;
  });
  if (foundPos === null) return;
  const current = doc.nodeAt(foundPos);
  if (!current) return;
  const patch: Record<string, unknown> = {};
  (['title', 'description', 'image', 'siteName'] as const).forEach((k) => {
    const val = meta[k];
    if (val !== undefined && val !== null && val !== '') patch[k] = val;
  });
  if (Object.keys(patch).length > 0) {
    view.dispatch(view.state.tr.setNodeMarkup(foundPos, undefined, { ...current.attrs, ...patch }));
  }
}

function fetchAndPatchCard(
  view: EditorView,
  nodeName: string,
  approxPos: number,
  url: string,
  options: LinkCardExtensionOptions
) {
  if (!options.fetchLinkMeta || options.autoFillMeta === false) return;
  Promise.resolve(options.fetchLinkMeta(url))
    .then((meta) => {
      if (!meta) return;
      applyMetaAtNearPosition(view, nodeName, approxPos, url, meta);
    })
    .catch(() => {
      // 元数据抓取失败不阻塞卡片使用
    });
}

function findNodePosByUrl(doc: EditorView['state']['doc'], nodeName: string, url: string): number | null {
  let result: number | null = null;
  doc.descendants((node, pos) => {
    if (result !== null) return false;
    if (node.type.name === nodeName && node.attrs.url === url) result = pos;
    return true;
  });
  return result;
}

function openLinkUrlModal(title: string, initialUrl: string, onSubmit: (url: string) => void) {
  const draft = { url: initialUrl };
  const handle = Modal.confirm({
    title,
    width: 520,
    okText: '确定',
    cancelText: '取消',
    className: 're-link-card-url-modal',
    content: (
      <div>
        <div style={{ marginBottom: 8, color: '#666' }}>链接 URL</div>
        <Input
          autoFocus
          placeholder="https://example.com/article"
          defaultValue={initialUrl}
          onChange={(e) => {
            draft.url = e.target.value;
          }}
        />
      </div>
    ),
    onOk: () => {
      const url = safeUrl(draft.url.trim());
      if (!url) {
        message.warning('请输入合法的 http(s) 链接地址');
        return true;
      }
      onSubmit(url);
      handle.destroy();
      return true;
    },
  });
}

function insertPlainLinkText(view: EditorView, url: string) {
  const linkType = view.state.schema.marks.link;
  const { from, to } = view.state.selection;
  let tr = view.state.tr.insertText(url, from, to);
  if (linkType) {
    tr = tr.addMark(from, from + url.length, linkType.create({ href: url, target: '_blank' }));
  }
  view.dispatch(tr.scrollIntoView());
  view.focus();
}

function insertBlockCardAtRange(view: EditorView, from: number, to: number, nodeName: string, url: string): number | null {
  const type = view.state.schema.nodes[nodeName];
  if (!type) return null;
  const cardNode = type.createChecked({ url, title: url });
  try {
    // 先把选区移动到待替换区间再执行块级插入命令，确保光标正确落到卡片后的段落中
    const tr = view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to));
    view.dispatch(tr);
    const inserted = insertLinkCard(url)(view.state, view.dispatch, view);
    if (!inserted) return null;
    return view.state.doc.nodeAt(from)?.type.name === nodeName
      ? from
      : findNodePosByUrl(view.state.doc, nodeName, url);
  } catch {
    return null;
  }
}

interface CardNodeViewData {
  url: string;
  title: string;
  description: string | null;
  image: string | null;
  siteName: string | null;
}

function paintCardDom(dom: HTMLElement, data: CardNodeViewData) {
  dom.innerHTML = '';

  const thumb = document.createElement('div');
  thumb.className = 're-link-card-thumb';
  if (data.image) {
    const img = document.createElement('img');
    img.src = data.image;
    img.alt = '';
    thumb.appendChild(img);
  } else {
    thumb.textContent = '🔗';
  }

  const body = document.createElement('div');
  body.className = 're-link-card-body';
  const titleEl = document.createElement('div');
  titleEl.className = 're-link-card-title';
  titleEl.textContent = data.title || data.url;
  body.appendChild(titleEl);

  if (data.description) {
    const desc = document.createElement('div');
    desc.className = 're-link-card-desc';
    desc.textContent = data.description;
    body.appendChild(desc);
  }
  const site = document.createElement('div');
  site.className = 're-link-card-site';
  site.textContent = data.siteName ? `${data.siteName} · ${hostOf(data.url)}` : hostOf(data.url);
  body.appendChild(site);

  const open = document.createElement('a');
  open.className = 're-link-card-open';
  const href = safeUrl(data.url);
  if (href) {
    open.href = href;
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
  }
  open.title = '在新标签页打开链接';
  open.textContent = '↗';

  dom.appendChild(thumb);
  dom.appendChild(body);
  dom.appendChild(open);
}

interface HoverLinkInfo {
  url: string;
  left: number;
  top: number;
}

interface LinkHoverBridge {
  onEnter?: (url: string, rect: { left: number; top: number; bottom: number }) => void;
  onLeave?: () => void;
}

function LinkHoverOverlay({
  ctx,
  nodeName,
  bridge,
  options,
}: {
  ctx: RichExtensionContext;
  nodeName: string;
  bridge: LinkHoverBridge;
  options: LinkCardExtensionOptions;
}) {
  const [hover, setHover] = useState<HoverLinkInfo | null>(null);
  const [meta, setMeta] = useState<LinkCardMeta | null>(null);
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const metaCache = useRef<Map<string, LinkCardMeta>>(new Map());
  const pendingAnchor = useRef<{ url: string; rect: { left: number; top: number; bottom: number } } | null>(null);

  useEffect(() => {
    bridge.onEnter = (url, rect) => {
      if (showTimer.current) clearTimeout(showTimer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
      pendingAnchor.current = { url, rect };
      showTimer.current = setTimeout(() => {
        const info = pendingAnchor.current;
        if (!info) return;
        const estHeight = 170;
        const top = info.rect.bottom + 6 + estHeight > window.innerHeight
          ? Math.max(8, info.rect.top - estHeight - 6)
          : info.rect.bottom + 6;
        const left = Math.max(8, Math.min(info.rect.left, window.innerWidth - 312));
        setHover({ url: info.url, left, top });
        const cached = metaCache.current.get(info.url);
        if (cached) {
          setMeta(cached);
        } else if (options.fetchLinkMeta) {
          setMeta(null);
          Promise.resolve(options.fetchLinkMeta(info.url))
            .then((m) => {
              const full = { ...m, url: info.url };
              metaCache.current.set(info.url, full);
              if (pendingAnchor.current?.url === info.url) setMeta(full);
            })
            .catch(() => {});
        } else {
          setMeta(null);
        }
      }, 300);
    };
    bridge.onLeave = () => {
      if (showTimer.current) clearTimeout(showTimer.current);
      pendingAnchor.current = null;
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => setHover(null), 180);
    };
    return () => {
      bridge.onEnter = undefined;
      bridge.onLeave = undefined;
      if (showTimer.current) clearTimeout(showTimer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [bridge, options]);

  // 文档或选区变化时关闭悬停浮层，避免定位残留
  useEffect(() => {
    setHover(null);
  }, [ctx.state]);

  if (!hover) return null;

  const convertToCard = () => {
    const view = ctx.view;
    if (!view || !view.editable) return;
    const href = safeUrl(hover.url);
    // 在文档中查找 href 匹配的 link mark 连续区间
    const ranges: Array<[number, number]> = [];
    view.state.doc.descendants((node, pos) => {
      if (node.isText) {
        const linkMark = node.marks.find((m) => m.type.name === 'link' && m.attrs.href && safeUrl(String(m.attrs.href)) === href);
        if (linkMark) ranges.push([pos, pos + node.nodeSize]);
      }
      return true;
    });
    if (ranges.length > 0) {
      // 优先找最长且连续的一组区间
      const merged: Array<[number, number]> = [];
      ranges.forEach(([s, e]) => {
        const last = merged[merged.length - 1];
        if (last && last[1] === s) last[1] = e;
        else merged.push([s, e]);
      });
      const longest = merged.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
      const pos = insertBlockCardAtRange(view, longest[0], longest[1], nodeName, href);
      if (pos !== null) {
        fetchAndPatchCard(view, nodeName, pos, href, options);
        setHover(null);
        return;
      }
    }
    message.info('未在文档中定位到该链接文本，可直接使用工具栏按钮插入链接卡片');
  };

  return (
    <div
      className="re-link-hover-preview"
      style={{ position: 'fixed', left: hover.left, top: hover.top, zIndex: 1050 }}
      onMouseEnter={() => {
        if (hideTimer.current) clearTimeout(hideTimer.current);
      }}
      onMouseLeave={() => bridge.onLeave?.()}
    >
      {meta && (meta.title || meta.description) ? (
        <div className="re-link-hover-meta">
          <div className="re-link-card-title">{meta.title || hover.url}</div>
          {meta.description && <div className="re-link-card-desc">{meta.description}</div>}
        </div>
      ) : (
        <div className="re-link-hover-url">{hover.url}</div>
      )}
      <div className="re-link-hover-actions">
        <a href={safeUrl(hover.url)} target="_blank" rel="noopener noreferrer" className="re-link-hover-btn">
          打开链接
        </a>
        {ctx.view?.editable && (
          <button type="button" className="re-link-hover-btn re-link-to-card-btn" onClick={convertToCard}>
            转为链接卡片
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * 创建「链接卡片」功能插件包（同样基于统一 RichExtension 协议：nodes + plugins + toolbarItems + renderOverlay）。
 */
export function createLinkCardExtension(options: LinkCardExtensionOptions = {}): RichExtension {
  const nodeName = options.nodeName || 'link_card';
  const hoverBridge: LinkHoverBridge = {};

  const mainPlugin = new Plugin({
    props: {
      handlePaste(view, event) {
        if (!view.editable || options.pasteBehavior === 'link') return false;
        const dt = event.clipboardData;
        if (!dt || dt.files.length > 0) return false;
        const text = (dt.getData('text/plain') || '').trim();
        if (!/^https?:\/\/\S+$/i.test(text)) return false;
        if (dt.getData('text/html').replace(/<!--[\s\S]*?-->/g, '').trim()) return false;
        const clean = safeUrl(text);
        if (!clean) return false;

        const doInsertCard = () => {
          const approxPos = view.state.selection.from;
          if (insertLinkCard(clean, { title: clean }, { nodeName })(view.state, view.dispatch)) {
            fetchAndPatchCard(view, nodeName, approxPos, clean, options);
            view.focus();
            return true;
          }
          return false;
        };

        if (options.pasteBehavior === 'card') {
          if (!doInsertCard()) return false;
          event.preventDefault();
          return true;
        }

        // 默认 'ask'：弹窗让用户选择卡片还是普通链接文本
        event.preventDefault();
        const handle = Modal.confirm({
          title: '粘贴链接',
          width: 480,
          content: `是否将链接「${clean}」转换为链接卡片？`,
          okText: '转为链接卡片',
          cancelText: '普通链接文本',
          className: 're-link-paste-modal',
          onOk: () => {
            doInsertCard();
            handle.destroy();
            return true;
          },
          onCancel: () => {
            insertPlainLinkText(view, clean);
            handle.destroy();
            return true;
          },
        });
        return true;
      },
      handleDOMEvents: {
        mouseover(view, event) {
          if (!options.hoverPreview && options.hoverPreview !== undefined) return false;
          if (!hoverBridge.onEnter) return false;
          const target = event.target as HTMLElement | null;
          const anchor = target && typeof target.closest === 'function' ? target.closest('a[href]') : null;
          if (!anchor || !view.dom.contains(anchor)) return false;
          const href = safeUrl(anchor.getAttribute('href') || '');
          if (!href) return false;
          const rect = anchor.getBoundingClientRect();
          hoverBridge.onEnter(href, { left: rect.left, top: rect.top, bottom: rect.bottom });
          return false; // 不消费鼠标事件，保留正常编辑器行为
        },
        mouseout(view, event) {
          const target = event.target as HTMLElement | null;
          const anchor = target && typeof target.closest === 'function' ? target.closest('a[href]') : null;
          if (!anchor || !view.dom.contains(anchor)) return false;
          const related = (event.relatedTarget as HTMLElement | null) || null;
          if (related && anchor.contains(related)) return false; // 仍在同一个 <a> 内移动
          hoverBridge.onLeave?.();
          return false;
        },
      },
    },
  });

  const cardNodeSpec = buildCardNodeSpec(nodeName);

  const nodeViewPlugin = new Plugin({
    props: {
      nodeViews: {
        [nodeName]: (node, view, getPos) => {
          let current = node;
          const dom = document.createElement('div');
          dom.className = 're-link-card';
          dom.setAttribute('data-type', nodeName);
          const refresh = (n: typeof current) => {
            dom.setAttribute('data-url', String(n.attrs.url || ''));
            dom.setAttribute('data-title', String(n.attrs.title || ''));
            if (n.attrs.description) dom.setAttribute('data-description', String(n.attrs.description));
            else dom.removeAttribute('data-description');
            paintCardDom(dom, {
              url: String(n.attrs.url || ''),
              title: String(n.attrs.title || ''),
              description: n.attrs.description ? String(n.attrs.description) : null,
              image: n.attrs.image ? String(n.attrs.image) : null,
              siteName: n.attrs.siteName ? String(n.attrs.siteName) : null,
            });
          };
          refresh(current);
          dom.ondblclick = (event) => {
            if (!view.editable) return;
            event.preventDefault();
            openLinkUrlModal('编辑链接卡片', String(current.attrs.url || ''), (url) => {
              const pos = typeof getPos === 'function' ? getPos() : undefined;
              if (pos === undefined) return;
              view.dispatch(view.state.tr.setNodeMarkup(pos, undefined, {
                ...current.attrs,
                url,
                title: current.attrs.title && current.attrs.title !== current.attrs.url ? current.attrs.title : url,
              }));
              fetchAndPatchCard(view, nodeName, pos, url, options);
            });
          };
          return {
            dom,
            update(updated) {
              if (updated.type !== current.type) return false;
              current = updated;
              refresh(current);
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
        key: 'linkCard',
        title: '插入链接卡片',
        icon: <LinkOutlined />,
        onClick: (view) => {
          if (!view.editable) return;
          openLinkUrlModal('插入链接卡片', '', (url) => {
            const approxPos = view.state.selection.from;
            if (insertLinkCard(url, { title: url }, { nodeName })(view.state, view.dispatch)) {
              fetchAndPatchCard(view, nodeName, approxPos, url, options);
              view.focus();
            } else {
              message.error('当前位置不支持插入链接卡片');
            }
          });
        },
      }];

  return defineExtension({
    name: 'linkCard',
    nodes: { [nodeName]: cardNodeSpec },
    plugins: [mainPlugin, nodeViewPlugin],
    toolbarItems,
    renderOverlay: options.hoverPreview === false
      ? undefined
      : (ctx: RichExtensionContext) => (
          <LinkHoverOverlay ctx={ctx} nodeName={nodeName} bridge={hoverBridge} options={options} />
        ),
  });
}
