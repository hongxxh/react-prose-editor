import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Button, Card, Col, Divider, Input, InputNumber, message, Modal, Row, Select, Space, Switch, Tag, Typography } from 'antd';
import {
  ClockCircleOutlined,
  CodeOutlined,
  CopyOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  MessageOutlined,
  ReloadOutlined,
  TagOutlined,
} from '@ant-design/icons';
import RichEditor, {
  BeforeApplySourceFn,
  BeforeCommandFn,
  createFormulaExtension,
  createLinkCardExtension,
  createMarkdownExtension,
  createMentionExtension,
  FormulaEditRequest,
  RichEditorHandle,
  RichEditorProps,
  RichExtension,
  ToolbarConfig,
  UploadImageFn,
  UploadVideoFn,
} from 'rich-editor';
import { badgeNodeSpec, calloutNodeSpec } from './custom-nodes';
import {
  createMaxLengthPlugin,
  createProtectedHeadingPlugin,
  createShortcutInterceptPlugin,
} from './intercept-plugins';
import {
  katexRenderHtml,
  markdownParser,
  renderFormulasInHtml,
  turndownService,
} from './formula-markdown-tools';
import 'katex/dist/katex.min.css';
import { fetchLinkMetaMock, searchUsersAsync } from './mention-linkcard-tools';

const { Title, Text, Paragraph } = Typography;

const DEFAULT_HTML = `
<h2>欢迎使用 rich-editor</h2>
<p>这是一个基于 <strong>ProseMirror</strong> 与 <span style="color: #1890ff">React</span> 的富文本编辑器组件。</p>
<ul>
  <li><p>支持标题、列表、引用、代码块、表格、图片、视频、链接与对齐</p></li>
  <li><p>支持行高、首行缩进、字号、字体、文字颜色与背景色</p></li>
  <li><p>支持通过 ref 命令式调用，以及通过 <strong>customNodes</strong> 扩展自定义节点</p></li>
</ul>
<blockquote><p>试试右侧工具栏的图片上传、HTML 源码编辑与全屏功能。</p></blockquote>
`;

const TEMPLATE_ARTICLE = `
<h1>项目季度复盘报告</h1>
<p style="text-align: center; color: #666666">产品团队 · 内部文档</p>
<h2>核心指标</h2>
<table><tbody>
<tr><th><p>指标</p></th><th><p>目标</p></th><th><p>实际</p></th></tr>
<tr><td><p>活跃用户</p></td><td><p>10 万</p></td><td><p>12.8 万</p></td></tr>
<tr><td><p>留存率</p></td><td><p>40%</p></td><td><p>46%</p></td></tr>
</tbody></table>
<h3>下阶段计划</h3>
<ol>
  <li><p>优化编辑器首屏加载性能</p></li>
  <li><p>补充更多业务自定义节点</p></li>
</ol>
<div data-callout="success"><p>本季度目标已超额完成 🎉</p></div>
`;

type UploadMode = 'local' | 'object' | 'fail';

const VIDEO_POSTER_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="100%" height="100%" fill="#1f1f1f"/><text x="50%" y="50%" fill="#fff" font-size="28" text-anchor="middle" dominant-baseline="middle">自定义视频封面 Poster</text></svg>');
type ToolbarPreset = 'default' | 'minimal' | 'noMedia' | 'customItems' | 'insertNodes' | 'hidden';

