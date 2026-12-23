type MessageType = 'info' | 'success' | 'error' | 'warning' | 'loading';

export type MessageContent = string | number;

const ICON_TEXT: Record<MessageType, string> = {
  info: 'i',
  success: '✓',
  error: '✕',
  warning: '!',
  loading: '',
};

let container: HTMLDivElement | null = null;

function getContainer(): HTMLDivElement | null {
  if (typeof document === 'undefined') return null;
  if (!container || !container.isConnected) {
    container = document.createElement('div');
    container.className = 're-toast-container';
    document.body.appendChild(container);
  }
  return container;
}

function show(type: MessageType, content: MessageContent, duration = 3): () => void {
  const host = getContainer();
  if (!host) return () => undefined;

  const item = document.createElement('div');
  item.className = `re-toast re-toast-${type}`;
  item.setAttribute('role', 'status');

  const icon = document.createElement('span');
  icon.className = type === 'loading' ? 're-toast-spinner' : `re-toast-icon re-toast-icon-${type}`;
  icon.textContent = ICON_TEXT[type];
  item.appendChild(icon);

  const text = document.createElement('span');
  text.className = 're-toast-text';
  text.textContent = String(content);
  item.appendChild(text);

  host.appendChild(item);
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const close = () => {
    if (closed) return;
    closed = true;
    if (timer) clearTimeout(timer);
    if (item.parentNode) item.parentNode.removeChild(item);
    if (host && host.childElementCount === 0 && host.parentNode) {
      host.parentNode.removeChild(host);
      container = null;
    }
  };

  if (duration > 0) {
    timer = setTimeout(close, duration * 1000);
  }
  return close;
}

/** 轻量全局提示（API 对齐常用 message 方法，纯 DOM 实现，不依赖 React root） */
export const message = {
  info: (content: MessageContent, duration?: number) => show('info', content, duration ?? 3),
  success: (content: MessageContent, duration?: number) => show('success', content, duration ?? 3),
  error: (content: MessageContent, duration?: number) => show('error', content, duration ?? 3),
  warning: (content: MessageContent, duration?: number) => show('warning', content, duration ?? 3),
  loading: (content: MessageContent, duration?: number) => show('loading', content, duration ?? 3),
};
