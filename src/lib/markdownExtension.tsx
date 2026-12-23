import React, { useState } from 'react';
import { Button, Input, message, Modal, Radio } from '../ui';
import { ExportOutlined, FileMarkdownOutlined } from '../ui/icons';
import { wrapIn } from 'prosemirror-commands';
import { wrapInList } from 'prosemirror-schema-list';
import { Plugin, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { RichExtension } from './extension';
import { insertNode as insertNodeCommand, replaceDocument } from './commands';
import { htmlToDoc, docToHtml } from './html';
import { ToolbarItem } from './Toolbar';

export interface MarkdownExtensionOptions {
  /**
   * Markdown -> HTML 转换函数（引入外部工具，如 markdown-it 的 md.render 或 marked.parse）。
   * 用于纯文本粘贴转富文本与工具栏「导入 Markdown」。
   */
  markdownToHtml?: (markdown: string) => string;
  /** HTML -> Markdown 转换函数（引入外部工具，如 turndown 实例的 td.turndown） */
  htmlToMarkdown?: (html: string) => string;
  /** 工具栏按钮：默认 'both'（按已注入的转换能力自动显示）；false 隐藏全部按钮 */
  toolbar?: boolean | 'both' | 'import' | 'export';
  /** 自定义外部导入界面（如业务自己的上传 .md 文件弹窗）；不传则使用内置 Markdown 输入弹窗 */
  onImportMarkdown?: (params: {
    view: EditorView;
    insertAtCursor: (markdown: string) => boolean;
    replaceAll: (markdown: string) => boolean;
  }) => void;
  /** 自定义导出结果处理（如下载 .md 文件、推送到业务接口）；不传则内置弹窗展示并支持一键复制/下载 */
  onExportMarkdown?: (markdown: string, view: EditorView) => void;
  /** 纯文本粘贴时自动识别 Markdown 并转为富文本，默认 true */
  pasteMarkdown?: boolean;
  /** 自定义 Markdown 文本识别规则；默认使用内置的保守特征检测（避免误伤普通文本粘贴） */
  isMarkdown?: (text: string) => boolean;
  /** 开启 Typora 式输入规则（# 标题、- 列表、> 引用、``` 代码块、**粗体**、$行内公式$），默认 false */
  inputRules?: boolean;
  /** inputRules 中 $...$ 行内公式使用的节点名，默认 'formula'（对应公式扩展插件包的默认节点名） */
  formulaNodeName?: string;
}

/** 内置保守 Markdown 特征检测 */
export function looksLikeMarkdown(text: string): boolean {
  if (!text || !text.trim()) return false;
  return (
    /^#{1,6}\s+\S/m.test(text) ||
    /^\s*[-*+]\s+\S/m.test(text) ||
    /^\s*\d+\.\s+\S/m.test(text) ||
    /^\s*>\s+\S/m.test(text) ||
    /```[\s\S]*```/.test(text) ||
    /^\s*\|.*\|.*\|/m.test(text) ||
    /\*\*[^*\n]+\*\*/.test(text) ||
    /__[^_\n]+__/.test(text) ||
    /!?\[[^\]\n]+\]\([^)\s]+\)/.test(text)
  );
}

function insertHtmlAtCursor(view: EditorView, html: string): boolean {
  try {
    const ok = insertNodeCommand(html)(view.state, view.dispatch, view);
    if (ok) view.focus();
    return ok;
  } catch {
    return false;
  }
}

function replaceAllHtml(view: EditorView, html: string): boolean {
  try {
    const ok = replaceDocument(html)(view.state, view.dispatch, view);
    if (ok) view.focus();
    return ok;
  } catch {
    return false;
  }
}

