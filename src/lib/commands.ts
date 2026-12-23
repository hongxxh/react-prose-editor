import { Fragment, Node as ProseMirrorNode, Slice } from 'prosemirror-model';
import { Command, EditorState, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import {
  baseKeymap,
  setBlockType,
  toggleMark,
  wrapIn,
} from 'prosemirror-commands';
import { history, redo, redoDepth, undo, undoDepth } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import {
  liftListItem,
  sinkListItem,
  splitListItem,
  wrapInList,
} from 'prosemirror-schema-list';
import { tableEditing } from 'prosemirror-tables';
import { htmlToDoc, htmlToNodes, normalizeUrl } from './html';

export { undo, redo };

export const canUndo = (state: EditorState): boolean => undoDepth(state) > 0;
export const canRedo = (state: EditorState): boolean => redoDepth(state) > 0;

export {
  addRowAfter,
  addRowBefore,
  addColumnAfter,
  addColumnBefore,
  deleteRow,
  deleteColumn,
  deleteTable,
} from 'prosemirror-tables';

export function execCommand(view: EditorView | null, command: Command) {
  if (!view) return;
  command(view.state, view.dispatch, view);
  view.focus();
}

export function markActive(state: EditorState, name: string): boolean {
  const type = state.schema.marks[name];
  if (!type) return false;
  const { from, $from, to, empty } = state.selection;
  if (empty) return !!type.isInSet(state.storedMarks || $from.marks());
  return state.doc.rangeHasMark(from, to, type);
}

export function blockActive(state: EditorState, name: string, attrs?: Record<string, unknown>): boolean {
  const parent = state.selection.$from.parent;
  if (parent.type !== state.schema.nodes[name]) return false;
  if (!attrs) return true;
  return Object.keys(attrs).every((key) => parent.attrs[key] === attrs[key]);
}

export function hasAncestor(state: EditorState, name: string): boolean {
  const { $from } = state.selection;
  const type = state.schema.nodes[name];
  if (!type) return false;
  if ($from.parent.type === type) return true;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if ($from.node(depth).type === type) return true;
  }
  return false;
}

export function markAttr(state: EditorState, name: string, attr: string) {
  const type = state.schema.marks[name];
  if (!type) return undefined;
  const marks = state.storedMarks || state.selection.$from.marks();
  const mark = marks.find((item) => item.type === type);
  return mark ? mark.attrs[attr] : undefined;
}

export function toggleByName(name: string): Command {
  return (state, dispatch, view) => {
    const type = state.schema.marks[name];
    return type ? toggleMark(type)(state, dispatch, view) : false;
  };
}

export function setMarkAttr(name: string, attr: string, value: unknown): Command {
  return (state, dispatch) => {
    const type = state.schema.marks[name];
    if (!type) return false;
    const { from, to, empty } = state.selection;
    const tr = state.tr;
    if (empty) {
      const stored = state.storedMarks || state.selection.$from.marks();
      const current = type.isInSet(stored);
      let next = current ? type.removeFromSet(stored) : stored;
      next = type.create({ ...(current ? current.attrs : {}), [attr]: value }).addToSet(next);
      tr.setStoredMarks(next);
    } else {
      tr.removeMark(from, to, type);
      tr.addMark(from, to, type.create({ [attr]: value }));
    }
    if (dispatch) dispatch(tr);
    return true;
  };
}

export function unsetMark(name: string): Command {
  return (state, dispatch) => {
    const type = state.schema.marks[name];
    if (!type) return false;
    const { from, to, empty } = state.selection;
    const tr = state.tr;
    if (empty) {
      tr.setStoredMarks(type.removeFromSet(state.storedMarks || state.selection.$from.marks()));
    } else {
      tr.removeMark(from, to, type);
    }
    if (dispatch) dispatch(tr);
    return true;
  };
}

