import katex from 'katex';
import MarkdownIt from 'markdown-it';
import TurndownService from 'turndown';

type MarkdownItInstance = InstanceType<typeof MarkdownIt>;

const escapeHtml = (text: string) => text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export function katexRenderHtml(latex: string, displayMode: boolean): string {
  return katex.renderToString(latex, {
    throwOnError: false,
    displayMode,
    trust: false,
    strict: 'warn',
  });
}

export function renderFormulasInHtml(html: string): string {
  const container = document.createElement('div');
  container.innerHTML = html;
  container.querySelectorAll('[data-type="formula"], [data-type="formula_block"]').forEach((el) => {
    const block = el.getAttribute('data-type') === 'formula_block';
    const latex = el.getAttribute('data-latex') || '';
    try {
      (el as HTMLElement).innerHTML = katexRenderHtml(latex, block);
    } catch {
      // 保留原内容
    }
  });
  // 同步在右侧预览面板渲染链接卡片外观
  container.querySelectorAll('[data-type="link_card"]').forEach((el) => {
    const div = el as HTMLElement;
    const url = div.getAttribute('data-url') || '';
    const title = div.getAttribute('data-title') || url;
    const desc = div.getAttribute('data-description') || '';
    div.innerHTML = `<div class="re-link-card-body"><div class="re-link-card-title"></div><div class="re-link-card-desc"></div><div class="re-link-card-site">${url.replace(/</g, '&lt;')}</div></div>`;
    const t = div.querySelector('.re-link-card-title') as HTMLElement;
    const d = div.querySelector('.re-link-card-desc') as HTMLElement;
    t.textContent = title;
    d.textContent = desc;
  });
  return container.innerHTML;
}

/** markdown-it 插件：让外部 Markdown 中的 $...$ / $$...$$ 直接输出公式扩展能识别的 HTML 节点 */
function markdownItFormulaPlugin(md: MarkdownItInstance) {
  md.inline.ruler.before('escape', 'math_inline', (state, silent) => {
    const start = state.pos;
    const max = state.posMax;
    if (state.src.charCodeAt(start) !== 0x24 || start + 2 >= max) return false; // '$'
    const prevChar = start > 0 ? state.src[start - 1] : '';
    const nextChar = state.src[start + 1];
    if (nextChar === ' ' || nextChar === '\n' || nextChar === '$' || prevChar === '\\') return false;

    let pos = start + 1;
    while (pos < max) {
      const code = state.src.charCodeAt(pos);
      if (code === 0x0a) return false; // 跨行不识别行内公式
      if (code === 0x24) { // '$'
        if (state.src[pos - 1] === '\\') { pos += 1; continue; }
        const after = state.src[pos + 1] || '';
        const inner = state.src.slice(start + 1, pos);
        if (inner.endsWith(' ') || /^\d+$/.test(after)) { pos += 1; continue; }
        if (!silent) {
          const token = state.push('math_inline', 'span', 0);
          token.content = inner;
          token.markup = '$';
        }
        state.pos = pos + 1;
        return true;
      }
      pos += 1;
    }
    return false;
  });

  md.renderer.rules.math_inline = (tokens, idx) => {
    const latex = tokens[idx].content;
    return `<span data-type="formula" data-latex="${escapeHtml(latex)}">${escapeHtml(latex)}</span>`;
  };

  md.block.ruler.before('fence', 'math_block', (state, startLine, endLine, silent) => {
    const start = state.bMarks[startLine] + state.tShift[startLine];
    const max = state.eMarks[startLine];
    if (max - start < 2 || state.src.slice(start, start + 2) !== '$$') return false;

    const sameLine = state.src.slice(start + 2, max);
    let content = '';
    let nextLine = startLine + 1;
    if (sameLine.endsWith('$$') && sameLine.length >= 4 && sameLine.slice(0, -2).indexOf('$$') === -1) {
      content = sameLine.slice(0, -2).trim();
    } else {
      const lines = [sameLine];
      let found = false;
      while (nextLine < endLine) {
        const lineStart = state.bMarks[nextLine] + state.tShift[nextLine];
        const lineEnd = state.eMarks[nextLine];
        const lineText = state.src.slice(lineStart, lineEnd);
        if (lineText.trim() === '$$' || lineText.trim().endsWith('$$')) {
          const trimmed = lineText.trim();
          lines.push(trimmed.slice(0, -2));
          nextLine += 1;
          found = true;
          break;
        }
        lines.push(lineText);
        nextLine += 1;
      }
      if (!found) return false;
      content = lines.join('\n').trim();
    }

    if (silent) return true;
    const token = state.push('math_block', 'div', 0);
    token.block = true;
    token.content = content;
    token.map = [startLine, nextLine];
    token.markup = '$$';
    state.line = nextLine;
    return true;
  }, {
    alt: ['paragraph', 'reference', 'blockquote'],
  });

  md.renderer.rules.math_block = (tokens, idx) => {
    const latex = tokens[idx].content;
    return `<div data-type="formula_block" data-latex="${escapeHtml(latex)}">${escapeHtml(latex)}</div>`;
  };
}

export const markdownParser = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: false,
});
markdownParser.use(markdownItFormulaPlugin);

export const turndownService = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
  emDelimiter: '*',
});

// 表格保留原 HTML（Markdown 支持内嵌 HTML），避免默认 Turndown 把表格结构拆散
turndownService.keep(['table', 'video']);

turndownService.addRule('re-formula-inline', {
  filter: (node) => node.nodeName === 'SPAN' && node.getAttribute('data-type') === 'formula',
  replacement: (_content, node) => {
    const latex = (node as HTMLElement).getAttribute('data-latex') || '';
    return `$${latex}$`;
  },
});

turndownService.addRule('re-formula-block', {
  filter: (node) => node.nodeName === 'DIV' && node.getAttribute('data-type') === 'formula_block',
  replacement: (_content, node) => {
    const latex = (node as HTMLElement).getAttribute('data-latex') || '';
    return `\n\n$$\n${latex}\n$$\n\n`;
  },
});

export const SAMPLE_MARKDOWN = `# Markdown 与公式插件示例

这是一段包含行内公式 $E = mc^2$ 和 **加粗文本** 的内容，也可以包含价格符号 $10 和 $20 不会被误伤。

## 质能方程（块级公式）

$$
\\int_0^1 x^2 \\, dx = \\frac{1}{3}
$$

- 支持列表项一
- 支持列表项二

> 引用：支持直接从剪贴板粘贴纯文本 Markdown 自动转换。

[链接示例](https://www.example.com)
`;
