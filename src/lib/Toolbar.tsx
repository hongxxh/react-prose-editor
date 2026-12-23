import React, { useState } from 'react';
import {
  Button,
  Dropdown,
  Form,
  Input,
  InputNumber,
  Menu,
  message,
  Modal,
  Popover,
  Select,
  Space,
  Tabs,
  Upload,
} from '../ui';
import {
  AlignCenterOutlined,
  AlignLeftOutlined,
  AlignRightOutlined,
  BgColorsOutlined,
  BoldOutlined,
  DeleteColumnOutlined,
  DeleteRowOutlined,
  DisconnectOutlined,
  EditOutlined,
  FileTextOutlined,
  FontColorsOutlined,
  FontSizeOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  InsertRowAboveOutlined,
  InsertRowBelowOutlined,
  InsertRowLeftOutlined,
  InsertRowRightOutlined,
  ItalicOutlined,
  LineHeightOutlined,
  LinkOutlined,
  MenuOutlined,
  MinusOutlined,
  OrderedListOutlined,
  PictureOutlined,
  PlusOutlined,
  RedoOutlined,
  StrikethroughOutlined,
  TableOutlined,
  UnderlineOutlined,
  VideoCameraOutlined,
  UndoOutlined,
  UnorderedListOutlined,
  UploadOutlined,
} from '../ui/icons';
import { Command, EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { Slice } from 'prosemirror-model';
import {
  addColumnAfter,
  addColumnBefore,
  addRowAfter,
  addRowBefore,
  canRedo,
  canUndo,
  clearFormat,
  deleteTable,
  execCommand,
  hasAncestor,
  insertHr,
  insertImage,
  insertVideo,
  insertTable,
  liftList,
  markActive,
  markAttr,
  deleteColumn,
  deleteRow,
  redo,
  setAlign,
  setBlockquote,
  setCodeBlock,
  setHeading,
  setLineHeight,
  setLink,
  setMarkAttr,
  setParagraph,
  setParagraphIndent,
  sinkList,
  toggleByName,
  undo,
  unsetMark,
  wrapBulletList,
  wrapOrderedList,
} from './commands';
import { docToHtml, htmlToDoc } from './html';
import { LINE_HEIGHT_VALUES, PARAGRAPH_INDENT_VALUES } from './schema';
import { normalizeUploadResult, normalizeVideoUploadResult, UploadImageFn, UploadVideoFn } from './upload';
import {
  buildInitialFieldValues,
  insertConfiguredNode,
  isInsertNodeItem,
  ToolbarAttrField,
  ToolbarInsertNodeItem,
} from './insertNodeButton';
import styles from './rich-editor.module.less';

export type { ToolbarAttrField, ToolbarAttrFieldOption, ToolbarInsertNodeItem } from './insertNodeButton';

const TEXT_COLORS = [
  '#000000', '#333333', '#666666', '#999999', '#ffffff',
  '#f5222d', '#fa8c16', '#fadb14', '#52c41a', '#13c2c2',
  '#1890ff', '#722ed1',
];
const BG_COLORS = [
  '#ffffff', '#f5f5f5', '#ffe3e3', '#fff3e0', '#fffbe6',
  '#f6ffed', '#e6fffb', '#e6f7ff', '#f9f0ff',
];
const FONT_SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '32px'];
const FONT_FAMILIES = [
  { value: 'default', label: '默认字体' },
  { value: '宋体, SimSun, serif', label: '宋体' },
  { value: '黑体, SimHei, sans-serif', label: '黑体' },
  { value: '微软雅黑, Microsoft YaHei, sans-serif', label: '微软雅黑' },
  { value: 'Arial, sans-serif', label: 'Arial' },
  { value: 'Georgia, serif', label: 'Georgia' },
];

export type ToolbarKey =
  | 'heading'
  | 'bold'
  | 'fontSize'
  | 'fontFamily'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'lineHeight'
  | 'orderedList'
  | 'bulletList'
  | 'textColor'
  | 'bgColor'
  | 'link'
  | 'unlink'
  | 'image'
  | 'video'
  | 'align'
  | 'blockquote'
  | 'codeBlock'
  | 'table'
  | 'listIndent'
  | 'paragraphIndent'
  | 'hr'
  | 'source'
  | 'fullscreen'
  | 'clearFormat'
  | 'undo'
  | 'redo';

