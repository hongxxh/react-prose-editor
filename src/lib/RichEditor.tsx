import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { MarkSpec, NodeSpec, Slice } from 'prosemirror-model';
import { EditorState, Plugin, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import Toolbar, {
  BeforeApplySourceFn,
  BeforeCommandFn,
  resolveToolbarItems,
  ToolbarConfig,
  ToolbarItem,
  ToolbarKey,
} from './Toolbar';
import { RichExtension, RichExtensionContext } from './extension';
import { createPlugins, insertNode as insertNodeCommand, InsertNodeInput } from './commands';
import { docToHtml, htmlToDoc, isEmptyDoc } from './html';
import { createRichSchema, richSchema } from './schema';
import {
  isImageFile,
  isVideoFile,
  UploadImageFn,
  UploadVideoFn,
  uploadFilesToEditor,
  uploadVideoFilesToEditor,
} from './upload';
import styles from './rich-editor.module.less';

export type { InsertNodeInput } from './commands';
export type { ToolbarConfig, BeforeCommandFn, BeforeApplySourceFn, ToolbarKey } from './Toolbar';
export type { RichExtension, RichExtensionContext } from './extension';
export type { Plugin as ProseMirrorPlugin } from 'prosemirror-state';

export interface RichEditorHandle {
  getHTML: () => string;
  setHTML: (html: string) => void;
  insertNode: (input: InsertNodeInput) => boolean;
  focus: () => void;
  clear: () => void;
}

export interface RichEditorProps {
  value?: string;
  onChange?: (html: string) => void;
  placeholder?: string;
  height?: number | string;
  readOnly?: boolean;
  /** 图片上传函数：支持工具栏上传、粘贴图片、拖拽图片文件；返回 URL 字符串或 { url, alt }（同步/Promise 均可） */
  uploadImage?: UploadImageFn;
  /** 视频上传函数：支持工具栏本地上传、粘贴/拖拽视频文件；返回 URL 字符串或 { url, poster?, width? } */
  uploadVideo?: UploadVideoFn;
  className?: string;
  customNodes?: Record<string, NodeSpec>;
  /** 追加的自定义 Mark 定义（扩展插件包中的 marks 也会与其合并） */
  customMarks?: Record<string, MarkSpec>;
  /** 工具栏配置：false 隐藏工具栏；对象支持 visible、items、exclude、className；默认显示全部按钮 */
  toolbar?: boolean | ToolbarConfig;
  /**
   * 扩展 ProseMirror 插件：数组形式会排在默认插件之前（优先响应 filterTransaction/快捷键等）；
   * 函数形式接收默认插件数组并返回完整插件列表。建议用 useMemo 固定引用（引用变化会重建插件实例，撤销栈会重置）
   */
  plugins?: Plugin[] | ((defaultPlugins: Plugin[]) => Plugin[]);
  /** 粘贴 HTML 内容前清洗/改写（媒体文件粘贴上传仍优先处理），对应 ProseMirror transformPastedHTML */
  transformPastedHTML?: (html: string) => string;
  /** 粘贴纯文本前清洗/改写，plain 表示剪贴板是否为纯文本，对应 ProseMirror transformPastedText */
  transformPastedText?: (text: string, plain: boolean) => string;
  /** 工具栏「HTML 源码」弹窗点击应用前调用：返回 false 拒绝应用（弹窗保持打开），返回字符串则应用改写后的 HTML */
  beforeApplySource?: BeforeApplySourceFn;
  /** 工具栏内置 PM 命令执行前调用：返回 false 拦截本次命令执行；不含纯 UI 打开弹窗、全屏切换和源码弹窗（用 beforeApplySource） */
  beforeCommand?: BeforeCommandFn;
  /** 功能扩展插件包（如公式、Markdown、@提及、链接卡片或自定义扩展）：聚合 nodes/marks/plugins/toolbarItems/overlay/setup。请用 useMemo 固定数组引用 */
  extensions?: RichExtension[];
}

function itemKeyOf(item: ToolbarItem): string {
  return typeof item === 'string' ? item : item.key;
}

const RichEditor = forwardRef<RichEditorHandle, RichEditorProps>(function RichEditor(
  {
    value,
    onChange,
    placeholder = '请输入内容…',
    height = 320,
    readOnly = false,
    uploadImage,
    uploadVideo,
    className,
    customNodes,
    customMarks,
    toolbar,
    plugins,
    transformPastedHTML,
    transformPastedText,
    beforeApplySource,
    beforeCommand,
    extensions,
  },
  ref
) {
  const mountRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const lastHtmlRef = useRef(value || '');
  const onChangeRef = useRef(onChange);
  const readOnlyRef = useRef(readOnly);
  const uploadImageRef = useRef(uploadImage);
  const uploadVideoRef = useRef(uploadVideo);
  const transformPastedHTMLRef = useRef(transformPastedHTML);
  const transformPastedTextRef = useRef(transformPastedText);
  const [state, setState] = useState<EditorState | null>(null);
  const [viewInstance, setViewInstance] = useState<EditorView | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const mergedNodesCacheRef = useRef<Record<string, NodeSpec> | undefined>(undefined);
  const mergedCustomNodes = useMemo(() => {
    const nodes: Record<string, NodeSpec> = {};
    (extensions || []).forEach((ext) => {
      if (ext.nodes) Object.assign(nodes, ext.nodes);
    });
    if (customNodes) Object.assign(nodes, customNodes);
    const keys = Object.keys(nodes);
    if (keys.length === 0) {
      mergedNodesCacheRef.current = undefined;
      return undefined;
    }
    const prev = mergedNodesCacheRef.current;
    const prevKeys = prev ? Object.keys(prev) : [];
    if (prev && prevKeys.length === keys.length && keys.every((k) => prev[k] === nodes[k])) {
      return prev; // 节点定义未实质变化时复用引用，避免仅切换插件时重建 Schema 与 EditorView
    }
    mergedNodesCacheRef.current = nodes;
    return nodes;
  }, [extensions, customNodes]);
  const mergedMarksCacheRef = useRef<Record<string, MarkSpec> | undefined>(undefined);
  const mergedCustomMarks = useMemo(() => {
    const marksMap: Record<string, MarkSpec> = {};
    (extensions || []).forEach((ext) => {
      if (ext.marks) Object.assign(marksMap, ext.marks);
    });
    if (customMarks) Object.assign(marksMap, customMarks);
    const keys = Object.keys(marksMap);
    if (keys.length === 0) {
      mergedMarksCacheRef.current = undefined;
      return undefined;
    }
    const prev = mergedMarksCacheRef.current;
    const prevKeys = prev ? Object.keys(prev) : [];
    if (prev && prevKeys.length === keys.length && keys.every((k) => prev[k] === marksMap[k])) {
      return prev;
    }
    mergedMarksCacheRef.current = marksMap;
    return marksMap;
  }, [extensions, customMarks]);
  const schema = useMemo(
    () => (mergedCustomNodes || mergedCustomMarks ? createRichSchema(mergedCustomNodes, mergedCustomMarks) : richSchema),
    [mergedCustomNodes, mergedCustomMarks]
  );
  const resolvedPlugins = useMemo(() => {
    const defaults = createPlugins();
    const extPlugins = (extensions || []).reduce<Plugin[]>((acc, ext) => {
      if (ext.plugins) acc.push(...ext.plugins);
      return acc;
    }, []);
    if (typeof plugins === 'function') {
      return plugins([...extPlugins, ...defaults]);
    }
    return [...(plugins || []), ...extPlugins, ...defaults];
  }, [plugins, extensions]);
  const extraToolbarItems = useMemo(
    () => (extensions || []).reduce<ToolbarItem[]>((acc, ext) => {
      if (ext.toolbarItems) acc.push(...ext.toolbarItems);
      return acc;
    }, []),
    [extensions]
  );
  const toolbarConfig = typeof toolbar === 'object' ? toolbar : undefined;
  const mergedToolbarConfig = useMemo<ToolbarConfig | undefined>(() => {
    if (extraToolbarItems.length === 0) return toolbarConfig;
    const excluded = new Set(toolbarConfig?.exclude || []);
    const items = resolveToolbarItems(toolbarConfig);
    const existing = new Set(items.filter((item) => item !== '|').map(itemKeyOf));
    extraToolbarItems.forEach((item) => {
      if (item === '|' || item === 'divider') {
        if (items.length > 0) items.push(item);
        return;
      }
      const key = itemKeyOf(item);
      if (excluded.has(key) || existing.has(key)) return;
      existing.add(key);
      items.push(item);
    });
    // 去掉结尾多余分隔线（交给 Toolbar 内部 resolveToolbarItems 也会处理）
    return { ...toolbarConfig, items };
  }, [toolbarConfig, extraToolbarItems]);
  const appliedPluginsRef = useRef(resolvedPlugins);

  onChangeRef.current = onChange;
  readOnlyRef.current = readOnly;
  uploadImageRef.current = uploadImage;
  uploadVideoRef.current = uploadVideo;
  transformPastedHTMLRef.current = transformPastedHTML;
  transformPastedTextRef.current = transformPastedText;

  useEffect(() => {
    if (!mountRef.current) return undefined;
    const view = new EditorView(mountRef.current, {
      state: EditorState.create({
        doc: htmlToDoc(lastHtmlRef.current, schema),
        plugins: resolvedPlugins,
      }),
      dispatchTransaction(transaction) {
        const next = view.state.apply(transaction);
        view.updateState(next);
        setState(next);
        if (transaction.docChanged) {
          lastHtmlRef.current = docToHtml(next.doc, schema);
          onChangeRef.current?.(lastHtmlRef.current);
        }
      },
      editable: () => !readOnlyRef.current,
      handlePaste(view, event) {
        if (readOnlyRef.current) return false;
        const allFiles = Array.from(event.clipboardData?.files || []);
        const imageFiles = allFiles.filter(isImageFile);
        const videoFiles = allFiles.filter(isVideoFile);
        if (imageFiles.length === 0 && videoFiles.length === 0) return false;
        event.preventDefault();
        void (async () => {
          if (imageFiles.length > 0) {
            await uploadFilesToEditor(view, imageFiles, uploadImageRef.current);
          }
          if (videoFiles.length > 0) {
            await uploadVideoFilesToEditor(view, videoFiles, uploadVideoRef.current);
          }
        })();
        return true;
      },
      handleDrop(view, event, _slice, moved) {
        if (moved) return false;
        const allFiles = Array.from(event.dataTransfer?.files || []);
        const imageFiles = allFiles.filter(isImageFile);
        const videoFiles = allFiles.filter(isVideoFile);
        if (imageFiles.length === 0 && videoFiles.length === 0) return false;
        event.preventDefault();
        if (readOnlyRef.current) return true;
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (pos) {
          const $pos = view.state.doc.resolve(pos.pos);
          view.dispatch(view.state.tr.setSelection(TextSelection.near($pos)));
        }
        void (async () => {
          if (imageFiles.length > 0) {
            await uploadFilesToEditor(view, imageFiles, uploadImageRef.current);
          }
          if (videoFiles.length > 0) {
            await uploadVideoFilesToEditor(view, videoFiles, uploadVideoRef.current);
          }
        })();
        return true;
      },
      transformPastedHTML: (html) => (transformPastedHTMLRef.current ? transformPastedHTMLRef.current(html) : html),
      transformPastedText: (text, plain) => (transformPastedTextRef.current ? transformPastedTextRef.current(text, plain) : text),
    });
    appliedPluginsRef.current = resolvedPlugins;
    viewRef.current = view;
    setState(view.state);
    setViewInstance(view);
    return () => {
      setViewInstance(null);
      view.destroy();
      viewRef.current = null;
    };
  }, [schema]);

  const replaceHtml = useCallback((html: string, focus = false) => {
    const view = viewRef.current;
    if (!view) return;
    const next = htmlToDoc(html, schema);
    const tr = view.state.tr
      .replace(0, view.state.doc.content.size, new Slice(next.content, 0, 0))
      .setMeta('addToHistory', false);
    view.dispatch(tr);
    lastHtmlRef.current = html;
    if (focus) view.focus();
  }, [schema]);

  useEffect(() => {
    if (value === undefined || !viewRef.current) return;
    if (value === lastHtmlRef.current) return;
    replaceHtml(value);
  }, [value, replaceHtml]);

  useEffect(() => {
    viewRef.current?.setProps({ editable: () => !readOnly });
  }, [readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || appliedPluginsRef.current === resolvedPlugins) return;
    appliedPluginsRef.current = resolvedPlugins;
    const next = EditorState.create({
      schema,
      doc: view.state.doc,
      selection: view.state.selection,
      storedMarks: view.state.storedMarks,
      plugins: resolvedPlugins,
    });
    view.updateState(next);
    setState(next);
  }, [resolvedPlugins, schema]);

  useImperativeHandle(ref, () => ({
    getHTML: () => (viewRef.current ? docToHtml(viewRef.current.state.doc, schema) : lastHtmlRef.current),
    setHTML: (html: string) => replaceHtml(html),
    insertNode: (input: InsertNodeInput) => {
      const view = viewRef.current;
      if (!view || readOnlyRef.current) return false;
      const inserted = insertNodeCommand(input)(view.state, view.dispatch, view);
      if (inserted) view.focus();
      return inserted;
    },
    focus: () => viewRef.current?.focus(),
    clear: () => replaceHtml(''),
  }), [schema, replaceHtml]);

  useEffect(() => {
    if (!viewInstance) return undefined;
    const cleanups: Array<() => void> = [];
    (extensions || []).forEach((ext) => {
      if (ext.setup) {
        const cleanup = ext.setup(viewInstance);
        if (typeof cleanup === 'function') cleanups.push(cleanup);
      }
    });
    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [viewInstance, extensions]);

  const insertHTMLForExt = useCallback((html: string): boolean => {
    const view = viewRef.current;
    if (!view || readOnlyRef.current) return false;
    const ok = insertNodeCommand(html)(view.state, view.dispatch, view);
    if (ok) view.focus();
    return ok;
  }, []);

  const insertNodeForExt = useCallback((input: InsertNodeInput): boolean => {
    const view = viewRef.current;
    if (!view || readOnlyRef.current) return false;
    const ok = insertNodeCommand(input)(view.state, view.dispatch, view);
    if (ok) view.focus();
    return ok;
  }, []);

  const overlayContext = useMemo<RichExtensionContext>(() => ({
    view: viewInstance,
    state,
    readOnly,
    insertHTML: insertHTMLForExt,
    insertNode: insertNodeForExt,
    focus: () => viewRef.current?.focus(),
  }), [viewInstance, state, readOnly, insertHTMLForExt, insertNodeForExt]);

  const wrapperClass = [styles.wrapper, fullscreen ? styles.fullscreen : '', className || '']
    .filter(Boolean)
    .join(' ');
  const contentStyle = fullscreen || height === undefined
    ? undefined
    : { minHeight: typeof height === 'number' ? `${height}px` : height };
  const showToolbar = toolbar !== false && (typeof toolbar !== 'object' || toolbar.visible !== false);

  return (
    <div className={wrapperClass}>
      {showToolbar && (
        <Toolbar
          view={viewInstance || viewRef.current}
          state={state}
          disabled={readOnly}
          uploadImage={uploadImage}
          uploadVideo={uploadVideo}
          beforeCommand={beforeCommand}
          beforeApplySource={beforeApplySource}
          fullscreen={fullscreen}
          onFullscreen={() => setFullscreen((current) => !current)}
          config={mergedToolbarConfig}
        />
      )}
      <div className={styles.contentArea} style={contentStyle}>
        <div className={styles.mount} ref={mountRef} />
        {state && isEmptyDoc(state.doc) && !readOnly && (
          <div className={styles.placeholder}>{placeholder}</div>
        )}
      </div>
      {(extensions || []).map((ext, index) => (
        ext.renderOverlay
          ? <React.Fragment key={ext.name || index}>{ext.renderOverlay(overlayContext)}</React.Fragment>
          : null
      ))}
    </div>
  );
});

export default RichEditor;
