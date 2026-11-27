import { useMemo, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowDownToLine, Paperclip, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef, type RowSelectionState } from '@tanstack/react-table';
import { toast } from 'sonner';
import { modules, moduleSchemas, type Field, type Module } from '@gf-ims/shared';
import { api, downloadFile, errorMessage, fileBody, queryClient } from '../hooks/api';
import { formattedValue } from '../hooks/exports';
import { Badge, Button, Confirm, DataTable, Empty, ErrorPanel, Loading, Modal, Pager, SearchField } from '../components/ui';
import { RecordForm } from '../components/forms';
import { moduleIcons, PageHeading } from '../components/layout';
import type { Row } from '../types';

const badgeFields = ['status', 'p_level', 'p_type', 'exp_type', 'level', 'indexing', 'mode'];
function CellValue({ field, value }: { field: Field; value: Row[string] }) {
  const text = formattedValue(field, value);
  if (!value || !badgeFields.includes(field.key)) return text;
  return <Badge tone={['Granted', 'Awarded', 'Completed', 'Registered', 'Scopus'].includes(text) ? 'success'
    : ['Ongoing', 'Pending', 'Filed'].includes(text) ? 'warning' : 'blue'}>{text}</Badge>;
}

function Evidence({ path, onClose }: { path: string; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [removing, setRemoving] = useState<{ id: number; original_name: string }>();
  const key = ['evidence', path];
  const records = useQuery({ queryKey: key, queryFn: ({ signal }) => api<{ id: number; original_name: string }[]>(path, { signal }) });
  const upload = useMutation({
    mutationFn: (file: File) => api(path, { method: 'POST', body: fileBody(file) }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: key }); toast.success('Supporting PDF uploaded'); },
    onError: error => toast.error(errorMessage(error)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api(`${path}/${id}`, { method: 'DELETE' }),
    onSuccess: async () => { setRemoving(undefined); await queryClient.invalidateQueries({ queryKey: key }); toast.success('File removed'); },
    onError: error => toast.error(errorMessage(error)),
  });
  return <>
    <Modal open onOpenChange={open => { if (!open && !upload.isPending && !removing) onClose(); }} title="Supporting documents"
      description="Attach certificates or other evidence as PDF files up to 10 MB each.">
      <input ref={input} type="file" accept=".pdf" hidden onChange={event => {
        const file = event.target.files?.[0]; event.target.value = ''; if (file) upload.mutate(file);
      }} />
      {records.isPending ? <Loading text="Loading documents…" /> : records.isError ? <ErrorPanel message={errorMessage(records.error)} onRetry={() => void records.refetch()} />
        : records.data.length ? <ul className="evidence-list">{records.data.map(file => <li key={file.id}>
          <Paperclip size={17} /><span>{file.original_name}</span>
          <Button className="icon-btn" tone="ghost" aria-label={`Download ${file.original_name}`}
            onClick={() => void downloadFile(`${path}/${file.id}`, file.original_name).catch(error => toast.error(errorMessage(error)))}><ArrowDownToLine size={17} /></Button>
          <Button className="icon-btn" tone="ghost" aria-label={`Delete ${file.original_name}`} onClick={() => setRemoving(file)}><Trash2 size={17} /></Button>
        </li>)}</ul> : <Empty title="No documents attached" message="Upload a PDF certificate or supporting record." />}
      <div className="modal-footer"><Button onClick={onClose}>Close</Button>
        <Button tone="primary" busy={upload.isPending} onClick={() => input.current?.click()}><Upload size={16} /> Upload PDF</Button></div>
    </Modal>
    <Confirm open={Boolean(removing)} title="Remove supporting document?" message={removing?.original_name ?? ''}
      action="Remove PDF" busy={remove.isPending} onOpenChange={open => { if (!open && !remove.isPending) setRemoving(undefined); }}
      onConfirm={() => { if (removing) remove.mutate(removing.id); }} />
  </>;
}

function RecordEditor({ record, module, moduleKey, onClose }: { record?: Row; module: Module; moduleKey: string; onClose: () => void }) {
  return <Modal wide open onOpenChange={open => { if (!open) onClose(); }}
    title={`${record ? 'Edit' : 'Add'} ${module.singular}`} description={module.description}>
    <RecordForm fields={module.fields} schema={moduleSchemas[moduleKey]} record={record} onCancel={onClose} action="Save record" onSave={async data => {
      const path = `/faculty/${moduleKey}`;
      await api(record ? `${path}/${record.id}` : path, { method: record ? 'PUT' : 'POST', body: data });
      await queryClient.invalidateQueries({ queryKey: ['records', moduleKey] });
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
      toast.success(record ? 'Record updated' : 'Record added');
      onClose();
    }} />
  </Modal>;
}

