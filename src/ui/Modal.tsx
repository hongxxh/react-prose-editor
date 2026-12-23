import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';

export interface ModalProps {
  visible?: boolean;
  title?: React.ReactNode;
  children?: React.ReactNode;
  width?: number | string;
  okText?: React.ReactNode;
  cancelText?: React.ReactNode;
  className?: string;
  onOk?: () => void;
  onCancel?: () => void;
  footer?: React.ReactNode | null;
  maskClosable?: boolean;
  zIndex?: number;
}

function ModalComponent(props: ModalProps) {
  const { visible, maskClosable = false, onCancel, title, children } = props;

  useEffect(() => {
    if (!visible || typeof document === 'undefined') return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel?.();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [visible, onCancel]);

  if (!visible || typeof document === 'undefined') return null;

  const cls = ['re-modal', props.className || ''].filter(Boolean).join(' ');

  return createPortal(
    <div className="re-modal-root" style={{ zIndex: props.zIndex || 1000 }}>
      <div className="re-modal-mask" />
      <div
        className="re-modal-wrap"
        onMouseDown={(e) => {
          if (maskClosable && e.target === e.currentTarget) onCancel?.();
        }}
      >
        <div className={cls} style={{ width: props.width || 520 }} role="dialog" aria-modal="true">
          <div className="re-modal-header">
            <span className="re-modal-title">{title}</span>
            <button type="button" className="re-modal-close" aria-label="关闭" onClick={() => onCancel?.()}>
              ×
            </button>
          </div>
          <div className="re-modal-body">{children}</div>
          {props.footer === null ? null : props.footer !== undefined ? (
            props.footer
          ) : (
            <div className="re-modal-footer">
              <button type="button" className="re-btn re-btn-default" onClick={() => onCancel?.()}>
                {props.cancelText || '取消'}
              </button>
              <button type="button" className="re-btn re-btn-primary" onClick={() => props.onOk?.()}>
                {props.okText || '确定'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export interface ModalConfirmConfig {
  title?: React.ReactNode;
  content?: React.ReactNode;
  width?: number | string;
  okText?: React.ReactNode;
  cancelText?: React.ReactNode;
  className?: string;
  maskClosable?: boolean;
  /** 返回 true（或 true 的 Promise）时保持弹窗打开；调用 handle.destroy() 也会立即关闭 */
  onOk?: () => void | boolean | Promise<void | boolean>;
  onCancel?: () => void | boolean;
}

export interface ModalConfirmHandle {
  destroy: () => void;
  update: (next: Partial<ModalConfirmConfig>) => void;
}

function confirm(config: ModalConfirmConfig): ModalConfirmHandle {
  if (typeof document === 'undefined') {
    return { destroy: () => undefined, update: () => undefined };
  }
  const container = document.createElement('div');
  container.className = 're-modal-confirm-host';
  document.body.appendChild(container);
  const root = createRoot(container);

  let current = config;
  let destroyed = false;

  const renderModal = () => {
    root.render(
      <Modal
        visible
        title={current.title}
        width={current.width}
        okText={current.okText}
        cancelText={current.cancelText}
        className={current.className}
        maskClosable={current.maskClosable ?? false}
        onOk={() => {
          if (destroyed) return;
          const finish = (val?: void | boolean) => {
            if (destroyed) return;
            if (val !== true) handle.destroy();
          };
          try {
            const result = current.onOk?.();
            if (result && typeof (result as Promise<unknown>).then === 'function') {
              (result as Promise<void | boolean>).then(finish, () => undefined);
            } else {
              finish(result as void | boolean);
            }
          } catch {
            // 用户 onOk 抛错时不关闭弹窗，便于修正输入
          }
        }}
        onCancel={() => {
          if (destroyed) return;
          const res = current.onCancel?.();
          if (!destroyed && res !== false) handle.destroy();
        }}
      >
        {current.content}
      </Modal>
    );
  };

  const handle: ModalConfirmHandle = {
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      if (container.parentNode) container.parentNode.removeChild(container);
      queueMicrotask(() => {
        try {
          root.unmount();
        } catch {
          // 忽略重复卸载
        }
      });
    },
    update: (next) => {
      if (destroyed) return;
      current = { ...current, ...next };
      renderModal();
    },
  };

  renderModal();
  return handle;
}

export const Modal = Object.assign(ModalComponent, { confirm });