export interface ToolbarCustomItem {
  kind?: 'button';
  key: string;
  title: string;
  icon?: React.ReactNode;
  className?: string;
  onClick?: (view: EditorView) => void;
  disabled?: boolean;
}

export type ToolbarItem =
  | ToolbarKey
  | 'divider'
  | '|'
  | ToolbarCustomItem
  | ToolbarInsertNodeItem;

export interface ToolbarConfig {
  /** 是否显示工具栏，默认 true */
  visible?: boolean;
  /** 按钮列表与排列顺序，支持 'divider'/'|' 分隔线、自定义按钮及 insertNode 插入节点按钮；不传使用默认全部按钮 */
  items?: ToolbarItem[];
  /** 从工具栏中排除的按钮 key（内置 ToolbarKey 或自定义/插入按钮的 key） */
  exclude?: string[];
  /** 追加到工具栏容器的 className */
  className?: string;
}

export const DEFAULT_TOOLBAR_ITEMS: ToolbarKey[] = [
  'heading',
  'bold',
  'fontSize',
  'fontFamily',
  'italic',
  'underline',
  'strike',
  'lineHeight',
  'orderedList',
  'bulletList',
  'textColor',
  'bgColor',
  'link',
  'unlink',
  'image',
  'video',
  'align',
  'blockquote',
  'codeBlock',
  'table',
  'listIndent',
  'paragraphIndent',
  'hr',
  'source',
  'fullscreen',
  'clearFormat',
  'undo',
  'redo',
];

const isDivider = (item: ToolbarItem): item is 'divider' | '|' => item === 'divider' || item === '|';

export function resolveToolbarItems(config?: ToolbarConfig): ToolbarItem[] {
  const excluded = new Set<string>(config?.exclude || []);
  const filtered = (config?.items ?? DEFAULT_TOOLBAR_ITEMS).filter((item) => {
    if (isDivider(item)) return true;
    const key = typeof item === 'string' ? item : item.key;
    return !excluded.has(key);
  });

  const result: ToolbarItem[] = [];
  filtered.forEach((item) => {
    if (isDivider(item)) {
      if (result.length === 0 || isDivider(result[result.length - 1])) return;
      result.push('divider');
    } else {
      result.push(item);
    }
  });
  while (result.length > 0 && isDivider(result[result.length - 1])) {
    result.pop();
  }
  return result;
}

export type BeforeCommandFn = (key: ToolbarKey, command: Command) => boolean | void;
export type BeforeApplySourceFn = (html: string) => string | false | void;

export interface ToolbarProps {
  view: EditorView | null;
  state: EditorState | null;
  disabled?: boolean;
  uploadImage?: UploadImageFn;
  uploadVideo?: UploadVideoFn;
  fullscreen: boolean;
  onFullscreen: () => void;
  config?: ToolbarConfig;
  beforeCommand?: BeforeCommandFn;
  beforeApplySource?: BeforeApplySourceFn;
}

function ColorPanel({ colors, onSelect }: { colors: string[]; onSelect: (color: string) => void }) {
  return (
    <div className={styles.colorPanel}>
      <div className={styles.swatches}>
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            className={styles.swatch}
            style={{ background: color }}
            onClick={() => onSelect(color)}
          />
        ))}
      </div>
      <div className={styles.colorCustom}>
        <input type="color" defaultValue="#1890ff" onChange={(event) => onSelect(event.target.value)} />
        <span>自定义颜色</span>
      </div>
    </div>
  );
}

function ToolButton({ title, icon, active, disabled, className, onClick }: {
  title: string;
  icon: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  onClick: () => void;
}) {
  const buttonClass = [styles.toolButton, active ? styles.active : '', className || '']
    .filter(Boolean)
    .join(' ');
  return (
    <button
      type="button"
      data-tooltip={title}
      aria-label={title}
      className={buttonClass}
      disabled={disabled}
      onClick={onClick}
    >
      {icon}
    </button>
  );
}

