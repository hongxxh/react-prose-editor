import { DOMParser, DOMSerializer, Node as ProseMirrorNode, Schema } from 'prosemirror-model';
import richSchema from './schema';

export function normalizeUrl(url: string, allowDataImage = false) {
  const value = (url || '').trim();
  if (/^(javascript|vbscript):/i.test(value)) return '';
  if (/^data:/i.test(value) && !allowDataImage) return '';
  return value;
}

function createContainer(html: string): HTMLDivElement {
  const container = document.createElement('div');
  container.innerHTML = html || '<p></p>';

  container.querySelectorAll('a[href]').forEach((el) => {
    const href = normalizeUrl(el.getAttribute('href') || '');
    if (href) el.setAttribute('href', href);
    else el.removeAttribute('href');
  });
  container.querySelectorAll('img[src]').forEach((el) => {
    const src = normalizeUrl(el.getAttribute('src') || '', true);
    if (src) el.setAttribute('src', src);
    else el.removeAttribute('src');
  });
  container.querySelectorAll('video[src], source[src]').forEach((el) => {
    const src = normalizeUrl(el.getAttribute('src') || '');
    if (src) el.setAttribute('src', src);
    else el.removeAttribute('src');
  });
  container.querySelectorAll('video[poster]').forEach((el) => {
    const poster = normalizeUrl(el.getAttribute('poster') || '', true);
    if (poster) el.setAttribute('poster', poster);
    else el.removeAttribute('poster');
  });
  return container;
}

export function htmlToDoc(html: string, schema: Schema = richSchema): ProseMirrorNode {
  const doc = DOMParser.fromSchema(schema).parse(createContainer(html));
  if (doc.childCount === 0) {
    return schema.nodes.doc.create(null, schema.nodes.paragraph.create());
  }
  return doc;
}

export function htmlToNodes(html: string, schema: Schema = richSchema): ProseMirrorNode[] {
  const nodes: ProseMirrorNode[] = [];
  if (!html || !html.trim()) return nodes;
  DOMParser.fromSchema(schema).parse(createContainer(html)).forEach((node) => nodes.push(node));
  return nodes;
}

export function docToHtml(doc: ProseMirrorNode, schema: Schema = richSchema): string {
  const container = document.createElement('div');
  container.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(doc.content));
  return container.innerHTML;
}

export function isEmptyDoc(doc: ProseMirrorNode): boolean {
  const first = doc.firstChild;
  return doc.childCount === 1 && !!first && first.type.name === 'paragraph' && first.content.size === 0;
}
