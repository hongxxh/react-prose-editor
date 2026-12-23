import { MarkSpec, NodeSpec, Schema } from 'prosemirror-model';
import { schema as basicSchema } from 'prosemirror-schema-basic';
import { addListNodes } from 'prosemirror-schema-list';
import { tableNodes } from 'prosemirror-tables';

const ALIGN_VALUES = ['left', 'center', 'right', 'justify'];
export const LINE_HEIGHT_VALUES = ['1', '1.15', '1.5', '1.75', '2', '2.5', '3'];
export const PARAGRAPH_INDENT_VALUES = ['2em', '4em'];

function readAlign(dom: HTMLElement) {
  const value = (dom.style && dom.style.textAlign) || '';
  return ALIGN_VALUES.indexOf(value) >= 0 ? value : null;
}

function readLineHeight(dom: HTMLElement) {
  const value = (dom.style && dom.style.lineHeight) || '';
  return LINE_HEIGHT_VALUES.indexOf(value) >= 0 ? value : null;
}

function readParagraphIndent(dom: HTMLElement) {
  const value = (dom.style && dom.style.textIndent) || '';
  return PARAGRAPH_INDENT_VALUES.indexOf(value) >= 0 ? value : null;
}

function blockAttrs(node: { attrs: Record<string, unknown> }) {
  const styles: string[] = [];
  if (node.attrs.align) styles.push(`text-align: ${node.attrs.align}`);
  if (node.attrs.lineHeight) styles.push(`line-height: ${node.attrs.lineHeight}`);
  if (node.attrs.indent) styles.push(`text-indent: ${node.attrs.indent}`);
  return styles.length ? { style: styles.join('; ') } : {};
}

function readBlockAttrs(dom: HTMLElement) {
  return {
    align: readAlign(dom),
    lineHeight: readLineHeight(dom),
    indent: readParagraphIndent(dom),
  };
}

const paragraphSpec: NodeSpec = {
  content: 'inline*',
  group: 'block',
  attrs: { align: { default: null }, lineHeight: { default: null }, indent: { default: null } },
  parseDOM: [
    {
      tag: 'p',
      getAttrs: (dom) => readBlockAttrs(dom as HTMLElement),
    },
  ],
  toDOM: (node) => ['p', blockAttrs(node), 0],
};

const headingSpec: NodeSpec = {
  attrs: { level: { default: 1 }, align: { default: null }, lineHeight: { default: null }, indent: { default: null } },
  content: 'inline*',
  group: 'block',
  defining: true,
  parseDOM: [1, 2, 3, 4, 5, 6].map((level) => ({
    tag: `h${level}`,
    getAttrs: (dom) => ({
      level,
      ...readBlockAttrs(dom as HTMLElement),
    }),
  })),
  toDOM: (node) => [`h${node.attrs.level}`, blockAttrs(node), 0],
};

const blockquoteSpec: NodeSpec = {
  content: 'block+',
  group: 'block',
  defining: true,
  attrs: { align: { default: null }, lineHeight: { default: null }, indent: { default: null } },
  parseDOM: [
    {
      tag: 'blockquote',
      getAttrs: (dom) => readBlockAttrs(dom as HTMLElement),
    },
  ],
  toDOM: (node) => ['blockquote', blockAttrs(node), 0],
};

const imageSpec: NodeSpec = {
  attrs: {
    src: { default: null },
    alt: { default: null },
    title: { default: null },
    width: { default: null },
  },
  group: 'inline',
  inline: true,
  draggable: true,
  selectable: true,
  parseDOM: [
    {
      tag: 'img[src]',
      getAttrs: (dom) => {
        const el = dom as HTMLImageElement;
        return {
          src: el.getAttribute('src'),
          alt: el.getAttribute('alt'),
          title: el.getAttribute('title'),
          width: el.getAttribute('width') || el.style.width || null,
        };
      },
    },
  ],
  toDOM: (node) => {
    const { src, alt, title, width } = node.attrs;
    const attrs: Record<string, string> = { src: String(src || ''), alt: String(alt || '') };
    if (title) attrs.title = String(title);
    if (width) {
      attrs.width = String(width);
      attrs.style = `width: ${typeof width === 'number' ? `${width}px` : width}`;
    }
    return ['img', attrs];
  },
};

