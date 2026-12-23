import React, { useEffect, useRef, useState } from 'react';
import { Input, message, Modal } from '../ui';
import { Fragment, Node as ProseMirrorNode, NodeSpec, Slice } from 'prosemirror-model';
import { Command, NodeSelection, Plugin, TextSelection } from 'prosemirror-state';
import { EditorView, NodeView } from 'prosemirror-view';
import { RichExtension } from './extension';
import { ToolbarItem } from './Toolbar';

/** 同步返回公式 HTML（如 KaTeX renderToString 的封装） */
export type RenderFormulaHtmlFn = (latex: string, displayMode: boolean) => string;

/**
 * 直接接管容器 DOM 渲染（适合 MathJax typesetPromise 等异步渲染器）；
 * 可返回清理函数，在节点销毁或重绘前调用
 */
export type RenderFormulaIntoFn = (
  container: HTMLElement,
  latex: string,
  displayMode: boolean
) => void | (() => void);

export interface FormulaEditRequest {
  latex: string;
  displayMode: boolean;
  isBlock: boolean;
  isNew: boolean;
  onConfirm: (latex: string) => void;
}

/** 自定义公式编辑工具（如 MathLive / MathQuill / 业务自己的弹窗）；返回 false 可回退到内置默认弹窗 */
export type FormulaEditHandler = (request: FormulaEditRequest) => boolean | void;

export interface FormulaExtensionOptions {
  /** 同步 HTML 渲染器（推荐 KaTeX）；与 renderInto 二选一，都未配置时显示 LaTeX 纯文本兜底 */
  renderHtml?: RenderFormulaHtmlFn;
  /** 容器渲染器（支持异步渲染与卸载清理，如 MathJax）；优先级高于 renderHtml */
  renderInto?: RenderFormulaIntoFn;
  /** 外部公式编辑器（可选）；不传或返回 false 时回退使用内置「LaTeX 输入 + 实时预览」弹窗 */
  editFormula?: FormulaEditHandler;
  /** 工具栏按钮：true/'both' 显示行内与块级两个按钮；'inline' 只显示行内；'block' 只显示块级；false 不显示。默认 true */
  toolbar?: boolean | 'both' | 'inline' | 'block';
  /** 已选中的公式再次单击时打开编辑器（双击同样生效），默认 true */
  clickToEdit?: boolean;
  /** 序列化 HTML 时是否内嵌渲染后的 HTML（默认 false：仅保存轻量标签 + data-latex + LaTeX 文本，减小 value 体积） */
  serializeRenderedHtml?: boolean;
  /** 行内公式节点名，默认 'formula' */
  inlineNodeName?: string;
  /** 块级公式节点名，默认 'formula_block' */
  blockNodeName?: string;
}

const FORMULA_DATA_ATTR = 'data-type';

function formulaHtmlKey(latex: string, displayMode: boolean) {
  return `${displayMode ? '1' : '0'}${latex}`;
}

interface RenderContext {
  options: FormulaExtensionOptions;
  htmlCache: Map<string, string>;
}

function paintFormula(
  container: HTMLElement,
  latex: string,
  displayMode: boolean,
  ctx: RenderContext
): (() => void) | void {
  if (ctx.options.renderInto) {
    container.innerHTML = '';
    if (!latex.trim()) {
      container.textContent = '(空公式)';
      return undefined;
    }
    const cleanup = ctx.options.renderInto(container, latex, displayMode);
    if (ctx.options.serializeRenderedHtml) {
      ctx.htmlCache.set(formulaHtmlKey(latex, displayMode), container.innerHTML);
    }
    return cleanup;
  }
  if (ctx.options.renderHtml && latex.trim()) {
    const html = ctx.options.renderHtml(latex, displayMode);
    container.innerHTML = html;
    ctx.htmlCache.set(formulaHtmlKey(latex, displayMode), html);
    return undefined;
  }
  container.textContent = latex || '(点击输入公式)';
  return undefined;
}