function markdownToHtmlSafe(options: MarkdownExtensionOptions, md: string): string | null {
  if (!options.markdownToHtml) {
    message.warning('未配置 markdownToHtml 转换函数，请通过外部工具（如 markdown-it / marked）注入');
    return null;
  }
  try {
    return options.markdownToHtml(md);
  } catch {
    message.error('Markdown 解析失败，请检查转换函数或输入内容');
    return null;
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 回退到 execCommand
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

function downloadMarkdown(markdown: string) {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `document-${Date.now()}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function MarkdownImportBody({
  onDraftChange,
}: {
  onDraftChange: (draft: { text: string; mode: 'insert' | 'replace' }) => void;
}) {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'insert' | 'replace'>('insert');
  return (
    <div>
      <div style={{ marginBottom: 8 }}>
        <Radio.Group
          value={mode}
          onChange={(e) => {
            const next = e.target.value as 'insert' | 'replace';
            setMode(next);
            onDraftChange({ text, mode: next });
          }}
        >
          <Radio value="insert">插入到当前光标处</Radio>
          <Radio value="replace">替换整篇文档</Radio>
        </Radio.Group>
      </div>
      <Input.TextArea
        autoFocus
        rows={12}
        value={text}
        placeholder={'粘贴或输入 Markdown，例如：\n# 标题\n\n**加粗文字** 与 $E=mc^2$'}
        onChange={(e) => {
          setText(e.target.value);
          onDraftChange({ text: e.target.value, mode });
        }}
      />
    </div>
  );
}

function openDefaultImportModal(
  view: EditorView,
  options: MarkdownExtensionOptions,
  applyMarkdown: (view: EditorView, markdown: string, replace: boolean) => boolean
) {
  const draft: { text: string; mode: 'insert' | 'replace' } = { text: '', mode: 'insert' };
  const handle = Modal.confirm({
    title: '导入 Markdown',
    width: 680,
    okText: '导入',
    cancelText: '取消',
    className: 're-markdown-import-modal',
    content: <MarkdownImportBody onDraftChange={(d) => { draft.text = d.text; draft.mode = d.mode; }} />,
    onOk: () => {
      if (!draft.text.trim()) {
        message.warning('请输入或粘贴 Markdown 内容');
        return true; // 返回 true 保持弹窗打开
      }
      if (!applyMarkdown(view, draft.text, draft.mode === 'replace')) {
        message.error('导入失败：未配置 markdownToHtml 或当前位置不支持插入');
        return true;
      }
      handle.destroy();
      return true;
    },
  });
}

function openDefaultExportModal(markdown: string) {
  Modal.confirm({
    title: '导出 Markdown',
    width: 720,
    okText: '复制并关闭',
    cancelText: '关闭',
    className: 're-markdown-export-modal',
    content: (
      <div>
        <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: '#888' }}>以下为当前文档转换后的 Markdown（外部序列化工具生成）</span>
          <Button size="small" onClick={() => downloadMarkdown(markdown)}>下载 .md 文件</Button>
        </div>
        <Input.TextArea readOnly rows={14} value={markdown} onFocus={(e) => e.target.select()} />
      </div>
    ),
    onOk: () => {
      void copyTextToClipboard(markdown).then((ok) => {
        if (ok) message.success('Markdown 已复制到剪贴板');
      });
    },
  });
}

/** 将单个文本块的输入前缀与 wrapIn / wrapInList 包装合并为一个事务 */
function applyPrefixWrap(
  view: EditorView,
  prefixFrom: number,
  prefixTo: number,
  command: (state: EditorView['state'], dispatch?: (tr: EditorView['state']['tr']) => void) => boolean
): boolean {
  const state = view.state;
  let dispatched = false;
  const ok = command(state, (tr) => {
    const map = tr.mapping;
    const delFrom = map.map(prefixFrom, 1);
    const delTo = map.map(prefixTo, 1);
    const deletedText = tr.doc.textBetween(delFrom, delTo);
    if (deletedText === state.doc.textBetween(prefixFrom, prefixTo)) {
      tr.delete(delFrom, delTo);
    } else {
      return; // 映射结果不符合预期时不执行，交由默认输入处理
    }
    dispatched = true;
    view.dispatch(tr);
  });
  return ok && dispatched;
}

function createInputRulesPlugin(options: MarkdownExtensionOptions): Plugin {
  const formulaNodeName = options.formulaNodeName || 'formula';

  // 空格 / 反引号触发的块级规则放在 handleKeyDown 中（PM 对空格的 beforeinput 特殊处理不会调用 handleTextInput）
  const tryBlockKeyRule = (view: EditorView, key: ' ' | '`'): boolean => {
    if (view.composing || !view.editable) return false;
    const { state } = view;
    const { selection } = state;
    if (!selection.empty) return false;
    const { $from } = selection;
    const from = $from.pos;
    if (!$from.parent.isTextblock || $from.parent.type.spec.code) return false;

    const blockStart = $from.start();
    const before = state.doc.textBetween(blockStart, from, '\n', '\ufffc');
    const nodes = state.schema.nodes;

    if (nodes.paragraph && $from.parent.type === nodes.paragraph && $from.depth > 0) {
      const blockPos = $from.before($from.depth);
      const headingMatch = key === ' ' ? before.match(/^(#{1,6})$/) : null;
      if (headingMatch && nodes.heading) {
        const level = headingMatch[1].length;
        const tr = state.tr
          .delete(blockStart, from)
          .setNodeMarkup(blockPos, nodes.heading, { level, align: null, lineHeight: null, indent: null });
        view.dispatch(tr);
        return true;
      }
      if (key === ' ' && before === '>') {
        return applyPrefixWrap(view, blockStart, from, (s, d) =>
          nodes.blockquote ? wrapIn(nodes.blockquote)(s, d) : false
        );
      }
      if (key === ' ' && nodes.bullet_list && nodes.list_item && /^[-+*]$/.test(before)) {
        return applyPrefixWrap(view, blockStart, from, (s, d) =>
          wrapInList(nodes.bullet_list)(s, d)
        );
      }
      const olMatch = key === ' ' ? before.match(/^(\d+)\.$/) : null;
      if (olMatch && nodes.ordered_list && nodes.list_item) {
        const order = Number(olMatch[1]);
        return applyPrefixWrap(view, blockStart, from, (s, d) =>
          wrapInList(nodes.ordered_list, { order })(s, d)
        );
      }
      if (key === '`' && before === '``' && nodes.code_block) {
        const tr = state.tr
          .delete(blockStart, from)
          .setNodeMarkup(blockPos, nodes.code_block);
        view.dispatch(tr);
        return true;
      }
    }
    return false;
  };

  return new Plugin({
    props: {
      handleKeyDown(view, event) {
        if (event.key !== ' ' && event.key !== '`') return false;
        if (event.ctrlKey || event.metaKey || event.altKey) return false;
        if (tryBlockKeyRule(view, event.key)) {
          event.preventDefault();
          return true;
        }
        return false;
      },
      handleTextInput(view, from, to, text) {
        if (view.composing || !view.editable || from !== to) return false;
        const { state } = view;
        const { $from } = state.selection;
        if (from !== $from.pos || !$from.parent.isTextblock || $from.parent.type.spec.code) return false;

        const blockStart = $from.start();
        const before = state.doc.textBetween(blockStart, from, '\n', '\ufffc');
        const full = before + text;
        const nodes = state.schema.nodes;
        const marks = state.schema.marks;

        // 1. $latex$ 行内公式：输入闭合 $ 时转换（要求定界符内侧无空格，避免 $10 和 $20 误判）
        if (text === '$' && nodes[formulaNodeName]) {
          const openIdx = before.lastIndexOf('$');
          if (openIdx >= 0 && before[openIdx - 1] !== '\\') {
            const latex = before.slice(openIdx + 1);
            if (latex && !latex.includes('$') && latex.trim() === latex) {
              const openPos = blockStart + openIdx;
              try {
                const formulaNode = nodes[formulaNodeName].createChecked({ latex });
                const tr = state.tr.replaceWith(openPos, from, formulaNode);
                const afterPos = Math.min(openPos + formulaNode.nodeSize, tr.doc.content.size);
                tr.setSelection(TextSelection.near(tr.doc.resolve(afterPos), 1));
                view.dispatch(tr);
                return true;
              } catch {
                return false;
              }
            }
          }
        }

        // 2. 行内 **加粗**：输入第二个闭合 * 时转换
        if (text === '*' && marks.strong) {
          const match = full.match(/\*\*([^*]+)\*\*$/);
          if (match) {
            const inner = match[1];
            const matchStart = match.index ?? -1;
            const beforePrefix = matchStart > 0 ? full.slice(0, matchStart) : '';
            if (
              inner.trim() === inner &&
              inner.length > 0 &&
              !beforePrefix.endsWith('*')
            ) {
              const openPos = blockStart + matchStart;
              const innerFrom = openPos + 2;
              const innerTo = from - 1;
              if (innerTo > innerFrom) {
                const tr = state.tr
                  .addMark(innerFrom, innerTo, marks.strong.create())
                  .delete(from - 1, from)
                  .delete(openPos, openPos + 2);
                view.dispatch(tr);
                return true;
              }
            }
          }
        }

        return false;
      },
    },
  });
}

/**
 * 创建 Markdown 功能扩展插件包。
 * 解析器（markdown-it / marked）与导出器（turndown / 自定义）由外部注入，库不捆绑转换库。
 */
export function createMarkdownExtension(options: MarkdownExtensionOptions = {}): RichExtension {
  const plugins: Plugin[] = [];
  const applyMarkdown = (view: EditorView, markdown: string, replace: boolean): boolean => {
    const html = markdownToHtmlSafe(options, markdown);
    if (html === null) return false;
    return replace ? replaceAllHtml(view, html) : insertHtmlAtCursor(view, html);
  };

  if (options.pasteMarkdown !== false) {
    plugins.push(new Plugin({
      props: {
        handlePaste(view, event) {
          if (!view.editable || !options.markdownToHtml) return false;
          const dt = event.clipboardData;
          if (!dt || dt.files.length > 0) return false;
          const plain = dt.getData('text/plain');
          if (!plain || !plain.trim()) return false;
          const htmlPayload = dt.getData('text/html');
          const cleanHtmlPayload = htmlPayload.replace(/<!--[\s\S]*?-->/g, '').trim();
          if (cleanHtmlPayload) return false; // 剪贴板自带富文本 HTML 时保持默认富文本粘贴行为
          const isMd = options.isMarkdown ? options.isMarkdown(plain) : looksLikeMarkdown(plain);
          if (!isMd) return false;

          const html = markdownToHtmlSafe(options, plain);
          if (html === null) return false;
          const doc = htmlToDoc(html, view.state.schema);
          try {
            const tr = view.state.tr.replaceSelection(doc.slice(0, doc.content.size)).scrollIntoView();
            event.preventDefault();
            view.dispatch(tr);
            view.focus();
            return true;
          } catch {
            return false;
          }
        },
      },
    }));
  }

  if (options.inputRules) {
    plugins.push(createInputRulesPlugin(options));
  }

  const toolbarItems: ToolbarItem[] = [];
  const mode = options.toolbar === undefined ? 'both' : options.toolbar;
  if (mode !== false) {
    const showImport = mode === 'both' || mode === 'import' || (mode === true && (options.markdownToHtml || options.onImportMarkdown));
    const showExport = mode === 'both' || mode === 'export' || (mode === true && options.htmlToMarkdown);
    if (showImport && (mode !== 'both' || options.markdownToHtml || options.onImportMarkdown)) {
      toolbarItems.push({
        kind: 'button',
        key: 'markdownImport',
        title: '导入 Markdown',
        icon: <FileMarkdownOutlined />,
        onClick: (view) => {
          if (!view.editable) return;
          if (options.onImportMarkdown) {
            options.onImportMarkdown({
              view,
              insertAtCursor: (md) => applyMarkdown(view, md, false),
              replaceAll: (md) => applyMarkdown(view, md, true),
            });
            return;
          }
          openDefaultImportModal(view, options, applyMarkdown);
        },
      });
    }
    if (showExport && (mode !== 'both' || options.htmlToMarkdown)) {
      toolbarItems.push({
        kind: 'button',
        key: 'markdownExport',
        title: '导出 Markdown',
        icon: <ExportOutlined />,
        onClick: (view) => {
          const html = docToHtml(view.state.doc, view.state.schema);
          let markdown: string;
          try {
            if (!options.htmlToMarkdown) {
              message.warning('请先通过 htmlToMarkdown 配置外部 Markdown 导出工具（如 turndown）');
              return;
            }
            markdown = options.htmlToMarkdown(html);
          } catch {
            message.error('Markdown 导出失败，请检查 htmlToMarkdown 转换函数');
            return;
          }
          if (options.onExportMarkdown) options.onExportMarkdown(markdown, view);
          else openDefaultExportModal(markdown);
        },
      });
    }
  }

  return {
    name: 'markdown',
    plugins,
    toolbarItems,
  };
}
