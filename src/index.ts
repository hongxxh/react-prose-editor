export { default, default as RichEditor } from './lib/RichEditor';
export type { RichEditorProps, RichEditorHandle, InsertNodeInput } from './lib/RichEditor';
export type { BeforeCommandFn, BeforeApplySourceFn } from './lib/Toolbar';
export type { Plugin as ProseMirrorPlugin } from 'prosemirror-state';
export type {
  ToolbarConfig,
  ToolbarCustomItem,
  ToolbarItem,
  ToolbarKey,
  ToolbarInsertNodeItem,
  ToolbarAttrField,
  ToolbarAttrFieldOption,
} from './lib/Toolbar';
export { DEFAULT_TOOLBAR_ITEMS } from './lib/Toolbar';
export type {
  ImageUploadObject,
  ImageUploadResult,
  UploadImageFn,
  VideoUploadObject,
  VideoUploadResult,
  UploadVideoFn,
} from './lib/upload';
export { isImageFile, isVideoFile } from './lib/upload';
export { richSchema, createRichSchema } from './lib/schema';
export type { NodeSpec, MarkSpec } from 'prosemirror-model';
export { htmlToDoc, docToHtml, normalizeUrl } from './lib/html';
export { insertNode as insertNodeCommand, insertVideo } from './lib/commands';
export type { RichExtension, RichExtensionContext } from './lib/extension';
export { defineExtension } from './lib/extension';
export { message } from './ui';
export { createMentionExtension, insertMention, findActiveTrigger } from './lib/mentionExtension';
export type { MentionExtensionOptions, MentionItem } from './lib/mentionExtension';
export { createLinkCardExtension, insertLinkCard } from './lib/linkCardExtension';
export type { LinkCardExtensionOptions, LinkCardMeta } from './lib/linkCardExtension';
export { createFormulaExtension, insertFormula } from './lib/formulaExtension';
export type {
  FormulaExtensionOptions,
  FormulaEditHandler,
  FormulaEditRequest,
  RenderFormulaHtmlFn,
  RenderFormulaIntoFn,
} from './lib/formulaExtension';
export { createMarkdownExtension, looksLikeMarkdown } from './lib/markdownExtension';
export type { MarkdownExtensionOptions } from './lib/markdownExtension';