function buildFormulaNodeSpec(
  nodeName: string,
  isBlock: boolean,
  ctx: RenderContext
): NodeSpec {
  const tag = isBlock ? 'div' : 'span';
  return {
    inline: !isBlock,
    group: isBlock ? 'block' : 'inline',
    atom: true,
    selectable: true,
    draggable: isBlock,
    attrs: { latex: { default: '' } },
    parseDOM: [
      {
        tag: `${tag}[${FORMULA_DATA_ATTR}="${nodeName}"]`,
        getAttrs: (dom) => ({
          latex: (dom as HTMLElement).getAttribute('data-latex') || (dom as HTMLElement).textContent || '',
        }),
      },
    ],
    toDOM: (node) => {
      const el = document.createElement(tag);
      el.setAttribute(FORMULA_DATA_ATTR, nodeName);
      el.setAttribute('data-latex', String(node.attrs.latex || ''));
      el.setAttribute('class', isBlock ? 're-formula re-formula-block' : 're-formula re-formula-inline');
      if (isBlock) el.style.textAlign = 'center';
      if (ctx.options.serializeRenderedHtml) {
        const cached = ctx.htmlCache.get(formulaHtmlKey(String(node.attrs.latex || ''), isBlock));
        if (cached) {
          el.innerHTML = cached;
          return { dom: el };
        }
      }
      el.textContent = String(node.attrs.latex || '');
      return { dom: el };
    },
  };
}

export function insertFormula(
  latex: string,
  options: { displayMode?: boolean; inlineNodeName?: string; blockNodeName?: string } = {}
): Command {
  const clean = latex.trim();
  if (!clean) return () => false;
  const displayMode = !!options.displayMode;
  return (state, dispatch) => {
    const nodeName = displayMode
      ? options.blockNodeName || 'formula_block'
      : options.inlineNodeName || 'formula';
    const type = state.schema.nodes[nodeName];
    if (!type) return false;
    let node;
    try {
      node = type.createChecked({ latex: clean });
    } catch {
      return false;
    }
    const { from, to } = state.selection;
    if (!displayMode) {
      const tr = state.tr.replaceSelectionWith(node, false);
      const cursorPos = Math.min(from + node.nodeSize, tr.doc.content.size);
      tr.setSelection(TextSelection.near(tr.doc.resolve(cursorPos), 1)).scrollIntoView();
      if (dispatch) dispatch(tr);
      return true;
    }
    const paraType = state.schema.nodes.paragraph;
    if (!paraType) return false;
    const trailingPara = paraType.create();
    const tr = state.tr
      .replace(from, to, new Slice(Fragment.fromArray([node, trailingPara]), 0, 0))
      .scrollIntoView();
    const cursorPos = Math.min(from + node.nodeSize + 1, tr.doc.content.size);
    tr.setSelection(TextSelection.near(tr.doc.resolve(cursorPos), 1));
    if (dispatch) dispatch(tr);
    return true;
  };
}

interface FormulaModalBodyProps {
  initialLatex: string;
  displayMode: boolean;
  ctx: RenderContext;
  onValueChange: (latex: string) => void;
}

function FormulaModalBody({ initialLatex, displayMode, ctx, onValueChange }: FormulaModalBodyProps) {
  const [latex, setLatex] = useState(initialLatex);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = previewRef.current;
    if (!el) return undefined;
    const cleanup = paintFormula(el, latex, displayMode, ctx);
    return () => {
      if (cleanup) cleanup();
    };
  }, [latex, displayMode, ctx]);

  return (
    <div>
      <div style={{ marginBottom: 6, color: '#666' }}>LaTeX 源码</div>
      <Input.TextArea
        autoFocus
        rows={4}
        value={latex}
        placeholder="例如：E = mc^2"
        onChange={(e) => {
          const next = e.target.value;
          setLatex(next);
          onValueChange(next);
        }}
      />
      <div style={{ marginTop: 12, marginBottom: 6, color: '#666' }}>实时预览</div>
      <div
        ref={previewRef}
        className="re-formula-preview"
        style={{
          minHeight: 56,
          padding: '10px 12px',
          border: '1px solid #f0f0f0',
          borderRadius: 4,
          background: '#fafafa',
          overflowX: 'auto',
          textAlign: displayMode ? 'center' : 'left',
        }}
      />
    </div>
  );
}

