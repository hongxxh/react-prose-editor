import React, {
  createContext,
  CSSProperties,
  ReactElement,
  ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

const cx = (...parts: Array<string | false | undefined | null>) => parts.filter(Boolean).join(' ');

// ---------------- Button ----------------

export interface ButtonProps {
  type?: 'default' | 'primary' | 'dashed' | 'link' | 'text';
  size?: 'small' | 'middle' | 'large';
  danger?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  title?: string;
  htmlType?: 'button' | 'submit' | 'reset';
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

export function Button(props: ButtonProps) {
  const type = props.type || 'default';
  return (
    <button
      type={props.htmlType || 'button'}
      className={cx(
        're-btn',
        `re-btn-${type}`,
        props.size === 'small' && 're-btn-sm',
        props.size === 'large' && 're-btn-lg',
        props.danger && 're-btn-danger',
        props.className
      )}
      style={props.style}
      disabled={props.disabled}
      title={props.title}
      onClick={props.onClick}
    >
      {props.icon && <span className="re-btn-icon">{props.icon}</span>}
      {props.children !== undefined && props.children !== null && <span>{props.children}</span>}
    </button>
  );
}

// ---------------- Input & TextArea ----------------

export interface InputProps {
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  type?: string;
  readOnly?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  style?: CSSProperties;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onPressEnter?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}

export interface TextAreaProps {
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  rows?: number;
  readOnly?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  style?: CSSProperties;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
}

const TextArea = React.forwardRef<HTMLTextAreaElement, TextAreaProps>((props, ref) => (
  <textarea
    ref={ref}
    rows={props.rows || 3}
    className={cx('re-input', 're-textarea', props.className)}
    style={props.style}
    value={props.value}
    defaultValue={props.defaultValue}
    placeholder={props.placeholder}
    readOnly={props.readOnly}
    disabled={props.disabled}
    autoFocus={props.autoFocus}
    onChange={props.onChange}
    onFocus={props.onFocus}
  />
));
TextArea.displayName = 'TextArea';

const InputBase = React.forwardRef<HTMLInputElement, InputProps>((props, ref) => (
  <input
    ref={ref}
    type={props.type || 'text'}
    className={cx('re-input', props.className)}
    style={props.style}
    value={props.value}
    defaultValue={props.defaultValue}
    placeholder={props.placeholder}
    readOnly={props.readOnly}
    disabled={props.disabled}
    autoFocus={props.autoFocus}
    onChange={props.onChange}
    onFocus={props.onFocus}
    onBlur={props.onBlur}
    onKeyDown={(e) => {
      if (e.key === 'Enter') props.onPressEnter?.(e);
    }}
  />
));
InputBase.displayName = 'Input';

export const Input = Object.assign(InputBase, { TextArea });

// ---------------- InputNumber ----------------

export interface InputNumberProps {
  value?: number;
  min?: number;
  max?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  onChange?: (value: number | null) => void;
}

export function InputNumber(props: InputNumberProps) {
  return (
    <input
      type="number"
      className={cx('re-input', 're-input-number', props.className)}
      style={props.style}
      min={props.min}
      max={props.max}
      placeholder={props.placeholder}
      disabled={props.disabled}
      value={props.value === undefined || props.value === null ? '' : props.value}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw.trim() === '') {
          props.onChange?.(null);
          return;
        }
        const num = Number(raw);
        props.onChange?.(Number.isFinite(num) ? num : null);
      }}
    />
  );
}

// ---------------- Select（原生 select 封装，支持键盘与原生表单语义） ----------------

export interface SelectOption {
  label: ReactNode;
  value: string | number;
}

export interface SelectProps {
  value?: string | number;
  options?: SelectOption[];
  placeholder?: string;
  allowClear?: boolean;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  onChange?: (value: string | number | undefined) => void;
}