export default function Toolbar({
  view,
  state,
  disabled,
  uploadImage,
  uploadVideo,
  fullscreen,
  onFullscreen,
  config,
  beforeCommand,
  beforeApplySource,
}: ToolbarProps) {
  const [linkVisible, setLinkVisible] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [imageVisible, setImageVisible] = useState(false);
  const [imageTab, setImageTab] = useState('url');
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [videoVisible, setVideoVisible] = useState(false);
  const [videoTab, setVideoTab] = useState('url');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoPoster, setVideoPoster] = useState('');
  const [tableVisible, setTableVisible] = useState(false);
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  const [sourceVisible, setSourceVisible] = useState(false);
  const [sourceHtml, setSourceHtml] = useState('');
  const [insertModal, setInsertModal] = useState<{
    item: ToolbarInsertNodeItem;
    values: Record<string, unknown>;
  } | null>(null);

  const unavailable = disabled || !view || !state;
  const undoable = !!state && canUndo(state);
  const redoable = !!state && canRedo(state);
  const run = (command: Command, itemKey?: ToolbarKey): boolean => {
    if (!view) return false;
    if (itemKey && beforeCommand && beforeCommand(itemKey, command) === false) return false;
    execCommand(view, command);
    return true;
  };

  const currentHeading = state && hasAncestor(state, 'heading')
    ? `h${state.selection.$from.parent.attrs.level || 1}`
    : 'p';
  const currentAlign = state ? state.selection.$from.parent.attrs.align || 'left' : 'left';
  const currentSize = state ? markAttr(state, 'fontSize', 'size') || 'default' : 'default';
  const currentFamily = state ? markAttr(state, 'fontFamily', 'family') || 'default' : 'default';
  const currentLineHeight = state ? state.selection.$from.parent.attrs.lineHeight || 'default' : 'default';
  const currentIndent = state ? state.selection.$from.parent.attrs.indent || 'default' : 'default';

  const headingMenu = (
    <Menu
      selectedKeys={[currentHeading]}
      onClick={({ key }) => run(key === 'p' ? setParagraph : setHeading(Number(key.slice(1))), 'heading')}
    >
      <Menu.Item key="p">正文</Menu.Item>
      {[1, 2, 3, 4, 5, 6].map((level) => (
        <Menu.Item key={`h${level}`}>标题 {level}</Menu.Item>
      ))}
    </Menu>
  );

  const sizeMenu = (
    <Menu
      selectedKeys={[currentSize]}
      onClick={({ key }) => run(key === 'default' ? unsetMark('fontSize') : setMarkAttr('fontSize', 'size', key), 'fontSize')}
    >
      <Menu.Item key="default">默认字号</Menu.Item>
      {FONT_SIZES.map((size) => (
        <Menu.Item key={size}>{size}</Menu.Item>
      ))}
    </Menu>
  );

  const familyMenu = (
    <Menu
      selectedKeys={[currentFamily]}
      onClick={({ key }) => run(key === 'default' ? unsetMark('fontFamily') : setMarkAttr('fontFamily', 'family', key), 'fontFamily')}
    >
      {FONT_FAMILIES.map((font) => (
        <Menu.Item key={font.value}>{font.label}</Menu.Item>
      ))}
    </Menu>
  );

  const lineHeightMenu = (
    <Menu
      selectedKeys={[currentLineHeight]}
      onClick={({ key }) => run(setLineHeight(key === 'default' ? null : key), 'lineHeight')}
    >
      <Menu.Item key="default">默认行高</Menu.Item>
      {LINE_HEIGHT_VALUES.map((value) => (
        <Menu.Item key={value}>{value} 倍行高</Menu.Item>
      ))}
    </Menu>
  );

  const listIndentMenu = (
    <Menu
      onClick={({ key }) => run(key === 'sink' ? sinkList : liftList, 'listIndent')}
    >
      <Menu.Item key="sink" icon={<InsertRowRightOutlined />}>增加缩进（列表）</Menu.Item>
      <Menu.Item key="lift" icon={<InsertRowLeftOutlined />}>减少缩进（列表）</Menu.Item>
    </Menu>
  );

  const paragraphIndentMenu = (
    <Menu
      selectedKeys={[currentIndent]}
      onClick={({ key }) => run(setParagraphIndent(key === 'default' ? null : key), 'paragraphIndent')}
    >
      <Menu.Item key="default">无缩进</Menu.Item>
      {PARAGRAPH_INDENT_VALUES.map((value) => (
        <Menu.Item key={value}>首行缩进 {value === '2em' ? '2' : '4'} 字符</Menu.Item>
      ))}
    </Menu>
  );

  const alignMenu = (
    <Menu selectedKeys={[currentAlign]} onClick={({ key }) => run(setAlign(key), 'align')}>
      <Menu.Item key="left" icon={<AlignLeftOutlined />}>左对齐</Menu.Item>
      <Menu.Item key="center" icon={<AlignCenterOutlined />}>居中</Menu.Item>
      <Menu.Item key="right" icon={<AlignRightOutlined />}>右对齐</Menu.Item>
      <Menu.Item key="justify" icon={<MenuOutlined />}>两端对齐</Menu.Item>
    </Menu>
  );

  const openLink = () => {
    setLinkUrl(state ? String(markAttr(state, 'link', 'href') || '') : '');
    setLinkVisible(true);
  };

  const openSource = () => {
    setSourceHtml(state ? docToHtml(state.doc, state.schema) : '');
    setSourceVisible(true);
  };

  const applySource = () => {
    if (!view || !state) return;
    let html = sourceHtml;
    if (beforeApplySource) {
      const result = beforeApplySource(html);
      if (result === false) return;
      if (typeof result === 'string') html = result;
    }
    const next = htmlToDoc(html, state.schema);
    const tr = state.tr.replace(0, state.doc.content.size, new Slice(next.content, 0, 0));
    view.dispatch(tr);
    setSourceVisible(false);
  };

  const handleInsertNodeClick = (item: ToolbarInsertNodeItem) => {
    if (unavailable || !view) return;
    if (item.fields && item.fields.length > 0) {
      setInsertModal({ item, values: buildInitialFieldValues(item) });
    } else {
      insertConfiguredNode(view, item);
    }
  };

  const renderAttrField = (field: ToolbarAttrField, values: Record<string, unknown>) => {
    const value = values[field.name];
    const onChange = (next: unknown) => {
      setInsertModal((prev) =>
        prev ? { ...prev, values: { ...prev.values, [field.name]: next } } : prev
      );
    };
    switch (field.type) {
      case 'select':
        return (
          <Select
            allowClear
            style={{ width: '100%' }}
            value={value === '' || value === undefined ? undefined : (value as string | number)}
            placeholder={field.placeholder}
            options={field.options}
            onChange={(next) => onChange(next)}
          />
        );
      case 'number':
        return (
          <InputNumber
            style={{ width: '100%' }}
            value={typeof value === 'number' ? value : undefined}
            placeholder={field.placeholder}
            onChange={(next) => onChange(next === null ? undefined : next)}
          />
        );
      case 'textarea':
        return (
          <Input.TextArea
            rows={3}
            value={value === undefined || value === null ? '' : String(value)}
            placeholder={field.placeholder}
            onChange={(event) => onChange(event.target.value)}
          />
        );
      default:
        return (
          <Input
            value={value === undefined || value === null ? '' : String(value)}
            placeholder={field.placeholder}
            onChange={(event) => onChange(event.target.value)}
          />
        );
    }
  };

  const handleUpload = async (file: File) => {
    if (!uploadImage) {
      message.warning('当前编辑器未配置图片上传方法');
      return;
    }
    const hideLoading = message.loading('图片上传中…', 0);
    try {
      const result = await uploadImage(file);
      const normalized = normalizeUploadResult(result, file.name);
      if (!normalized) {
        message.error('图片上传返回结果无效');
        return;
      }
      if (run(insertImage(normalized.src, normalized.alt), 'image')) {
        setImageVisible(false);
      }
    } catch (error) {
      message.error('图片上传失败');
    } finally {
      hideLoading();
    }
  };

  const handleVideoUpload = async (file: File) => {
    if (!uploadVideo) {
      message.warning('当前编辑器未配置视频上传方法');
      return;
    }
    const hideLoading = message.loading('视频上传中…', 0);
    try {
      const result = await uploadVideo(file);
      const normalized = normalizeVideoUploadResult(result);
      if (!normalized) {
        message.error('视频上传返回结果无效');
        return;
      }
      if (run(insertVideo(normalized.src, { poster: normalized.poster, width: normalized.width }), 'video')) {
        setVideoVisible(false);
      }
    } catch (error) {
      message.error('视频上传失败');
    } finally {
      hideLoading();
    }
  };

  const tableMenu = (
    <Menu
      onClick={({ key }) => {
        if (key === 'insert') {
          setTableVisible(true);
          return;
        }
        const actions: Record<string, Command> = {
          rowBefore: addRowBefore,
          rowAfter: addRowAfter,
          colBefore: addColumnBefore,
          colAfter: addColumnAfter,
          removeRow: deleteRow,
          removeCol: deleteColumn,
          removeTable: deleteTable,
        };
        if (actions[key]) run(actions[key], 'table');
      }}
    >
      <Menu.Item key="insert" icon={<TableOutlined />}>插入表格…</Menu.Item>
      <Menu.Divider />
      <Menu.Item key="rowBefore" icon={<InsertRowAboveOutlined />}>上方插入行</Menu.Item>
      <Menu.Item key="rowAfter" icon={<InsertRowBelowOutlined />}>下方插入行</Menu.Item>
      <Menu.Item key="colBefore" icon={<InsertRowLeftOutlined />}>左侧插入列</Menu.Item>
      <Menu.Item key="colAfter" icon={<InsertRowRightOutlined />}>右侧插入列</Menu.Item>
      <Menu.Divider />
      <Menu.Item key="removeRow" icon={<DeleteRowOutlined />}>删除当前行</Menu.Item>
      <Menu.Item key="removeCol" icon={<DeleteColumnOutlined />}>删除当前列</Menu.Item>
      <Menu.Item key="removeTable" icon={<MinusOutlined />}>删除表格</Menu.Item>
    </Menu>
  );

  const builtinItems: Record<ToolbarKey, React.ReactNode> = {
    heading: (
      <Dropdown overlay={headingMenu} trigger={['click']} disabled={unavailable}>
        <button type="button" data-tooltip="标题" aria-label="标题" className={styles.toolButton} disabled={unavailable}>
          <span className={styles.headingIcon}>H</span>
        </button>
      </Dropdown>
    ),
    bold: (
      <ToolButton title="粗体 (Ctrl+B)" icon={<BoldOutlined />} disabled={unavailable} active={!!state && markActive(state, 'strong')} onClick={() => run(toggleByName('strong'), 'bold')} />
    ),
    fontSize: (
      <Dropdown overlay={sizeMenu} trigger={['click']} disabled={unavailable}>
        <button type="button" data-tooltip="字号" aria-label="字号" className={styles.toolButton} disabled={unavailable}>
          <FontSizeOutlined />
        </button>
      </Dropdown>
    ),
    fontFamily: (
      <Dropdown overlay={familyMenu} trigger={['click']} disabled={unavailable}>
        <button type="button" data-tooltip="字体" aria-label="字体" className={styles.toolButton} disabled={unavailable}>
          <span className={styles.fontFamilyIcon}>F</span>
        </button>
      </Dropdown>
    ),
    italic: (
      <ToolButton title="斜体 (Ctrl+I)" icon={<ItalicOutlined />} disabled={unavailable} active={!!state && markActive(state, 'em')} onClick={() => run(toggleByName('em'), 'italic')} />
    ),
    underline: (
      <ToolButton title="下划线 (Ctrl+U)" icon={<UnderlineOutlined />} disabled={unavailable} active={!!state && markActive(state, 'underline')} onClick={() => run(toggleByName('underline'), 'underline')} />
    ),
    strike: (
      <ToolButton title="删除线" icon={<StrikethroughOutlined />} disabled={unavailable} active={!!state && markActive(state, 'strike')} onClick={() => run(toggleByName('strike'), 'strike')} />
    ),
    lineHeight: (
      <Dropdown overlay={lineHeightMenu} trigger={['click']} disabled={unavailable}>
        <button type="button" data-tooltip="行高" aria-label="行高" className={styles.toolButton} disabled={unavailable}>
          <LineHeightOutlined />
        </button>
      </Dropdown>
    ),
    orderedList: (
      <ToolButton title="有序列表" icon={<OrderedListOutlined />} disabled={unavailable} active={!!state && hasAncestor(state, 'ordered_list')} onClick={() => run(wrapOrderedList, 'orderedList')} />
    ),
    bulletList: (
      <ToolButton title="无序列表" icon={<UnorderedListOutlined />} disabled={unavailable} active={!!state && hasAncestor(state, 'bullet_list')} onClick={() => run(wrapBulletList, 'bulletList')} />
    ),
    textColor: (
      <Popover
        trigger="click"
        placement="bottomLeft"
        content={<ColorPanel colors={TEXT_COLORS} onSelect={(color) => run(setMarkAttr('textColor', 'color', color), 'textColor')} />}
      >
        <button type="button" data-tooltip="文字颜色" aria-label="文字颜色" className={styles.toolButton} disabled={unavailable}>
          <FontColorsOutlined />
        </button>
      </Popover>
    ),
    bgColor: (
      <Popover
        trigger="click"
        placement="bottomLeft"
        content={<ColorPanel colors={BG_COLORS} onSelect={(color) => run(setMarkAttr('textHighlight', 'background', color), 'bgColor')} />}
      >
        <button type="button" data-tooltip="背景色" aria-label="背景色" className={styles.toolButton} disabled={unavailable}>
          <BgColorsOutlined />
        </button>
      </Popover>
    ),
    link: (
      <ToolButton title="插入链接" icon={<LinkOutlined />} disabled={unavailable} active={!!state && markActive(state, 'link')} onClick={openLink} />
    ),
    unlink: (
      <ToolButton title="取消链接" icon={<DisconnectOutlined />} disabled={unavailable} onClick={() => run(unsetMark('link'), 'unlink')} />
    ),
    image: (
      <ToolButton title="插入图片" icon={<PictureOutlined />} disabled={unavailable} onClick={() => setImageVisible(true)} />
    ),
    video: (
      <ToolButton title="插入视频" icon={<VideoCameraOutlined />} disabled={unavailable} onClick={() => setVideoVisible(true)} />
    ),
    align: (
      <Dropdown overlay={alignMenu} trigger={['click']} disabled={unavailable}>
        <button type="button" data-tooltip="对齐方式" aria-label="对齐方式" className={styles.toolButton} disabled={unavailable}>
          <MenuOutlined />
        </button>
      </Dropdown>
    ),
    blockquote: (
      <ToolButton title="引用" icon={<span className={styles.quoteIcon}>“</span>} disabled={unavailable} active={!!state && hasAncestor(state, 'blockquote')} onClick={() => run(setBlockquote, 'blockquote')} />
    ),
    codeBlock: (
      <ToolButton title="代码块" icon={<span className={styles.codeIcon}>&gt;_</span>} disabled={unavailable} active={!!state && hasAncestor(state, 'code_block')} onClick={() => run(setCodeBlock, 'codeBlock')} />
    ),
    table: (
      <Dropdown overlay={tableMenu} trigger={['click']} disabled={unavailable}>
        <button
          type="button"
          data-tooltip="表格"
          aria-label="表格"
          className={`${styles.toolButton} ${state && hasAncestor(state, 'table') ? styles.active : ''}`}
          disabled={unavailable}
        >
          <TableOutlined />
        </button>
      </Dropdown>
    ),
    listIndent: (
      <Dropdown overlay={listIndentMenu} trigger={['click']} disabled={unavailable}>
        <button type="button" data-tooltip="列表缩进" aria-label="列表缩进" className={styles.toolButton} disabled={unavailable}>
          <InsertRowRightOutlined />
        </button>
      </Dropdown>
    ),
    paragraphIndent: (
      <Dropdown overlay={paragraphIndentMenu} trigger={['click']} disabled={unavailable}>
        <button type="button" data-tooltip="段落缩进" aria-label="段落缩进" className={styles.toolButton} disabled={unavailable}>
          <span className={styles.paragraphIndentIcon}>¶</span>
        </button>
      </Dropdown>
    ),
    hr: (
      <ToolButton title="分割线" icon={<MinusOutlined />} disabled={unavailable} onClick={() => run(insertHr(), 'hr')} />
    ),
    source: (
      <ToolButton title="HTML 源码" icon={<FileTextOutlined />} disabled={unavailable} onClick={openSource} />
    ),
    fullscreen: (
      <ToolButton title={fullscreen ? '退出全屏' : '全屏'} icon={fullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />} onClick={onFullscreen} />
    ),
    clearFormat: (
      <ToolButton title="清除格式" icon={<EditOutlined />} disabled={unavailable} onClick={() => run(clearFormat(), 'clearFormat')} />
    ),
    undo: (
      <ToolButton title="撤销 (Ctrl+Z)" icon={<UndoOutlined />} className={styles.undoButton} disabled={unavailable || !undoable} onClick={() => run(undo, 'undo')} />
    ),
    redo: (
      <ToolButton title="重做 (Ctrl+Y)" icon={<RedoOutlined />} disabled={unavailable || !redoable} onClick={() => run(redo, 'redo')} />
    ),
  };

  const toolbarClass = [styles.toolbar, config?.className || ''].filter(Boolean).join(' ');
  const resolvedItems = resolveToolbarItems(config);

  return (
    <div className={toolbarClass}>
      {resolvedItems.map((item, index) => {
        if (isDivider(item)) {
          return <div key={`divider-${index}`} className={styles.toolbarDivider} aria-hidden="true" />;
        }
        if (typeof item === 'string') {
          return <React.Fragment key={`${item}-${index}`}>{builtinItems[item]}</React.Fragment>;
        }
        if (isInsertNodeItem(item)) {
          return (
            <ToolButton
              key={`${item.key}-${index}`}
              title={item.title}
              icon={item.icon || <PlusOutlined />}
              className={item.className}
              disabled={unavailable || !!item.disabled}
              onClick={() => handleInsertNodeClick(item)}
            />
          );
        }
        const itemDisabled = unavailable || !!item.disabled;
        return (
          <ToolButton
            key={`${item.key}-${index}`}
            title={item.title}
            icon={item.icon}
            className={item.className}
            disabled={itemDisabled}
            onClick={() => {
              if (!view || itemDisabled || !item.onClick) return;
              item.onClick(view);
              view.focus();
            }}
          />
        );
      })}

      <Modal
        title="插入链接"
        visible={linkVisible}
        okText="确定"
        cancelText="取消"
        onCancel={() => setLinkVisible(false)}
        onOk={() => {
          if (!linkUrl.trim()) {
            message.warning('请输入链接地址');
            return;
          }
          if (!run(setLink(linkUrl), 'link')) return;
          setLinkVisible(false);
        }}
      >
        <Input
          placeholder="https://example.com"
          value={linkUrl}
          onChange={(event) => setLinkUrl(event.target.value)}
        />
      </Modal>

      <Modal
        title="插入图片"
        visible={imageVisible}
        okText="确定"
        cancelText="取消"
        onCancel={() => setImageVisible(false)}
        onOk={() => {
          if (imageTab === 'url') {
            if (!imageUrl.trim()) {
              message.warning('请输入图片地址');
              return;
            }
            if (!run(insertImage(imageUrl, imageAlt), 'image')) return;
          }
          setImageVisible(false);
          setImageUrl('');
          setImageAlt('');
        }}
      >
        <Tabs activeKey={imageTab} onChange={setImageTab}>
          <Tabs.TabPane tab="网络图片" key="url">
            <Input
              placeholder="https://example.com/image.png"
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
            />
            <Input
              className={styles.modalField}
              placeholder="图片描述（可选）"
              value={imageAlt}
              onChange={(event) => setImageAlt(event.target.value)}
            />
          </Tabs.TabPane>
          <Tabs.TabPane tab="本地上传" key="upload">
            <Upload
              accept="image/*"
              showUploadList={false}
              beforeUpload={(file) => {
                handleUpload(file as File);
                return false;
              }}
            >
              <Button icon={<UploadOutlined />}>选择图片</Button>
            </Upload>
          </Tabs.TabPane>
        </Tabs>
      </Modal>

      <Modal
        title="插入视频"
        visible={videoVisible}
        okText="确定"
        cancelText="取消"
        onCancel={() => setVideoVisible(false)}
        onOk={() => {
          if (videoTab === 'url') {
            if (!videoUrl.trim()) {
              message.warning('请输入视频地址');
              return;
            }
            if (!run(insertVideo(videoUrl, { poster: videoPoster || undefined }), 'video')) return;
            setVideoVisible(false);
            setVideoUrl('');
            setVideoPoster('');
          } else {
            setVideoVisible(false);
          }
        }}
      >
        <Tabs activeKey={videoTab} onChange={setVideoTab}>
          <Tabs.TabPane tab="网络视频" key="url">
            <Input
              placeholder="https://example.com/video.mp4"
              value={videoUrl}
              onChange={(event) => setVideoUrl(event.target.value)}
            />
            <Input
              className={styles.modalField}
              placeholder="封面图地址（可选）"
              value={videoPoster}
              onChange={(event) => setVideoPoster(event.target.value)}
            />
          </Tabs.TabPane>
          <Tabs.TabPane tab="本地上传" key="upload">
            <Upload
              accept="video/*"
              showUploadList={false}
              beforeUpload={(file) => {
                void handleVideoUpload(file as File);
                return false;
              }}
            >
              <Button icon={<UploadOutlined />}>选择视频</Button>
            </Upload>
            {!uploadVideo && (
              <div style={{ marginTop: 8, fontSize: 12, color: '#999' }}>
                当前未配置 uploadVideo 上传函数，本地上传不可用，可使用「网络视频」或传入 uploadVideo。
              </div>
            )}
          </Tabs.TabPane>
        </Tabs>
      </Modal>

      <Modal
        title="插入表格"
        visible={tableVisible}
        okText="插入"
        cancelText="取消"
        onCancel={() => setTableVisible(false)}
        onOk={() => {
          if (!run(insertTable(rows, cols), 'table')) return;
          setTableVisible(false);
        }}
      >
        <Space>
          <span>行数</span>
          <InputNumber min={1} max={20} value={rows} onChange={(value) => setRows(Number(value) || 3)} />
          <span>列数</span>
          <InputNumber min={1} max={20} value={cols} onChange={(value) => setCols(Number(value) || 3)} />
        </Space>
      </Modal>

      <Modal
        title="HTML 源码"
        visible={sourceVisible}
        width={720}
        okText="应用"
        cancelText="取消"
        onCancel={() => setSourceVisible(false)}
        onOk={applySource}
      >
        <Input.TextArea
          rows={16}
          value={sourceHtml}
          onChange={(event) => setSourceHtml(event.target.value)}
        />
      </Modal>

      <Modal
        title={insertModal ? insertModal.item.title : '插入节点'}
        visible={!!insertModal}
        width={480}
        okText="插入"
        cancelText="取消"
        onCancel={() => setInsertModal(null)}
        onOk={() => {
          if (!insertModal || !view) return;
          const ok = insertConfiguredNode(view, insertModal.item, insertModal.values);
          if (ok) setInsertModal(null);
        }}
      >
        {insertModal && (
          <Form labelCol={{ span: 5 }} wrapperCol={{ span: 19 }}>
            {(insertModal.item.fields || []).map((field) => (
              <Form.Item key={field.name} label={field.label} style={{ marginBottom: 16 }}>
                {renderAttrField(field, insertModal.values)}
              </Form.Item>
            ))}
          </Form>
        )}
      </Modal>
    </div>
  );
}