function openFormulaEditor(
  params: { latex: string; displayMode: boolean; isBlock: boolean; isNew: boolean },
  ctx: RenderContext,
  applyLatex: (latex: string) => void
) {
  const editHandler = ctx.options.editFormula;
  if (editHandler) {
    const handled = editHandler({
      latex: params.latex,
      displayMode: params.displayMode,
      isBlock: params.isBlock,
      isNew: params.isNew,
      onConfirm: (next) => {
        const trimmed = next.trim();
        if (trimmed) applyLatex(trimmed);
      },
    });
    if (handled !== false) return;
  }

  const draft = { latex: params.latex };
  const handle = Modal.confirm({
    title: `${params.isNew ? '插入' : '编辑'}${params.isBlock ? '块级' : '行内'}公式`,
    width: 640,
    okText: params.isNew ? '插入' : '保存',
    cancelText: '取消',
    className: 're-formula-modal',
    content: (
      <FormulaModalBody
        initialLatex={params.latex}
        displayMode={params.displayMode}
        ctx={ctx}
        onValueChange={(v) => {
          draft.latex = v;
        }}
      />
    ),
    onOk: () => {
      const trimmed = draft.latex.trim();
      if (!trimmed) {
        message.warning('请输入 LaTeX 公式内容');
        return true; // 返回 true 保持弹窗打开
      }
      applyLatex(trimmed);
      handle.destroy();
      return true;
    },
  });
}

type FormulaNodeViewFactory = (
  node: ProseMirrorNode,
  view: EditorView,
  getPos: () => number | undefined
) => NodeView;

function createFormulaNodeView(
  isBlock: boolean,
  ctx: RenderContext
): FormulaNodeViewFactory {
  return (node, view, getPos) => {
    let currentNode = node;
    const tag = isBlock ? 'div' : 'span';
    const dom = document.createElement(tag);
    dom.setAttribute(FORMULA_DATA_ATTR, isBlock
      ? ctx.options.blockNodeName || 'formula_block'
      : ctx.options.inlineNodeName || 'formula');
    dom.setAttribute('data-latex', String(currentNode.attrs.latex || ''));
    dom.className = isBlock ? 're-formula re-formula-block' : 're-formula re-formula-inline';
    if (isBlock) dom.style.textAlign = 'center';

    let cleanup: void | (() => void);
    const renderContent = () => {
      dom.setAttribute('data-latex', String(currentNode.attrs.latex || ''));
      dom.title = `LaTeX: ${currentNode.attrs.latex || ''}（再次点击或双击编辑）`;
      if (cleanup) cleanup();
      cleanup = paintFormula(dom, String(currentNode.attrs.latex || ''), isBlock, ctx);
    };
    renderContent();

    let observer: MutationObserver | null = null;
    if (ctx.options.serializeRenderedHtml) {
      observer = new MutationObserver(() => {
        ctx.htmlCache.set(formulaHtmlKey(String(currentNode.attrs.latex || ''), isBlock), dom.innerHTML);
      });
      observer.observe(dom, { childList: true, subtree: true, characterData: true, attributes: true });
    }

    let selectedBeforeMouseDown = false;
    dom.onmousedown = () => {
      const pos = getPos();
      selectedBeforeMouseDown =
        pos !== undefined &&
        view.state.selection instanceof NodeSelection &&
        view.state.selection.from === pos;
    };
    dom.onclick = (event) => {
      const shouldEdit = ctx.options.clickToEdit !== false && selectedBeforeMouseDown;
      selectedBeforeMouseDown = false;
      if (!shouldEdit || !view.editable) return;
      event.preventDefault();
      event.stopPropagation();
      const pos = getPos();
      if (pos === undefined) return;
      openFormulaEditor(
        {
          latex: String(currentNode.attrs.latex || ''),
          displayMode: isBlock,
          isBlock,
          isNew: false,
        },
        ctx,
        (latex) => {
          const currentPos = getPos();
          if (currentPos === undefined) return;
          view.dispatch(
            view.state.tr.setNodeMarkup(currentPos, undefined, {
              ...currentNode.attrs,
              latex,
            })
          );
          view.focus();
        }
      );
    };

    return {
      dom,
      update(updated) {
        if (updated.type !== currentNode.type) return false;
        const changed = updated.attrs.latex !== currentNode.attrs.latex;
        currentNode = updated;
        if (changed) renderContent();
        return true;
      },
      selectNode() {
        dom.classList.add('ProseMirror-selectednode');
      },
      deselectNode() {
        dom.classList.remove('ProseMirror-selectednode');
      },
      stopEvent() {
        return false;
      },
      ignoreMutation() {
        return true;
      },
      destroy() {
        if (observer) observer.disconnect();
        if (cleanup) cleanup();
      },
    } as NodeView;
  };
}