function setBlockAttrs(attrs: Record<string, unknown>): Command {
  return (state, dispatch) => {
    const schemaNodes = state.schema.nodes;
    const targets = [schemaNodes.paragraph, schemaNodes.heading, schemaNodes.blockquote];
    const positions: number[] = [];
    state.doc.nodesBetween(state.selection.from, state.selection.to, (node, pos) => {
      if (targets.indexOf(node.type) >= 0) positions.push(pos);
    });
    if (!positions.length) return false;
    const tr = state.tr;
    positions.forEach((pos) => {
      const node = tr.doc.nodeAt(pos);
      if (node) tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs });
    });
    if (dispatch) dispatch(tr);
    return true;
  };
}

export function setAlign(align: string | null): Command {
  return setBlockAttrs({ align });
}

export function setLineHeight(lineHeight: string | null): Command {
  return setBlockAttrs({ lineHeight });
}

export function setParagraphIndent(indent: string | null): Command {
  return setBlockAttrs({ indent });
}

export function setLink(href: string): Command {
  const clean = normalizeUrl(href);
  if (!clean) return () => false;
  return (state, dispatch) => {
    const type = state.schema.marks.link;
    const { from, to, empty } = state.selection;
    const tr = state.tr;
    const mark = type.create({ href: clean, target: '_blank' });
    if (empty) {
      tr.insertText(clean, from, to);
      tr.addMark(from, from + clean.length, mark);
    } else {
      tr.removeMark(from, to, type);
      tr.addMark(from, to, mark);
    }
    if (dispatch) dispatch(tr);
    return true;
  };
}

export function insertImage(src: string, alt = ''): Command {
  const clean = normalizeUrl(src, true);
  if (!clean) return () => false;
  return (state, dispatch) => {
    const tr = state.tr.replaceSelectionWith(state.schema.nodes.image.create({ src: clean, alt }));
    if (dispatch) dispatch(tr);
    return true;
  };
}

export function insertVideo(
  src: string,
  options: { poster?: string; width?: number | string } = {}
): Command {
  const cleanSrc = normalizeUrl(src);
  const cleanPoster = options.poster ? normalizeUrl(options.poster, true) : null;
  if (!cleanSrc) return () => false;
  return (state, dispatch) => {
    const schema = state.schema;
    if (!schema.nodes.video || !schema.nodes.paragraph) return false;
    const node = schema.nodes.video.create({
      src: cleanSrc,
      poster: cleanPoster || null,
      width: options.width ?? null,
    });
    const trailingPara = schema.nodes.paragraph.create();
    const { from, to } = state.selection;
    const tr = state.tr
      .replace(from, to, new Slice(Fragment.fromArray([node, trailingPara]), 0, 0))
      .scrollIntoView();
    const cursorPos = Math.min(from + node.nodeSize + 1, tr.doc.content.size);
    tr.setSelection(TextSelection.near(tr.doc.resolve(cursorPos), 1));
    if (dispatch) dispatch(tr);
    return true;
  };
}

export function insertHr(): Command {
  return (state, dispatch) => {
    const tr = state.tr.replaceSelectionWith(state.schema.nodes.horizontal_rule.create());
    if (dispatch) dispatch(tr);
    return true;
  };
}

export type InsertNodeInput = string | ProseMirrorNode | Record<string, unknown> | Record<string, unknown>[];

export function insertNode(input: InsertNodeInput): Command {
  return (state, dispatch) => {
    const { schema, selection } = state;
    const { from, to } = selection;
    const tr = state.tr;

    if (typeof input === 'string') {
      const nodes = htmlToNodes(input, schema);
      if (!nodes.length) return false;
      tr.replace(from, to, new Slice(Fragment.from(nodes), 0, 0));
    } else if (input instanceof ProseMirrorNode) {
      try {
        const node = input.type.schema === schema ? input : ProseMirrorNode.fromJSON(schema, input.toJSON());
        tr.replaceSelectionWith(node, false);
      } catch (error) {
        return false;
      }
    } else {
      const list = Array.isArray(input) ? input : [input];
      const nodes: ProseMirrorNode[] = [];
      for (let i = 0; i < list.length; i += 1) {
        try {
          nodes.push(ProseMirrorNode.fromJSON(schema, list[i]));
        } catch (error) {
          return false;
        }
      }
      if (!nodes.length) return false;
      tr.replace(from, to, new Slice(Fragment.from(nodes), 0, 0));
    }

    if (dispatch) dispatch(tr.scrollIntoView());
    return true;
  };
}