function Records({ moduleKey }: { moduleKey: string }) {
  const module = modules[moduleKey];
  const path = `/faculty/${moduleKey}`;
  const publication = moduleKey === 'publications';
  const Icon = moduleIcons[moduleKey as keyof typeof moduleIcons];
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<Row | 'new'>();
  const [evidence, setEvidence] = useState<number>();
  const [removing, setRemoving] = useState<number[]>();
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const chosen = Object.keys(rowSelection).filter(key => rowSelection[key]).map(Number);
  const records = useQuery({ queryKey: ['records', moduleKey], queryFn: ({ signal }) => api<Row[]>(path, { signal }) });
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (records.data ?? []).filter(row => !term || module.fields.some(field => String(row[field.key] ?? '').toLowerCase().includes(term)));
  }, [records.data, search, module.fields]);
  const remove = useMutation({
    mutationFn: (ids: number[]) => ids.length === 1
      ? api(`${path}/${ids[0]}`, { method: 'DELETE' })
      : api(`${path}/bulk-delete`, { method: 'POST', body: { ids } }),
    onSuccess: async (_, ids) => {
      setRemoving(undefined);
      setRowSelection(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => !ids.includes(Number(id)))));
      await queryClient.invalidateQueries({ queryKey: ['records', moduleKey] });
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
      toast.success(ids.length === 1 ? 'Record deleted' : `${ids.length} publications deleted`);
    },
    onError: error => toast.error(errorMessage(error)),
  });
  const columns = useMemo<ColumnDef<Row>[]>(() => {
    const result: ColumnDef<Row>[] = module.columns.map((key, index) => {
      const field = module.fields.find(item => item.key === key)!;
      return { accessorKey: key, header: field.label,
        cell: ({ row: { original } }) => index === 0
          ? <strong className="primary-record">{formattedValue(field, original[key])}</strong>
          : <CellValue field={field} value={original[key]} /> };
    });
    result.push({ id: 'actions', header: 'Actions', enableSorting: false, cell: ({ row: { original } }) => <div className="table-actions">
      <Button className="icon-btn" tone="ghost" aria-label={`Edit record ${original.id}`} title="Edit record" onClick={() => setEditor(original)}><Pencil size={16} /></Button>
      <Button className="icon-btn" tone="ghost" aria-label={`Supporting documents for record ${original.id}`} title="Supporting documents" onClick={() => setEvidence(original.id)}><Paperclip size={16} /></Button>
      <Button className="icon-btn" tone="ghost" aria-label={`Delete record ${original.id}`} title="Delete record" onClick={() => setRemoving([original.id])}><Trash2 size={16} /></Button>
    </div> });
    if (publication) result.unshift({ id: 'select', enableSorting: false, header: ({ table }) =>
      <input type="checkbox" aria-label="Select all publications on this page" checked={table.getIsAllPageRowsSelected()}
        ref={element => { if (element) element.indeterminate = table.getIsSomePageRowsSelected(); }} onChange={table.getToggleAllPageRowsSelectedHandler()} />,
    cell: ({ row }) => <input type="checkbox" aria-label={`Select ${row.original.title}`} checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} /> });
    return result;
  }, [module, publication]);
  const table = useReactTable({
    data: filtered, columns, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(), state: { rowSelection }, onRowSelectionChange: setRowSelection,
    getRowId: row => String(row.id), initialState: { pagination: { pageSize: 8 } },
  });
  const paging = table.getState().pagination;
  return <>
    <PageHeading title={module.label} subtitle={module.description} action={<Button tone="primary" onClick={() => setEditor('new')}><Plus size={18} /> Add New</Button>} />
    <section className="card directory-card">
      <div className="section-heading directory-heading record-heading"><div className="section-with-icon">
        <span className="metric-icon metric-blue"><Icon size={20} /></span><div><h2>{module.label} records</h2><p>{records.data?.length ?? 0} total</p></div>
      </div><SearchField value={search} onChange={setSearch} /></div>
      {chosen.length > 0 && <div className="bulk-toolbar"><span>{chosen.length} selected{chosen.length > 250 ? ' · select up to 250 to delete' : ''}</span>
        <Button tone="ghost" onClick={() => setRowSelection({})}>Clear selection</Button>
        <Button tone="danger" disabled={chosen.length > 250} onClick={() => setRemoving(chosen)}><Trash2 size={16} /> Delete selected</Button>
      </div>}
      {records.isPending ? <Loading text="Loading academic records…" /> : records.isError ? <div className="padded-error"><ErrorPanel message={errorMessage(records.error)} onRetry={() => void records.refetch()} /></div>
        : <><DataTable table={table} empty={<Empty title={search ? 'No matching records' : 'No records yet'}
          message={search ? 'Try a different search term.' : `Add a ${module.singular} to your academic dossier.`}
          action={!search && <Button tone="primary" onClick={() => setEditor('new')}><Plus size={16} /> Add New</Button>} />} />
          <Pager page={paging.pageIndex} pages={table.getPageCount()} total={filtered.length} pageSize={paging.pageSize} onPage={table.setPageIndex} />
        </>}
    </section>
    {editor && <RecordEditor module={module} moduleKey={moduleKey} record={editor === 'new' ? undefined : editor} onClose={() => setEditor(undefined)} />}
    {evidence && <Evidence path={`${path}/${evidence}/evidence`} onClose={() => setEvidence(undefined)} />}
    <Confirm open={Boolean(removing)} title={removing?.length === 1 ? 'Delete this record?' : `Delete ${removing?.length ?? 0} publications?`}
      message="The selected records and their supporting documents will be permanently removed from your dossier."
      action="Delete" busy={remove.isPending} onOpenChange={open => { if (!open && !remove.isPending) setRemoving(undefined); }}
      onConfirm={() => { if (removing) remove.mutate(removing); }} />
  </>;
}

export function AcademicRecords() {
  const { moduleKey } = useParams();
  if (!moduleKey || !Object.hasOwn(modules, moduleKey)) return <Navigate replace to="/faculty/profile" />;
  return <Records moduleKey={moduleKey} key={moduleKey} />;
}
