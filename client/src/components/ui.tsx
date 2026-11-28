import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Alert from '@radix-ui/react-alert-dialog';
import { ArrowDownUp, ChevronLeft, ChevronRight, CircleAlert, FileText, Landmark, LoaderCircle, Search, X } from 'lucide-react';
import { flexRender, type Table } from '@tanstack/react-table';
import { useQuery } from '@tanstack/react-query';
import { api, apiBase } from '../hooks/api';

export function Brand({ small = false }: { small?: boolean }) {
  return <div className={`brand ${small ? 'brand-small' : ''}`}>
    <div className="brand-mark"><Landmark size={small ? 20 : 24} strokeWidth={1.8} /></div>
    <div><strong>GF-IMS</strong><span>Guest Faculty Portal</span></div>
  </div>;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'primary' | 'default' | 'ghost' | 'danger'; busy?: boolean };
export function Button({ tone = 'default', busy = false, disabled, className = '', children, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={`btn btn-${tone} ${className}`} disabled={disabled || busy} {...props}>
    {busy && <LoaderCircle aria-hidden="true" size={16} className="animate-spin" />}{children}
  </button>;
}

export function Modal({ open, onOpenChange, title, description, children, wide, locked }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string;
  children: ReactNode; wide?: boolean; locked?: boolean;
}) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="overlay" />
      <Dialog.Content className={`modal ${wide ? 'modal-wide' : ''}`}
        onEscapeKeyDown={event => { if (locked) event.preventDefault(); }}
        onInteractOutside={event => event.preventDefault()}
      >
        <div className="modal-heading">
          <div><Dialog.Title>{title}</Dialog.Title><Dialog.Description>{description}</Dialog.Description></div>
          {!locked && <Dialog.Close asChild><Button tone="ghost" className="icon-btn" aria-label="Close dialog"><X size={19} /></Button></Dialog.Close>}
        </div>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function Confirm({ open, onOpenChange, title, message, action, busy, onConfirm, danger = true }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; message: string; action: string;
  busy: boolean; onConfirm: () => void; danger?: boolean;
}) {
  return <Alert.Root open={open} onOpenChange={onOpenChange}><Alert.Portal>
    <Alert.Overlay className="overlay" />
    <Alert.Content className="modal confirm-modal">
      <div className="modal-heading"><div><Alert.Title>{title}</Alert.Title><Alert.Description>{message}</Alert.Description></div></div>
      <div className="modal-footer">
        <Alert.Cancel asChild><Button disabled={busy}>Cancel</Button></Alert.Cancel>
        <Button tone={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>{action}</Button>
      </div>
    </Alert.Content>
  </Alert.Portal></Alert.Root>;
}

export function Pager({ page, pages, total, pageSize, onPage }: {
  page: number; pages: number; total: number; pageSize: number; onPage: (page: number) => void;
}) {
  return <div className="pager">
    <span>{total ? `${Math.min(page * pageSize + 1, total)}–${Math.min((page + 1) * pageSize, total)} of ${total}` : '0 records'}</span>
    <div className="pager-controls">
      <Button className="icon-btn" aria-label="Previous page" disabled={page <= 0} onClick={() => onPage(page - 1)}><ChevronLeft size={16} /></Button>
      <span>Page {Math.min(page + 1, Math.max(1, pages))} of {Math.max(1, pages)}</span>
      <Button className="icon-btn" aria-label="Next page" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={16} /></Button>
    </div>
  </div>;
}

export function SearchField({ value, onChange, placeholder = 'Search records' }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <div className="search-field"><Search size={17} aria-hidden="true" /><input value={value} onChange={e => onChange(e.target.value)} maxLength={150} placeholder={placeholder} aria-label={placeholder} /></div>;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'success' | 'warning' | 'blue' | 'danger' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Empty({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return <div className="empty"><span className="empty-icon"><FileText size={23} /></span><strong>{title}</strong><span>{message}</span>{action}</div>;
}

export function Loading({ text = 'Loading…' }: { text?: string }) {
  return <div className="loading" role="status"><LoaderCircle size={22} className="animate-spin" />{text}</div>;
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="error-panel" role="alert"><CircleAlert size={18} /><span>{message}</span>{onRetry && <Button onClick={onRetry}>Retry</Button>}</div>;
}

export function DataTable<T>({ table, empty }: { table: Table<T>; empty: ReactNode }) {
  return <div className="table-scroll"><table className="data-table">
    <thead>{table.getHeaderGroups().map(group => <tr key={group.id}>{group.headers.map(header => {
      const sorted = header.column.getIsSorted();
      return <th key={header.id} scope="col" aria-sort={sorted ? sorted === 'asc' ? 'ascending' : 'descending' : undefined}>
        {header.isPlaceholder ? null : header.column.getCanSort()
          ? <button type="button" className={`sort-button ${sorted ? 'sorted' : ''}`} onClick={header.column.getToggleSortingHandler()}>
            {flexRender(header.column.columnDef.header, header.getContext())}<ArrowDownUp size={13} aria-hidden="true" />
          </button>
          : flexRender(header.column.columnDef.header, header.getContext())}
      </th>;
    })}</tr>)}</thead>
    <tbody>{table.getRowModel().rows.length ? table.getRowModel().rows.map(row => <tr key={row.id}>
      {row.getVisibleCells().map(cell => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
    </tr>) : <tr><td colSpan={table.getAllLeafColumns().length}>{empty}</td></tr>}</tbody>
  </table></div>;
}

export function Avatar({ name, path, authenticated = false, size = 'medium' }: { name: string; path?: string; authenticated?: boolean; size?: 'small' | 'medium' | 'large' }) {
  const image = useQuery({
    queryKey: ['asset', path],
    queryFn: ({ signal }) => api<Blob>(path!, { blob: true, signal }),
    enabled: Boolean(path && authenticated),
  });
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!image.data) { setUrl(undefined); return; }
    const next = URL.createObjectURL(image.data);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [image.data]);
  useEffect(() => setFailed(false), [path, url]);
  const source = authenticated ? url : path ? `${apiBase}${path}` : undefined;
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase() || 'GF';
  return <span className={`avatar avatar-${size}`}>{source && !failed ? <img src={source} alt="" onError={() => setFailed(true)} /> : initials}</span>;
}

export function SelectInput({ label, value, onChange, items }: { label: string; value: string; onChange: (value: string) => void; items: { value: string; label: string }[] }) {
  const id = useId();
  return <div className="select-filter"><label className="sr-only" htmlFor={id}>{label}</label><select id={id} value={value} onChange={event => onChange(event.target.value)}>
    {items.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
  </select></div>;
}