function selectedPlainText(view: EditorView): string {
  const { from, to, empty } = view.state.selection;
  return empty ? '' : view.state.doc.textBetween(from, to, ' ').trim();
}

/**
 * 创建公式功能扩展插件包。
 * 渲染工具（KaTeX / MathJax / 自定义渲染器）与编辑工具由外部通过 options 注入，库不捆绑任何公式库。
 */
export function createFormulaExtension(options: FormulaExtensionOptions = {}): RichExtension {
  const inlineName = options.inlineNodeName || 'formula';
  const blockName = options.blockNodeName || 'formula_block';
  const ctx: RenderContext = { options, htmlCache: new Map() };
  const inlineNodeView = createFormulaNodeView(false, ctx);
  const blockNodeView = createFormulaNodeView(true, ctx);

  const plugin = new Plugin({
    props: {
      nodeViews: {
        [inlineName]: inlineNodeView,
        [blockName]: blockNodeView,
      },
    },
  });

  const openInsert = (view: EditorView, isBlock: boolean) => {
    if (!view.editable) return;
    const prefill = selectedPlainText(view);
    openFormulaEditor(
      { latex: prefill, displayMode: isBlock, isBlock, isNew: true },
      ctx,
      (latex) => {
        const command = insertFormula(latex, {
          displayMode: isBlock,
          inlineNodeName: inlineName,
          blockNodeName: blockName,
        });
        if (!command(view.state, view.dispatch)) {
          message.error(isBlock ? '当前位置无法插入块级公式' : '当前位置无法插入行内公式');
          return;
        }
        view.focus();
      }
    );
  };

  const inlineIcon = React.createElement(
    'span',
    { style: { fontFamily: 'Georgia, serif', fontSize: 15, fontStyle: 'italic', fontWeight: 600 } },
    'ƒx'
  );
  const blockIcon = React.createElement(
    'span',
    { style: { fontFamily: 'Georgia, serif', fontSize: 17, lineHeight: 1 } },
    '∑'
  );

  const toolbarItems: ToolbarItem[] = [];
  const toolbarMode = options.toolbar === undefined ? true : options.toolbar;
  if (toolbarMode === true || toolbarMode === 'both' || toolbarMode === 'inline') {
    toolbarItems.push({
      kind: 'button',
      key: 'formula',
      title: '插入行内公式 (LaTeX)',
      icon: inlineIcon,
      onClick: (view) => openInsert(view, false),
    });
  }
  if (toolbarMode === true || toolbarMode === 'both' || toolbarMode === 'block') {
    toolbarItems.push({
      kind: 'button',
      key: 'formulaBlock',
      title: '插入块级公式 (LaTeX)',
      icon: blockIcon,
      onClick: (view) => openInsert(view, true),
    });
  }

  return {
    name: 'formula',
    nodes: {
      [inlineName]: buildFormulaNodeSpec(inlineName, false, ctx),
      [blockName]: buildFormulaNodeSpec(blockName, true, ctx),
    },
    plugins: [plugin],
    toolbarItems,
  };
}