export function Select(props: SelectProps) {
  const currentStr = props.value === undefined ? '' : String(props.value);
  return (
    <select
      className={cx('re-select', props.className)}
      style={props.style}
      disabled={props.disabled}
      value={currentStr}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw === '') {
          props.onChange?.(undefined);
          return;
        }
        const opt = (props.options || []).find((o) => String(o.value) === raw);
        props.onChange?.(opt ? opt.value : raw);
      }}
    >
      <option value="" disabled={!props.allowClear}>
        {props.placeholder || '请选择'}
      </option>
      {(props.options || []).map((opt) => (
        <option key={String(opt.value)} value={String(opt.value)}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

// ---------------- Radio ----------------

interface RadioGroupCtxValue {
  value?: string | number;
  name: string;
  onChange?: (e: { target: { value: string | number } }) => void;
}

const RadioGroupCtx = createContext<RadioGroupCtxValue | null>(null);

export interface RadioProps {
  value?: string | number;
  disabled?: boolean;
  children?: ReactNode;
}

function RadioItem(props: RadioProps) {
  const group = useContext(RadioGroupCtx);
  return (
    <label className={cx('re-radio', props.disabled && 'disabled')}>
      <input
        type="radio"
        name={group?.name}
        value={props.value !== undefined ? String(props.value) : ''}
        checked={group ? group.value === props.value : false}
        disabled={props.disabled}
        onChange={() => {
          if (props.value !== undefined) group?.onChange?.({ target: { value: props.value } });
        }}
      />
      <span>{props.children}</span>
    </label>
  );
}

export interface RadioGroupProps {
  value?: string | number;
  onChange?: (e: { target: { value: string | number } }) => void;
  children?: ReactNode;
  className?: string;
}

function RadioGroup(props: RadioGroupProps) {
  const name = useMemo(() => `re-radio-${Math.random().toString(36).slice(2)}`, []);
  const ctx = useMemo<RadioGroupCtxValue>(
    () => ({ value: props.value, name, onChange: props.onChange }),
    [props.value, name, props.onChange]
  );
  return (
    <div className={cx('re-radio-group', props.className)} role="radiogroup">
      <RadioGroupCtx.Provider value={ctx}>{props.children}</RadioGroupCtx.Provider>
    </div>
  );
}

export const Radio = Object.assign(RadioItem, { Group: RadioGroup });

// ---------------- Tabs ----------------

export interface TabPaneProps {
  tab?: ReactNode;
  children?: ReactNode;
}

function TabPane(_props: TabPaneProps): null {
  return null;
}

export interface TabsProps {
  activeKey?: string;
  defaultActiveKey?: string;
  onChange?: (key: string) => void;
  children?: ReactNode;
  className?: string;
}

function TabsRoot(props: TabsProps) {
  const panes: Array<{ key: string; tab: ReactNode; content: ReactNode }> = [];
  React.Children.forEach(props.children, (child) => {
    if (React.isValidElement<TabPaneProps>(child)) {
      const rawKey = child.key != null ? String(child.key).replace(/^\.\$/, '') : String(panes.length);
      panes.push({ key: rawKey, tab: child.props.tab, content: child.props.children });
    }
  });
  const [innerKey, setInnerKey] = useState<string>(props.defaultActiveKey || panes[0]?.key || '');
  const current = props.activeKey !== undefined ? props.activeKey : innerKey;
  const activePane = panes.find((p) => p.key === current) || panes[0];

  return (
    <div className={cx('re-tabs', props.className)}>
      <div className="re-tabs-nav" role="tablist">
        {panes.map((p) => (
          <button
            key={p.key}
            type="button"
            role="tab"
            aria-selected={activePane?.key === p.key}
            className={cx('re-tabs-tab', activePane?.key === p.key && 'active')}
            onClick={() => {
              setInnerKey(p.key);
              props.onChange?.(p.key);
            }}
          >
            {p.tab}
          </button>
        ))}
      </div>
      <div className="re-tabs-content">{activePane?.content}</div>
    </div>
  );
}

export const Tabs = Object.assign(TabsRoot, { TabPane });

// ---------------- Upload（仅做文件选择触发器） ----------------

export interface UploadProps {
  accept?: string;
  beforeUpload?: (file: File) => boolean | void;
  showUploadList?: boolean;
  children?: ReactNode;
}

export function Upload(props: UploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <span className="re-upload" onClick={() => inputRef.current?.click()}>
      {props.children}
      <input
        ref={inputRef}
        type="file"
        accept={props.accept}
        style={{ display: 'none' }}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const file = e.target.files && e.target.files[0];
          if (file) props.beforeUpload?.(file);
          e.target.value = '';
        }}
      />
    </span>
  );
}

// ---------------- Space & Form ----------------

export function Space(props: { children?: ReactNode; size?: number | 'small' | 'middle' | 'large'; wrap?: boolean; style?: CSSProperties }) {
  const gap = props.size === undefined || props.size === 'small' ? 8 : props.size === 'middle' ? 16 : props.size === 'large' ? 24 : props.size;
  return (
    <div className={cx('re-space', props.wrap && 're-space-wrap')} style={{ gap, ...props.style }}>
      {props.children}
    </div>
  );
}

