import { message } from '../ui';
import type { EditorView } from 'prosemirror-view';
import { insertImage, insertVideo } from './commands';
import { normalizeUrl } from './html';

export interface ImageUploadObject {
  url: string;
  alt?: string;
}

export type ImageUploadResult = string | ImageUploadObject;

export type UploadImageFn = (file: File) => ImageUploadResult | Promise<ImageUploadResult>;

export interface VideoUploadObject {
  url: string;
  poster?: string;
  width?: number | string;
}

export type VideoUploadResult = string | VideoUploadObject;

export type UploadVideoFn = (file: File) => VideoUploadResult | Promise<VideoUploadResult>;

export function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(file.name || '');
}

export function isVideoFile(file: File): boolean {
  if (file.type && file.type.startsWith('video/')) return true;
  return /\.(mp4|webm|ogv|ogg|mov|m4v|avi)$/i.test(file.name || '');
}

export function normalizeUploadResult(
  result: ImageUploadResult,
  fallbackAlt = ''
): { src: string; alt: string } | null {
  const rawUrl = typeof result === 'string' ? result : result?.url;
  const src = normalizeUrl(String(rawUrl || ''), true);
  if (!src) return null;
  const customAlt = typeof result === 'object' && result !== null ? result.alt : undefined;
  return {
    src,
    alt: customAlt !== undefined && customAlt !== '' ? String(customAlt) : fallbackAlt,
  };
}

export function normalizeVideoUploadResult(
  result: VideoUploadResult
): { src: string; poster?: string; width?: number | string } | null {
  const rawUrl = typeof result === 'string' ? result : result?.url;
  const src = normalizeUrl(String(rawUrl || ''));
  if (!src) return null;
  if (typeof result === 'object' && result !== null) {
    const poster = result.poster ? normalizeUrl(result.poster, true) : undefined;
    return { src, poster: poster || undefined, width: result.width };
  }
  return { src };
}

export async function uploadFilesToEditor(
  view: EditorView,
  files: File[],
  uploadImage?: UploadImageFn
): Promise<number> {
  const imageFiles = files.filter(isImageFile);
  if (imageFiles.length === 0) return 0;

  if (!uploadImage) {
    message.warning('当前编辑器未配置图片上传方法');
    return 0;
  }

  const hideLoading = message.loading('图片上传中…', 0);
  let insertedCount = 0;
  try {
    for (const file of imageFiles) {
      try {
        const result = await uploadImage(file);
        const normalized = normalizeUploadResult(result, file.name);
        if (!normalized) {
          message.error('图片上传返回结果无效');
          continue;
        }
        insertImage(normalized.src, normalized.alt)(view.state, view.dispatch);
        insertedCount += 1;
      } catch {
        message.error('图片上传失败');
      }
    }
    if (insertedCount > 0) {
      view.focus();
    }
    return insertedCount;
  } finally {
    hideLoading();
  }
}

export async function uploadVideoFilesToEditor(
  view: EditorView,
  files: File[],
  uploadVideo?: UploadVideoFn
): Promise<number> {
  const videoFiles = files.filter(isVideoFile);
  if (videoFiles.length === 0) return 0;

  if (!uploadVideo) {
    message.warning('当前编辑器未配置视频上传方法');
    return 0;
  }

  const hideLoading = message.loading('视频上传中…', 0);
  let insertedCount = 0;
  try {
    for (const file of videoFiles) {
      try {
        const result = await uploadVideo(file);
        const normalized = normalizeVideoUploadResult(result);
        if (!normalized) {
          message.error('视频上传返回结果无效');
          continue;
        }
        insertVideo(normalized.src, {
          poster: normalized.poster,
          width: normalized.width,
        })(view.state, view.dispatch);
        insertedCount += 1;
      } catch {
        message.error('视频上传失败');
      }
    }
    if (insertedCount > 0) {
      view.focus();
    }
    return insertedCount;
  } finally {
    hideLoading();
  }
}
