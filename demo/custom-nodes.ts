import type { NodeSpec } from 'rich-editor';

export const calloutNodeSpec: NodeSpec = {
  group: 'block',
  content: 'block+',
  defining: true,
  attrs: {
    type: { default: 'info' },
  },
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
    {
      'data-callout': String(node.attrs.type || 'info'),
      class: `demo-callout demo-callout-${node.attrs.type}`,
    },
    0,
  ],
};

export const badgeNodeSpec: NodeSpec = {
  group: 'inline',
  inline: true,
  atom: true,
  draggable: true,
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
    {
      'data-badge-tone': String(node.attrs.tone || 'blue'),
      class: `demo-badge demo-badge-${node.attrs.tone}`,
    },
    String(node.attrs.text || ''),
  ],
};