const videoSpec: NodeSpec = {
  attrs: {
    src: { default: null },
    poster: { default: null },
    width: { default: null },
  },
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,
  parseDOM: [
    {
      tag: 'video',
      getAttrs: (dom) => {
        const el = dom as HTMLVideoElement;
        const source = el.querySelector('source');
        const src = el.getAttribute('src') || source?.getAttribute('src') || null;
        if (!src) return false;
        return {
          src,
          poster: el.getAttribute('poster'),
          width: el.getAttribute('width') || el.style.width || null,
        };
      },
    },
  ],
  toDOM: (node) => {
    const { src, poster, width } = node.attrs;
    const attrs: Record<string, string> = {
      src: String(src || ''),
      controls: 'controls',
    };
    if (poster) attrs.poster = String(poster);
    if (width) {
      attrs.width = String(width);
      attrs.style = `width: ${typeof width === 'number' ? `${width}px` : width}`;
    }
    return ['video', attrs];
  },
};

const linkSpec: MarkSpec = {
  attrs: { href: {}, title: { default: null }, target: { default: null } },
  inclusive: false,
  parseDOM: [
    {
      tag: 'a[href]',
      getAttrs: (dom) => {
        const el = dom as HTMLAnchorElement;
        return {
          href: el.getAttribute('href'),
          title: el.getAttribute('title'),
          target: el.getAttribute('target'),
        };
      },
    },
  ],
  toDOM: (mark) => {
    const { href, title, target } = mark.attrs;
    const attrs: Record<string, string> = { href: String(href || ''), rel: 'noopener noreferrer' };
    if (title) attrs.title = String(title);
    if (target) attrs.target = String(target);
    return ['a', attrs, 0];
  },
};

const underlineSpec: MarkSpec = {
  parseDOM: [
    { tag: 'u' },
    {
      style: 'text-decoration',
      getAttrs: (value) => (/\bunderline\b/.test(String(value)) ? {} : false),
    },
  ],
  toDOM: () => ['span', { style: 'text-decoration: underline' }, 0],
};

const strikeSpec: MarkSpec = {
  parseDOM: [
    { tag: 's' },
    { tag: 'del' },
    { tag: 'strike' },
    {
      style: 'text-decoration',
      getAttrs: (value) => (/line-through/.test(String(value)) ? {} : false),
    },
  ],
  toDOM: () => ['span', { style: 'text-decoration: line-through' }, 0],
};

function styleMark(attrName: string, cssName: string): MarkSpec {
  return {
    attrs: { [attrName]: {} },
    parseDOM: [
      {
        style: cssName,
        getAttrs: (value) => ({ [attrName]: String(value) }),
      },
    ],
    toDOM: (mark) => ['span', { style: `${cssName}: ${mark.attrs[attrName]}` }, 0],
  };
}

const nodes = basicSchema.spec.nodes
  .update('paragraph', paragraphSpec)
  .update('heading', headingSpec)
  .update('blockquote', blockquoteSpec)
  .update('image', imageSpec)
  .addToEnd('video', videoSpec);

const listNodes = addListNodes(nodes, 'paragraph block*', 'block');

const marks = basicSchema.spec.marks
  .remove('code')
  .update('link', linkSpec)
  .addToEnd('underline', underlineSpec)
  .addToEnd('strike', strikeSpec)
  .addToEnd('textColor', styleMark('color', 'color'))
  .addToEnd('textHighlight', styleMark('background', 'background-color'))
  .addToEnd('fontSize', styleMark('size', 'font-size'))
  .addToEnd('fontFamily', styleMark('family', 'font-family'));

const tableSpecs = tableNodes({
  tableGroup: 'block',
  cellContent: 'paragraph block*',
  cellAttributes: {},
});

export function createRichSchema(
  customNodes?: Record<string, NodeSpec>,
  customMarks?: Record<string, MarkSpec>
): Schema {
  const baseNodes = listNodes.append(tableSpecs);
  const baseMarks = marks;
  return new Schema({
    nodes: customNodes ? baseNodes.append(customNodes) : baseNodes,
    marks: customMarks ? baseMarks.append(customMarks) : baseMarks,
  });
}

export const richSchema = createRichSchema();

export const ALIGN_OPTIONS = ALIGN_VALUES;

export default richSchema;