export function insertTable(rows: number, cols: number): Command {
  return (state, dispatch) => {
    const schemaNodes = state.schema.nodes;
    const rowNodes: ProseMirrorNode[] = [];
    for (let row = 0; row < rows; row += 1) {
      const cells: ProseMirrorNode[] = [];
      const cellType = row === 0 ? schemaNodes.table_header : schemaNodes.table_cell;
      for (let col = 0; col < cols; col += 1) {
        cells.push(cellType.create(null, schemaNodes.paragraph.create()));
      }
      rowNodes.push(schemaNodes.table_row.create(null, cells));
    }
    const tr = state.tr.replaceSelectionWith(schemaNodes.table.create(null, rowNodes));
    if (dispatch) dispatch(tr);
    return true;
  };
}

export function clearFormat(): Command {
  return (state, dispatch) => {
    const schemaNodes = state.schema.nodes;
    const { from, to } = state.selection;
    const tr = state.tr.removeMark(from, to);
    const positions: Array<{ pos: number; type: typeof schemaNodes.paragraph }> = [];
    const targets = [schemaNodes.paragraph, schemaNodes.heading, schemaNodes.blockquote];
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (targets.indexOf(node.type) >= 0) positions.push({ pos, type: node.type as typeof schemaNodes.paragraph });
    });
    positions.forEach(({ pos, type }) => {
      // blockquote 是容器节点，不能直接替换成 paragraph（其子节点是块而非 inline），只清空块级样式属性
      const nextType = type === schemaNodes.blockquote ? type : schemaNodes.paragraph;
      tr.setNodeMarkup(pos, nextType, { align: null, lineHeight: null, indent: null });
    });
    if (dispatch) dispatch(tr);
    return true;
  };
}

export const setParagraph: Command = (state, dispatch) => setBlockType(state.schema.nodes.paragraph, { align: null, lineHeight: null, indent: null })(state, dispatch);
export const setHeading = (level: number): Command => (state, dispatch) => setBlockType(state.schema.nodes.heading, { level, align: null, lineHeight: null, indent: null })(state, dispatch);
export const setBlockquote: Command = (state, dispatch) => wrapIn(state.schema.nodes.blockquote)(state, dispatch);
export const setCodeBlock: Command = (state, dispatch) => setBlockType(state.schema.nodes.code_block)(state, dispatch);
export const wrapBulletList: Command = (state, dispatch) => wrapInList(state.schema.nodes.bullet_list)(state, dispatch);
export const wrapOrderedList: Command = (state, dispatch) => wrapInList(state.schema.nodes.ordered_list)(state, dispatch);
export const liftList: Command = (state, dispatch) => liftListItem(state.schema.nodes.list_item)(state, dispatch);
export const sinkList: Command = (state, dispatch) => sinkListItem(state.schema.nodes.list_item)(state, dispatch);

export function replaceDocument(html: string): Command {
  return (state, dispatch) => {
    const next = htmlToDoc(html, state.schema);
    const tr = state.tr.replace(0, state.doc.content.size, new Slice(next.content, 0, 0));
    tr.setSelection(TextSelection.create(tr.doc, 1));
    if (dispatch) dispatch(tr);
    return true;
  };
}

function listKeyCommand(fn: (type: Parameters<typeof splitListItem>[0]) => Command): Command {
  return (state, dispatch, view) => {
    const type = state.schema.nodes.list_item;
    return type ? fn(type)(state, dispatch, view) : false;
  };
}

export const editorKeymap: Record<string, Command> = {
  'Mod-z': undo,
  'Shift-Mod-z': redo,
  'Mod-y': redo,
  'Mod-b': toggleByName('strong'),
  'Mod-i': toggleByName('em'),
  'Mod-u': toggleByName('underline'),
  'Shift-Mod-x': toggleByName('strike'),
  Enter: listKeyCommand(splitListItem),
  Tab: listKeyCommand(sinkListItem),
  'Shift-Tab': listKeyCommand(liftListItem),
};

export function createPlugins() {
  return [history(), keymap(editorKeymap), tableEditing(), keymap(baseKeymap)];
}