export default function App() {
  const editorRef = useRef<RichEditorHandle>(null);
  const [html, setHtml] = useState(DEFAULT_HTML);
  const [readOnly, setReadOnly] = useState(false);
  const [placeholder, setPlaceholder] = useState('请输入内容…');
  const [height, setHeight] = useState<number>(360);
  const [enableCustomNodes, setEnableCustomNodes] = useState(true);
  const [uploadMode, setUploadMode] = useState<UploadMode>('local');
  const [videoMode, setVideoMode] = useState<UploadMode>('object');
  const [enableMaxLength, setEnableMaxLength] = useState(false);
  const [enableProtect, setEnableProtect] = useState(false);
  const [enableShortcut, setEnableShortcut] = useState(false);
  const [enablePasteClean, setEnablePasteClean] = useState(false);
  const [enableBeforeCommand, setEnableBeforeCommand] = useState(false);
  const [enableBeforeSource, setEnableBeforeSource] = useState(false);
  const [enableFormulaExt, setEnableFormulaExt] = useState(true);
  const [enableMarkdownExt, setEnableMarkdownExt] = useState(true);
  const [enableMarkdownInputRules, setEnableMarkdownInputRules] = useState(false);
  const [enableExternalFormulaEditor, setEnableExternalFormulaEditor] = useState(false);
  const [enableMentionExt, setEnableMentionExt] = useState(true);
  const [enableLinkCardExt, setEnableLinkCardExt] = useState(true);
  const [externalFormulaReq, setExternalFormulaReq] = useState<FormulaEditRequest | null>(null);
  const [externalFormulaDraft, setExternalFormulaDraft] = useState('');
  const externalEditorSwitchRef = useRef(enableExternalFormulaEditor);
  externalEditorSwitchRef.current = enableExternalFormulaEditor;
  const [toolbarPreset, setToolbarPreset] = useState<ToolbarPreset>('default');
  const [previewTab, setPreviewTab] = useState<'preview' | 'source'>('preview');
  const [logs, setLogs] = useState<string[]>(['初始化完成']);

  const appendLog = useCallback((entry: string) => {
    const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    setLogs((prev) => [`[${time}] ${entry}`, ...prev].slice(0, 50));
  }, []);

  const customNodes = useMemo<RichEditorProps['customNodes']>(
    () => (enableCustomNodes ? { callout: calloutNodeSpec, badge: badgeNodeSpec } : undefined),
    [enableCustomNodes]
  );

  // 公式扩展包含 Schema 节点，单独 memoize，避免 Markdown 开关切换时重建 Schema
  const formulaExtension = useMemo(
    () => (enableFormulaExt
      ? createFormulaExtension({
          renderHtml: katexRenderHtml,
          editFormula: (req) => {
            if (!externalEditorSwitchRef.current) return false; // 回退到内置默认编辑弹窗
            setExternalFormulaDraft(req.latex);
            setExternalFormulaReq(req);
            return true;
          },
        })
      : undefined),
    [enableFormulaExt]
  );

  // Markdown 扩展由外部注入解析器（markdown-it）与导出器（turndown），渲染公式标签复用上方外部插件规则
  const markdownExtension = useMemo(
    () => (enableMarkdownExt
      ? createMarkdownExtension({
          markdownToHtml: (md) => markdownParser.render(md),
          htmlToMarkdown: (docHtml) => turndownService.turndown(docHtml),
          inputRules: enableMarkdownInputRules,
        })
      : undefined),
    [enableMarkdownExt, enableMarkdownInputRules]
  );

  const mentionExtension = useMemo(
    () => (enableMentionExt
      ? createMentionExtension({
          loadItems: searchUsersAsync,
          onMentionClick: (item) => {
            message.info(`提及点击回调：${item.label}（${item.description || item.id}）`);
          },
        })
      : undefined),
    [enableMentionExt]
  );

  const linkCardExtension = useMemo(
    () => (enableLinkCardExt
      ? createLinkCardExtension({
          fetchLinkMeta: fetchLinkMetaMock,
          pasteBehavior: 'ask',
          hoverPreview: true,
        })
      : undefined),
    [enableLinkCardExt]
  );

  const extensionsProp = useMemo<RichExtension[]>(() => {
    const list: RichExtension[] = [];
    if (formulaExtension) list.push(formulaExtension);
    if (markdownExtension) list.push(markdownExtension);
    if (mentionExtension) list.push(mentionExtension);
    if (linkCardExtension) list.push(linkCardExtension);
    return list;
  }, [formulaExtension, markdownExtension, mentionExtension, linkCardExtension]);

  const toolbarProp = useMemo<boolean | ToolbarConfig>(() => {
    switch (toolbarPreset) {
      case 'minimal':
        return {
          items: [
            'heading', '|', 'bold', 'italic', 'underline', 'strike', '|',
            'orderedList', 'bulletList', '|', 'link', '|', 'undo', 'redo',
          ],
        };
      case 'noMedia':
        return { exclude: ['image', 'table', 'fullscreen', 'source'] };
      case 'customItems':
        return {
          items: [
            'undo', 'redo', 'divider', 'bold', 'italic', 'heading', 'divider',
            {
              key: 'insertTime',
              title: '插入当前时间（自定义按钮）',
              icon: <ClockCircleOutlined />,
              onClick: (view) => {
                const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
                const node = view.state.schema.text(`[${time}] `);
                view.dispatch(view.state.tr.replaceSelectionWith(node, false));
              },
            },
            'divider',
          ],
        };
      case 'insertNodes':
        return {
          items: [
            'undo', 'redo', 'divider', 'bold', 'italic', 'divider',
            {
              kind: 'insertNode',
              key: 'insertCallout',
              nodeType: 'callout',
              title: '插入提示块（弹窗定义属性）',
              icon: <MessageOutlined />,
              attrs: { type: 'info' },
              fields: [
                {
                  name: 'type',
                  label: '提示类型',
                  type: 'select',
                  defaultValue: 'info',
                  options: [
                    { label: 'Info 蓝色', value: 'info' },
                    { label: 'Warning 黄色', value: 'warning' },
                    { label: 'Success 绿色', value: 'success' },
                  ],
                },
              ],
            },
            {
              kind: 'insertNode',
              key: 'insertBadge',
              nodeType: 'badge',
              title: '插入标签（弹窗定义 text/tone）',
              icon: <TagOutlined />,
              attrs: { text: '重点', tone: 'orange' },
              fields: [
                { name: 'text', label: '标签文字', type: 'text', placeholder: '请输入标签文字' },
                {
                  name: 'tone',
                  label: '标签颜色',
                  type: 'select',
                  options: [
                    { label: '蓝色', value: 'blue' },
                    { label: '橙色', value: 'orange' },
                    { label: '绿色', value: 'green' },
                  ],
                },
              ],
            },
            {
              kind: 'insertNode',
              key: 'insertWarningQuick',
              nodeType: 'callout',
              title: '一键插入固定属性警告块（无弹窗）',
              icon: <ExclamationCircleOutlined />,
              attrs: { type: 'warning' },
              content: '<p>固定属性 + content 指定初始子内容</p>',
            },
          ],
        };
      case 'hidden':
        return { visible: false };
      default:
        return true;
    }
  }, [toolbarPreset]);

  const uploadImage = useCallback<UploadImageFn>(
    (file: File) => {
      appendLog(`uploadImage: 开始上传 ${file.name} (${file.type || 'unknown'}, ${Math.round(file.size / 1024)} KB)`);
      if (uploadMode === 'fail') {
        return new Promise((_, reject) =>
          setTimeout(() => {
            reject(new Error('模拟上传失败'));
            appendLog('uploadImage: 模拟上传失败，已触发错误提示');
          }, 600)
        );
      }
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          setTimeout(() => {
            const url = String(reader.result || '');
            if (uploadMode === 'object') {
              appendLog('uploadImage: 模拟上传成功，返回对象 { url, alt }');
              resolve({ url, alt: file.name });
            } else {
              appendLog('uploadImage: 模拟上传成功，返回 URL 字符串');
              resolve(url);
            }
          }, 500);
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
    },
    [appendLog, uploadMode]
  );

  const uploadVideo = useCallback<UploadVideoFn>(
    (file: File) => {
      appendLog(`uploadVideo: 开始上传 ${file.name} (${file.type || 'video/mp4'}, ${Math.round(file.size / 1024)} KB)`);
      if (videoMode === 'fail') {
        return new Promise((_, reject) =>
          setTimeout(() => {
            reject(new Error('模拟视频上传失败'));
            appendLog('uploadVideo: 模拟上传失败');
          }, 500)
        );
      }
      return new Promise((resolve) => {
        setTimeout(() => {
          const url = URL.createObjectURL(file);
          if (videoMode === 'object') {
            appendLog('uploadVideo: 模拟上传成功，返回 { url, poster, width }');
            resolve({ url, poster: VIDEO_POSTER_SVG, width: 560 });
          } else {
            appendLog('uploadVideo: 模拟上传成功，返回 blob URL 字符串');
            resolve(url);
          }
        }, 500);
      });
    },
    [appendLog, videoMode]
  );

  const editorPlugins = useMemo<RichEditorProps['plugins']>(() => {
    if (!enableMaxLength && !enableProtect && !enableShortcut) return undefined;
    return (defaultPlugins) => {
      const customPlugins = [];
      if (enableShortcut) customPlugins.push(createShortcutInterceptPlugin());
      if (enableMaxLength) customPlugins.push(createMaxLengthPlugin(500));
      if (enableProtect) customPlugins.push(createProtectedHeadingPlugin());
      // 自定义插件放在默认 keymap 之前，确保快捷键与 filterTransaction 优先响应
      return [...customPlugins, ...defaultPlugins];
    };
  }, [enableMaxLength, enableProtect, enableShortcut]);

  const transformPastedHTML = useMemo(() => {
    if (!enablePasteClean) return undefined;
    return (pasted: string) => {
      const div = document.createElement('div');
      div.innerHTML = pasted;
      div.querySelectorAll('*').forEach((el) => {
        el.removeAttribute('style');
        el.removeAttribute('class');
      });
      return div.innerHTML;
    };
  }, [enablePasteClean]);

  const transformPastedText = useMemo(() => {
    if (!enablePasteClean) return undefined;
    return (text: string) => text.replace(/违禁词/g, '***');
  }, [enablePasteClean]);

  const beforeCommand = useCallback<BeforeCommandFn>(
    (key) => {
      if (enableBeforeCommand && key === 'clearFormat') {
        message.warning('beforeCommand 已拦截「清除格式」按钮命令');
        return false;
      }
      return true;
    },
    [enableBeforeCommand]
  );

  const beforeApplySource = useCallback<BeforeApplySourceFn>(
    (source) => {
      if (enableBeforeSource && (source.includes('<script') || source.includes('forbidden'))) {
        message.error('beforeApplySource 校验失败：禁止包含 <script> 或 forbidden 关键词');
        return false;
      }
      return source;
    },
    [enableBeforeSource]
  );

  const handleChange = useCallback((next: string) => {
    setHtml(next);
  }, []);

  const handleInsertCallout = () => {
    const ok = editorRef.current?.insertNode({
      type: 'callout',
      attrs: { type: 'warning' },
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: '这是一条通过 ref.insertNode(JSON) 插入的自定义提示块。' }],
        },
      ],
    });
    appendLog(`insertNode(callout JSON) => ${ok}`);
    if (!ok && !enableCustomNodes) {
      message.warning('当前未启用 customNodes，无法插入 callout 节点');
    }
  };

  const handleInsertHtml = () => {
    const ok = editorRef.current?.insertNode(
      '<p><strong>[插入的 HTML]</strong> 支持 HTML 字符串、PM Node 或 JSON 数组。</p>'
    );
    appendLog(`insertNode(HTML 字符串) => ${ok}`);
  };

  const handleCopy = async () => {
    const current = editorRef.current?.getHTML() ?? '';
    try {
      await navigator.clipboard.writeText(current);
      message.success('当前 HTML 已复制到剪贴板');
    } catch {
      message.info('浏览器限制剪贴板访问，请从右侧源码面板手动复制');
    }
  };

  return (
    <div className="demo-page">
      <header className="demo-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>rich-editor</Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            基于 ProseMirror + React 的富文本编辑器 · 构建与 API 演示
          </Paragraph>
        </div>
        <Space wrap>
          <Tag color="blue">ESM + CJS</Tag>
          <Tag color="green">TypeScript</Tag>
          <Tag color="purple">Custom Schema</Tag>
        </Space>
      </header>

      <Card title="交互控制台" size="small" style={{ marginBottom: 16 }}>
        <Row gutter={[16, 12]} align="middle">
          <Col flex="none"><Text strong>Props：</Text></Col>
          <Col flex="none">
            <Space>
              <span>只读 readOnly</span>
              <Switch
                checked={readOnly}
                onChange={(checked) => {
                  setReadOnly(checked);
                  appendLog(`prop readOnly => ${checked}`);
                }}
              />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>启用 customNodes</span>
              <Switch
                checked={enableCustomNodes}
                onChange={(checked) => {
                  setEnableCustomNodes(checked);
                  appendLog(`customNodes ${checked ? '已挂载' : '已移除（重建 EditorView）'}`);
                }}
              />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>最小高度 height</span>
              <InputNumber min={120} max={800} value={height} onChange={(v) => setHeight(v || 120)} />
            </Space>
          </Col>
          <Col flex="auto">
            <Space style={{ width: '100%' }}>
              <span className="nowrap">占位符 placeholder</span>
              <Input
                value={placeholder}
                style={{ maxWidth: 260 }}
                onChange={(e) => setPlaceholder(e.target.value)}
              />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <Text strong>uploadImage：</Text>
              <Select<UploadMode>
                value={uploadMode}
                style={{ width: 230 }}
                onChange={(v) => setUploadMode(v)}
                options={[
                  { value: 'local', label: '模拟上传：返回 URL 字符串' },
                  { value: 'object', label: '模拟上传：返回 { url, alt }' },
                  { value: 'fail', label: '模拟上传失败' },
                ]}
              />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <Text strong>uploadVideo：</Text>
              <Select<UploadMode>
                value={videoMode}
                style={{ width: 250 }}
                onChange={(v) => setVideoMode(v)}
                options={[
                  { value: 'object', label: '模拟上传：返回 { url, poster, width }' },
                  { value: 'local', label: '模拟上传：返回 blob URL 字符串' },
                  { value: 'fail', label: '模拟视频上传失败' },
                ]}
              />
            </Space>
          </Col>
        </Row>

        <Divider style={{ margin: '12px 0' }} />

        <Row gutter={[16, 12]} align="middle" style={{ marginBottom: 12 }}>
          <Col flex="none"><Text strong>Toolbar 配置：</Text></Col>
          <Col flex="none">
            <Select<ToolbarPreset>
              value={toolbarPreset}
              style={{ width: 300 }}
              onChange={(v) => {
                setToolbarPreset(v);
                if (v === 'insertNodes' && !enableCustomNodes) {
                  setEnableCustomNodes(true);
                }
                appendLog(`切换 toolbar 预设 => ${v}`);
              }}
              options={[
                { value: 'default', label: '默认：true / 不传（全部 28 项）' },
                { value: 'minimal', label: '极简：items 自定义顺序 + 分隔线' },
                { value: 'noMedia', label: '排除：exclude 隐藏图片/表格/全屏/源码' },
                { value: 'customItems', label: '扩展：自定义按钮 + 分隔线清理' },
                { value: 'insertNodes', label: '插入节点：新增按钮插入自定义节点（支持属性弹窗）' },
                { value: 'hidden', label: '隐藏：{ visible: false }（或 toolbar={false}）' },
              ]}
            />
          </Col>
          <Col flex="auto">
            <Text type="secondary" code className="toolbar-preview">
              toolbar={toolbarPreset === 'default' ? 'true（默认）' : JSON.stringify(toolbarProp, (_, v) => (typeof v === 'function' ? '[Function]' : v))}
            </Text>
          </Col>
        </Row>

        <Divider style={{ margin: '12px 0' }} />

        <Row gutter={[8, 8]} align="middle">
          <Col flex="none"><Text strong>Handle：</Text></Col>
          <Col><Button size="small" onClick={handleCopy} icon={<CopyOutlined />}>getHTML 并复制</Button></Col>
          <Col><Button size="small" onClick={() => { editorRef.current?.setHTML(TEMPLATE_ARTICLE); appendLog('setHTML(复盘模板)（不入撤销栈）'); }}>setHTML 模板</Button></Col>
          <Col><Button size="small" disabled={!enableCustomNodes || readOnly} onClick={handleInsertCallout}>insertNode 自定义节点</Button></Col>
          <Col><Button size="small" disabled={readOnly} onClick={handleInsertHtml}>insertNode HTML</Button></Col>
          <Col><Button size="small" onClick={() => { editorRef.current?.focus(); appendLog('focus()'); }}>focus</Button></Col>
          <Col><Button size="small" danger disabled={readOnly} onClick={() => { editorRef.current?.clear(); appendLog('clear()'); }}>clear</Button></Col>
        </Row>
      </Card>

      <Card
        title="编辑与操作拦截 Hooks"
        size="small"
        style={{ marginBottom: 16 }}
        extra={<Text type="secondary">plugins（filterTransaction/快捷键）· 粘贴清洗 · beforeCommand · beforeApplySource</Text>}
      >
        <Row gutter={[16, 12]} align="middle">
          <Col flex="none">
            <Space>
              <span>字数上限 500 字</span>
              <Switch checked={enableMaxLength} onChange={setEnableMaxLength} />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>一级标题禁删保护</span>
              <Switch checked={enableProtect} onChange={setEnableProtect} />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>拦截快捷键 Cmd/Ctrl+B</span>
              <Switch checked={enableShortcut} onChange={setEnableShortcut} />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>粘贴样式清洗/违禁词替换</span>
              <Switch checked={enablePasteClean} onChange={setEnablePasteClean} />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>拦截「清除格式」命令</span>
              <Switch checked={enableBeforeCommand} onChange={setEnableBeforeCommand} />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>源码弹窗禁用词校验</span>
              <Switch checked={enableBeforeSource} onChange={setEnableBeforeSource} />
            </Space>
          </Col>
        </Row>
        <Paragraph type="secondary" style={{ fontSize: 12, marginTop: 8, marginBottom: 0 }}>
          提示：源码校验开启时，在工具栏「HTML 源码」弹窗里输入包含 forbidden 的文本点「应用」会被拒绝且弹窗保留；粘贴清洗对带背景色/颜色的 HTML 粘贴和纯文本「违禁词」生效。
        </Paragraph>
      </Card>

      <Card
        title="功能插件包扩展（统一 RichExtension 插件机制 · 外部工具注入）"
        size="small"
        style={{ marginBottom: 16 }}
        extra={<Tag color="geekblue">extensions</Tag>}
      >
        <Row gutter={[16, 12]} align="middle">
          <Col flex="none">
            <Space>
              <span>公式插件包 (KaTeX)</span>
              <Switch checked={enableFormulaExt} onChange={setEnableFormulaExt} />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>Markdown 插件包 (markdown-it / turndown)</span>
              <Switch checked={enableMarkdownExt} onChange={setEnableMarkdownExt} />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>Markdown 快捷输入规则</span>
              <Switch checked={enableMarkdownInputRules} onChange={setEnableMarkdownInputRules} />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>注入外部公式编辑器</span>
              <Switch checked={enableExternalFormulaEditor} onChange={setEnableExternalFormulaEditor} />
            </Space>
          </Col>
        </Row>
        <Row gutter={[16, 12]} align="middle" style={{ marginTop: 12 }}>
          <Col flex="none">
            <Space>
              <span>@ 提及插件包（异步搜索源）</span>
              <Switch checked={enableMentionExt} onChange={setEnableMentionExt} />
            </Space>
          </Col>
          <Col flex="none">
            <Space>
              <span>链接卡片插件包（外部元数据接口）</span>
              <Switch checked={enableLinkCardExt} onChange={setEnableLinkCardExt} />
            </Space>
          </Col>
          <Col flex="auto">
            <Text type="secondary" style={{ fontSize: 12 }}>
              输入 @ 或点击工具栏 @ 按钮唤起搜索；悬停文中链接可预览或一键转卡片，也可粘贴纯 URL 体验转卡片。
            </Text>
          </Col>
        </Row>
        <Paragraph type="secondary" style={{ fontSize: 12, marginTop: 8, marginBottom: 0 }}>
          提示：库本身不依赖 KaTeX / markdown-it / turndown，以上外部库全部由业务侧通过插件 options 注入。
          试试工具栏末尾的「ƒx / ∑ / 导入 Markdown / 导出 Markdown」按钮；粘贴纯文本 Markdown 会自动转富文本；
          开启「Markdown 快捷输入规则」后可输入 # 空格、- 空格、**加粗**、$x^2$ 实时转换。
          注意：关闭公式插件会移除公式 Schema，文档中已有公式将无法再被识别，请保持启用以体验编辑。
        </Paragraph>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} xl={14}>
          <Card
            title="编辑器实例"
            size="small"
            extra={<Text type="secondary">图片/视频支持工具栏上传、粘贴文件、拖拽文件</Text>}
          >
            <RichEditor
              ref={editorRef}
              value={html}
              onChange={handleChange}
              placeholder={placeholder}
              height={height}
              readOnly={readOnly}
              uploadImage={uploadImage}
              uploadVideo={uploadVideo}
              customNodes={customNodes}
              toolbar={toolbarProp}
              plugins={editorPlugins}
              transformPastedHTML={transformPastedHTML}
              transformPastedText={transformPastedText}
              beforeCommand={beforeCommand}
              beforeApplySource={beforeApplySource}
              extensions={extensionsProp}
            />
          </Card>
        </Col>

        <Col xs={24} xl={10}>
          <Card
            title={
              <Space>
                {previewTab === 'preview' ? <EyeOutlined /> : <CodeOutlined />}
                <span>{previewTab === 'preview' ? '实时渲染结果' : '实时 HTML 输出'}</span>
              </Space>
            }
            size="small"
            extra={
              <Space>
                <Button
                  size="small"
                  type={previewTab === 'preview' ? 'primary' : 'default'}
                  onClick={() => setPreviewTab('preview')}
                >
                  预览
                </Button>
                <Button
                  size="small"
                  type={previewTab === 'source' ? 'primary' : 'default'}
                  onClick={() => setPreviewTab('source')}
                >
                  HTML 源码
                </Button>
              </Space>
            }
          >
            <div className="preview-box">
              {previewTab === 'preview' ? (
                <div className="preview-html" dangerouslySetInnerHTML={{ __html: renderFormulasInHtml(html) }} />
              ) : (
                <pre className="source-code">{html}</pre>
              )}
            </div>
          </Card>

          <Card
            title="事件与调用日志"
            size="small"
            style={{ marginTop: 16 }}
            extra={
              <Button
                size="small"
                type="link"
                icon={<ReloadOutlined />}
                onClick={() => setLogs([])}
              >
                清空
              </Button>
            }
          >
            <div className="log-list">
              {logs.length === 0 ? <Text type="secondary">暂无日志</Text> : logs.map((item, idx) => (
                <div key={`${item}-${idx}`} className="log-item">{item}</div>
              ))}
            </div>
          </Card>
        </Col>
      </Row>

      <Modal
        title="业务外部公式编辑器（editFormula 注入）"
        open={!!externalFormulaReq}
        okText="保存到编辑器"
        cancelText="取消"
        onCancel={() => setExternalFormulaReq(null)}
        onOk={() => {
          if (externalFormulaReq && externalFormulaDraft.trim()) {
            externalFormulaReq.onConfirm(externalFormulaDraft);
            appendLog(`外部公式编辑器提交 => ${externalFormulaDraft}`);
          }
          setExternalFormulaReq(null);
        }}
      >
        <Input.TextArea
          rows={3}
          value={externalFormulaDraft}
          onChange={(e) => setExternalFormulaDraft(e.target.value)}
        />
        <div
          style={{ marginTop: 12, padding: 12, border: '1px solid #f0f0f0', borderRadius: 4 }}
          dangerouslySetInnerHTML={{ __html: katexRenderHtml(externalFormulaDraft, !!externalFormulaReq?.isBlock) }}
        />
      </Modal>
    </div>
  );
}