export interface FormItemProps {
  label?: ReactNode;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

function FormItem(props: FormItemProps) {
  return (
    <div className={cx('re-form-item', props.className)} style={props.style}>
      {props.label !== undefined && <div className="re-form-item-label">{props.label}</div>}
      <div className="re-form-item-control">{props.children}</div>
    </div>
  );
}

function FormRoot(props: { children?: ReactNode; className?: string; labelCol?: unknown; wrapperCol?: unknown }) {
  return <div className={cx('re-form', props.className)}>{props.children}</div>;
}

export const Form = Object.assign(FormRoot, { Item: FormItem });

// ---------------- Menu ----------------

interface MenuCtxValue {
  selectedKeys?: string[];
  onSelect?: (key: string) => void;
}

const MenuCtx = createContext<MenuCtxValue>({});

export interface MenuItemProps {
  itemKey?: string;
  icon?: ReactNode;
  children?: ReactNode;
}

function MenuItem(props: MenuItemProps) {
  const ctx = useContext(MenuCtx);
  const key = props.itemKey || '';
  const selected = !!ctx.selectedKeys && ctx.selectedKeys.includes(key);
  return (
    <li
      role="menuitem"
      className={cx('re-menu-item', selected && 'selected')}
      onClick={() => ctx.onSelect?.(key)}
    >
      {props.icon && <span className="re-menu-item-icon">{props.icon}</span>}
      <span>{props.children}</span>
    </li>
  );
}

function MenuDivider() {
  return <li className="re-menu-divider" role="separator" />;
}

export interface MenuProps {
  selectedKeys?: string[];
  onClick?: (info: { key: string }) => void;
  children?: ReactNode;
  className?: string;
}

function MenuRoot(props: MenuProps) {
  const ctx = useMemo<MenuCtxValue>(
    () => ({ selectedKeys: props.selectedKeys, onSelect: (key) => props.onClick?.({ key }) }),
    [props.selectedKeys, props.onClick]
  );
  return (
    <MenuCtx.Provider value={ctx}>
      <ul className={cx('re-menu', props.className)} role="menu">
        {React.Children.map(props.children, (child) => {
          if (!React.isValidElement(child)) return child;
          if (child.type === MenuDivider) return <MenuDivider key={child.key || undefined} />;
          const rawKey = child.key != null ? String(child.key).replace(/^\.\$/, '') : '';
          return React.cloneElement(child as ReactElement<MenuItemProps>, { itemKey: rawKey });
        })}
      </ul>
    </MenuCtx.Provider>
  );
}

export const Menu = Object.assign(MenuRoot, { Item: MenuItem, Divider: MenuDivider });

// ---------------- 浮层定位与外部点击关闭 ----------------

function useFloatingOpen(onClose: () => void) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return { triggerRef, panelRef };
}

function computePosition(trigger: HTMLElement | null, panel: HTMLElement | null, placement: string) {
  if (!trigger) return { left: -9999, top: -9999 };
  const rect = trigger.getBoundingClientRect();
  const pw = panel ? panel.offsetWidth : 180;
  const ph = panel ? panel.offsetHeight : 200;
  let left = placement === 'bottom' ? rect.left + rect.width / 2 - pw / 2 : rect.left;
  left = Math.max(8, Math.min(left, (typeof window !== 'undefined' ? window.innerWidth : 1200) - pw - 8));

  let top = placement === 'top' ? rect.top - ph - 6 : rect.bottom + 6;
  if (typeof window !== 'undefined') {
    if (top + ph > window.innerHeight - 8 && rect.top - ph - 6 >= 8) {
      top = rect.top - ph - 6;
    }
    top = Math.max(8, Math.min(top, Math.max(8, window.innerHeight - ph - 8)));
  }
  return { left, top };
}

export interface DropdownProps {
  overlay: ReactNode;
  trigger?: string[];
  disabled?: boolean;
  children?: ReactNode;
}

export function Dropdown(props: DropdownProps) {
  const [open, setOpen] = useState(false);
  const close = useMemo(() => () => setOpen(false), []);
  const { triggerRef, panelRef } = useFloatingOpen(close);
  const [pos, setPos] = useState({ left: -9999, top: -9999 });

  useLayoutEffect(() => {
    if (open) setPos(computePosition(triggerRef.current, panelRef.current, 'bottomLeft'));
  }, [open, triggerRef, panelRef]);

  return (
    <span
      ref={triggerRef}
      className="re-dropdown-trigger"
      onClick={() => {
        if (!props.disabled) setOpen((o) => !o);
      }}
    >
      {props.children}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            className="re-dropdown-panel"
            style={{ left: pos.left, top: pos.top }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              if ((e.target as HTMLElement).closest('.re-menu-item')) setOpen(false);
            }}
          >
            {props.overlay}
          </div>,
          document.body
        )}
    </span>
  );
}

export interface PopoverProps {
  content: ReactNode;
  title?: ReactNode;
  trigger?: string;
  placement?: string;
  children?: ReactNode;
}

export function Popover(props: PopoverProps) {
  const [open, setOpen] = useState(false);
  const close = useMemo(() => () => setOpen(false), []);
  const { triggerRef, panelRef } = useFloatingOpen(close);
  const [pos, setPos] = useState({ left: -9999, top: -9999 });

  useLayoutEffect(() => {
    if (open) setPos(computePosition(triggerRef.current, panelRef.current, props.placement || 'bottomLeft'));
  }, [open, props.placement, triggerRef, panelRef]);

  return (
    <span
      ref={triggerRef}
      className="re-popover-trigger"
      onClick={() => setOpen((o) => !o)}
    >
      {props.children}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            className="re-popover-panel"
            style={{ left: pos.left, top: pos.top }}
            onClick={(e) => e.stopPropagation()}
          >
            {props.title && <div className="re-popover-title">{props.title}</div>}
            {props.content}
          </div>,
          document.body
        )}
    </span>
  );
}
