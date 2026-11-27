import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { getCoreRowModel, useReactTable, type ColumnDef, type SortingState } from '@tanstack/react-table';
import { ArrowDownToLine, ArrowRight, BookOpen, Building2, Check, ClipboardCopy, Eye, FileSpreadsheet, FileText, KeyRound, Pencil, Plus, Power, ShieldCheck, Trash2, UserPlus, UsersRound, WandSparkles } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { departmentSchema, facultyCreateSchema, passwordSchema } from '@gf-ims/shared';
import { api, ApiError, errorMessage, queryClient, useUniversity } from '../hooks/api';
import { dateLabel, exportCsv, exportExcel, exportPdf, fullName } from '../hooks/exports';
import { Avatar, Badge, Button, Confirm, DataTable, Empty, ErrorPanel, Loading, Modal, Pager, SearchField, SelectInput } from '../components/ui';
import { FormControl, PasswordField } from '../components/forms';
import { PageHeading } from '../components/layout';
import type { Analytics, Department, Directory, Faculty, Reports } from '../types';

const departmentQuery = () => useQuery({ queryKey: ['departments'], queryFn: ({ signal }) => api<Department[]>('/admin/departments', { signal }) });
const analyticsQuery = () => useQuery({ queryKey: ['analytics'], queryFn: ({ signal }) => api<Analytics>('/admin/analytics/summary', { signal }) });
const refreshDirectory = () => Promise.all([
  queryClient.invalidateQueries({ queryKey: ['directory'] }),
  queryClient.invalidateQueries({ queryKey: ['analytics'] }),
]);
const formatCount = (value?: number | string) => value === undefined ? '—' : new Intl.NumberFormat('en-IN').format(Number(value));
const allDepartments = (departments?: Department[]) => [{ value: '', label: 'All departments' },
  ...(departments ?? []).map(item => ({ value: String(item.id), label: item.department_name }))];

function Metrics({ data }: { data?: Analytics }) {
  const items = [
    { label: 'Total Guest Faculty', value: data?.faculty_count, icon: UsersRound, tone: 'blue' },
    { label: 'Departments', value: data?.department_count, icon: Building2, tone: 'violet' },
    { label: 'Research Papers', value: data?.publication_count, icon: BookOpen, tone: 'amber' },
    { label: 'Active Faculty', value: data?.active_count, icon: ShieldCheck, tone: 'green' },
  ];
  return <div className="metric-grid">{items.map(item => <section key={item.label} className="card metric">
    <span className={`metric-icon metric-${item.tone}`}><item.icon size={21} strokeWidth={1.85} /></span>
    <div><span>{item.label}</span><strong>{formatCount(item.value)}</strong></div>
  </section>)}</div>;
}

function OverviewPanels({ data }: { data: Analytics }) {
  const maximum = Math.max(1, ...data.departments.map(dept => dept.faculty_count));
  const registered = Number(data.registered_count);
  const rate = data.faculty_count ? Math.round(registered / data.faculty_count * 100) : 0;
  const [expanded, setExpanded] = useState(false);
  const departments = expanded ? data.departments : data.departments.slice(0, 4);
  return <div className="overview-grid">
    <section className="card overview-card"><div className="section-heading"><div><h2>Faculty by department</h2><p>Distribution of guest faculty appointments.</p></div>
      {data.departments.length > 4 && <Button tone="ghost" onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer' : 'View all'}</Button>}
    </div>
      {departments.length ? <div className="distribution">{departments.map(dept => <div className="distribution-row" key={dept.id}>
        <span title={dept.department_name}>{dept.department_name}</span>
        <div className="track"><div style={{ width: `${dept.faculty_count / maximum * 100}%` }} /></div><strong>{dept.faculty_count}</strong>
      </div>)}</div> : <p className="empty-copy">Add departments to see faculty distribution.</p>}
    </section>
    <section className="card overview-card"><div className="section-heading"><div><h2>Registration progress</h2><p>Faculty who have set their permanent password.</p></div></div>
      <div className="registration"><div className="ring" style={{ background: `conic-gradient(var(--royal) ${rate}%, #e9effc 0)` }}><span>{rate}%</span></div>
        <div className="ring-legend"><span><i />Registered <strong>{registered}</strong></span><span><i />Pending <strong>{data.faculty_count - registered}</strong></span></div>
      </div>
    </section>
  </div>;
}

const pageSize = 8;

function FacultySection({ openAdd, heading = 'Guest Faculty Directory', subtitle = 'Search appointments, review registration and manage faculty accounts.' }: { openAdd: () => void; heading?: string; subtitle?: string }) {
  const departments = departmentQuery();
  const university = useUniversity();
  const [search, setSearch] = useState('');
  const term = useDeferredValue(search);
  const [department, setDepartment] = useState('');
  const [page, setPage] = useState(0);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [reset, setReset] = useState<Faculty>();
  const [status, setStatus] = useState<Faculty>();
  const [exporting, setExporting] = useState<string>();
  const filters = new URLSearchParams({ search: term });
  if (department) filters.set('dept_id', department);
  const queryParams = new URLSearchParams(filters);
  queryParams.set('page', String(page + 1));
  queryParams.set('pageSize', String(pageSize));
  if (sorting[0]) {
    queryParams.set('sort', sorting[0].id);
    queryParams.set('dir', sorting[0].desc ? 'desc' : 'asc');
  }
  const rows = useQuery({
    queryKey: ['directory', queryParams.toString()],
    queryFn: ({ signal }) => api<Directory>(`/admin/faculty?${queryParams}`, { signal }),
    placeholderData: keepPreviousData,
  });
  const total = rows.data?.total ?? 0;
  const pages = Math.ceil(total / pageSize);
  useEffect(() => { if (!rows.isPlaceholderData && rows.data && page >= Math.max(1, pages)) setPage(Math.max(0, pages - 1)); }, [rows.data, rows.isPlaceholderData, page, pages]);
  const changeStatus = useMutation({
    mutationFn: (row: Faculty) => api(`/admin/faculty/${row.id}/status`, { method: 'PUT', body: { is_active: !row.is_active } }),
    onSuccess: async (_, row) => { setStatus(undefined); await refreshDirectory(); toast.success(row.is_active ? 'Faculty account deactivated' : 'Faculty account activated'); },
    onError: error => toast.error(errorMessage(error)),
  });
  const columns = useMemo<ColumnDef<Faculty>[]>(() => [
    { id: 'name', accessorFn: fullName, header: 'Faculty member', cell: ({ row: { original: row } }) =>
      <div className="person-cell"><Avatar name={fullName(row)} authenticated path={row.has_photo ? `/admin/faculty/${row.id}/photo` : undefined} />
        <div><strong>{fullName(row)}</strong><small>{row.email}</small></div></div> },
    { id: 'department', accessorKey: 'department_name', header: 'Department', cell: ({ row: { original } }) => <span className="department-cell">{original.department_name}</span> },
    { id: 'joining', accessorKey: 'doj', header: 'Joining date', cell: ({ row: { original } }) => dateLabel(original.doj) },
    { id: 'status', accessorKey: 'is_active', header: 'Account', cell: ({ row: { original } }) =>
      <Badge tone={original.is_active ? 'success' : 'neutral'}><i className="badge-dot" />{original.is_active ? 'Active' : 'Inactive'}</Badge> },
    { id: 'completion', accessorKey: 'profile_completion', header: 'Dossier', cell: ({ row: { original } }) => <div className="completion-cell">
      <span><strong>{original.profile_completion}%</strong><small>{original.is_first_login ? original.registered_at ? 'Reset pending' : 'Awaiting login' : 'Registered'}</small></span>
      <div className="track"><div style={{ width: `${original.profile_completion}%` }} /></div>
    </div> },
    { id: 'actions', header: 'Actions', enableSorting: false, cell: ({ row: { original } }) => <div className="table-actions">
      <Link className="inline-icon" title="View academic profile" aria-label={`View ${fullName(original)}'s profile`} to={`/admin/faculty/${original.id}/profile`}><Eye size={17} /></Link>
      <Button className="icon-btn inline-icon" tone="ghost" title="Reset password" aria-label={`Reset password for ${fullName(original)}`} onClick={() => setReset(original)}><KeyRound size={17} /></Button>
      <Button className="icon-btn inline-icon" tone="ghost" title={original.is_active ? 'Deactivate account' : 'Activate account'}
        aria-label={`${original.is_active ? 'Deactivate' : 'Activate'} ${fullName(original)}`} onClick={() => setStatus(original)}><Power size={17} /></Button>
    </div> },
  ], []);
  const table = useReactTable({
    data: rows.data?.rows ?? [], columns, getCoreRowModel: getCoreRowModel(),
    state: { sorting }, manualSorting: true, enableMultiSort: false, getRowId: row => String(row.id),
    onSortingChange: updater => { setSorting(updater); setPage(0); },
  });
  async function exportDirectory(format: 'Excel' | 'CSV') {
    setExporting(format);
    try {
      const report = await api<Reports>(`/admin/reports?${filters}`);
      if (format === 'Excel') await exportExcel(report);
      else exportCsv(report);
      toast.success(`${format} report downloaded`);
    } catch (error) { toast.error(errorMessage(error)); }
    finally { setExporting(undefined); }
  }
  return <section className="card directory-card">
    <div className="section-heading directory-heading"><div><h2>{heading}</h2><p>{subtitle}</p></div>
      <div className="button-group">
        <Button onClick={() => void exportDirectory('CSV')} busy={exporting === 'CSV'} disabled={Boolean(exporting) || !total}>CSV</Button>
        <Button onClick={() => void exportDirectory('Excel')} busy={exporting === 'Excel'} disabled={Boolean(exporting) || !total}><ArrowDownToLine size={17} /> Excel</Button>
      </div>
    </div>
    <div className="table-toolbar"><SearchField value={search} onChange={value => { setSearch(value); setPage(0); }} placeholder="Search name, email or faculty code" />
      <SelectInput label="Filter by department" value={department} items={allDepartments(departments.data)} onChange={value => { setDepartment(value); setPage(0); }} />
    </div>
    {departments.isError && <div className="padded-error"><ErrorPanel message={errorMessage(departments.error)} onRetry={() => void departments.refetch()} /></div>}
    {rows.isPending ? <Loading text="Loading guest faculty…" /> : rows.isError ? <div className="padded-error"><ErrorPanel message={errorMessage(rows.error)} onRetry={() => void rows.refetch()} /></div>
      : <><DataTable table={table} empty={<Empty title={term || department ? 'No matching faculty' : 'No guest faculty yet'}
        message={term || department ? 'Adjust your search or choose another department.' : 'Onboard a guest faculty member to start building the directory.'}
        action={!(term || department) && <Button tone="primary" onClick={openAdd}><Plus size={16} /> Add Guest Faculty</Button>} />} />
        <Pager page={page} pages={pages} total={total} pageSize={pageSize} onPage={setPage} /></>}
    {reset && <ResetPassword row={reset} onClose={() => setReset(undefined)} university={university} />}
    <Confirm open={Boolean(status)} onOpenChange={value => { if (!value && !changeStatus.isPending) setStatus(undefined); }}
      title={status?.is_active ? 'Deactivate faculty account?' : 'Activate faculty account?'}
      message={status?.is_active ? `${fullName(status)} will lose portal access and their public CV will be hidden.` : 'The faculty member will be able to sign in again.'}
      action={status?.is_active ? 'Deactivate account' : 'Activate account'} busy={changeStatus.isPending}
      danger={Boolean(status?.is_active)} onConfirm={() => { if (status) changeStatus.mutate(status); }} />
  </section>;
}

function generatePassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  const encoded = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_');
  return `Gf!${encoded}9`;
}

type Credentials = { email: string; password: string; delivery: string; emp_code?: string };

function CredentialSummary({ credentials, onClose, university }: { credentials: Credentials; onClose: () => void; university: string }) {
  const message = credentials.delivery === 'sent' ? 'The credentials were accepted by the SMTP server.'
    : credentials.delivery === 'failed' ? 'The account is ready. Email delivery failed, so share the credentials securely.'
    : 'Share these temporary credentials securely with the faculty member.';
  return <>
    <div className="credentials">
      <div className="credential-icon"><Check size={22} /></div>
      <div><h3>{credentials.emp_code ? `Faculty account created · ${credentials.emp_code}` : 'Temporary password updated'}</h3><p>{message}</p></div>
    </div>
    <dl className="credential-values"><div><dt>Official email</dt><dd>{credentials.email}</dd></div>
      <div><dt>Temporary password</dt><dd><code>{credentials.password}</code></dd></div></dl>
    <div className="modal-footer"><Button onClick={async () => {
      try {
        await navigator.clipboard.writeText(`${university} · GF-IMS\nSign in: ${location.origin}/auth/login\nEmail: ${credentials.email}\nTemporary password: ${credentials.password}`);
        toast.success('Credentials copied');
      } catch { toast.error('Clipboard access is unavailable. Select and copy the credentials.'); }
    }}><ClipboardCopy size={16} /> Copy credentials</Button><Button tone="primary" onClick={onClose}>Done</Button></div>
  </>;
}

function AddFaculty({ onClose }: { onClose: () => void }) {
  const departments = departmentQuery();
  const university = useUniversity();
  const [credentials, setCredentials] = useState<Credentials>();
  const [failure, setFailure] = useState<string>();
  const { register, setValue, setError, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(facultyCreateSchema),
    defaultValues: { first_name: '', last_name: '', email: '', dept_id: '', designation: 'Guest Lecturer', initial_password: '' },
  });
  return <Modal open onOpenChange={value => { if (!value && !isSubmitting) onClose(); }} title={credentials ? 'Faculty credentials' : 'Add Guest Faculty'}
    description={credentials ? 'The temporary password is shown here until you close this dialog.' : 'Create a faculty account with an official email and a temporary password.'}>
    {credentials ? <CredentialSummary credentials={credentials} onClose={onClose} university={university} />
      : <form noValidate onSubmit={handleSubmit(async values => {
        setFailure(undefined);
        try {
          const response = await api<Omit<Credentials, 'password'>>('/admin/faculty', { method: 'POST', body: values });
          setCredentials({ ...response, password: values.initial_password });
          await refreshDirectory();
        } catch (error) {
          if (error instanceof ApiError && error.fields) {
            for (const field of ['first_name', 'last_name', 'email', 'dept_id', 'designation', 'initial_password'] as const) {
              if (error.fields[field]) setError(field, { message: error.fields[field] });
            }
          }
          setFailure(errorMessage(error));
        }
      })}><div className="form-grid">
        <FormControl label="First name" required error={errors.first_name?.message}>{(id, description) =>
          <input id={id} {...register('first_name')} autoComplete="given-name" aria-describedby={description} aria-invalid={Boolean(description)} />}</FormControl>
        <FormControl label="Last name" error={errors.last_name?.message}>{(id, description) =>
          <input id={id} {...register('last_name')} autoComplete="family-name" aria-describedby={description} aria-invalid={Boolean(description)} />}</FormControl>
        <FormControl className="field-wide" label="Official email" required error={errors.email?.message}>{(id, description) =>
          <input id={id} {...register('email')} type="email" autoComplete="off" aria-describedby={description} aria-invalid={Boolean(description)} />}</FormControl>
        <FormControl label="Department" required error={errors.dept_id?.message}>{(id, description) =>
          <select id={id} {...register('dept_id')} aria-describedby={description} aria-invalid={Boolean(description)}><option value="">Select department</option>
            {departments.data?.map(dept => <option key={dept.id} value={dept.id}>{dept.department_name}</option>)}</select>}</FormControl>
        <FormControl label="Designation" required error={errors.designation?.message}>{(id, description) =>
          <input id={id} {...register('designation')} aria-describedby={description} aria-invalid={Boolean(description)} />}</FormControl>
        <div className="field-wide">
          <PasswordField label="Initial password" registration={register('initial_password')} error={errors.initial_password?.message} autoComplete="new-password" />
          <Button tone="ghost" className="generate-button" onClick={() => setValue('initial_password', generatePassword(), { shouldValidate: true })}><WandSparkles size={16} /> Auto-generate strong password</Button>
        </div>
      </div>
        {departments.isPending && <Loading text="Loading departments…" />}
        {departments.isError && <ErrorPanel message={errorMessage(departments.error)} onRetry={() => void departments.refetch()} />}
        {departments.data?.length === 0 && <div className="form-note">Add a department in <Link to="/admin/departments" onClick={onClose}>Departments</Link> to onboard faculty.</div>}
        {failure && <div className="form-error"><ErrorPanel message={failure} /></div>}
        <div className="modal-footer"><Button onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button tone="primary" type="submit" busy={isSubmitting} disabled={!departments.data?.length}><UserPlus size={16} /> Create faculty account</Button></div>
      </form>}
  </Modal>;
}

const resetSchema = z.object({ temporary_password: passwordSchema, send_email: z.boolean() });

function ResetPassword({ row, onClose, university }: { row: Faculty; onClose: () => void; university: string }) {
  const [credentials, setCredentials] = useState<Credentials>();
  const [failure, setFailure] = useState<string>();
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(resetSchema), defaultValues: { temporary_password: '', send_email: true },
  });
  return <Modal open onOpenChange={value => { if (!value && !isSubmitting) onClose(); }} title={credentials ? 'Faculty credentials' : 'Reset faculty password'}
    description={credentials ? 'The temporary password is shown here until you close this dialog.' : `Set a temporary password for ${fullName(row)}. Their current sessions will end.`}>
    {credentials ? <CredentialSummary credentials={credentials} onClose={onClose} university={university} />
      : <form noValidate onSubmit={handleSubmit(async values => {
        setFailure(undefined);
        try {
          const response = await api<{email: string; delivery: string}>(`/admin/faculty/${row.id}/reset-password`, { method: 'PUT', body: values });
          setCredentials({ ...response, password: values.temporary_password });
          await refreshDirectory();
        } catch (error) { setFailure(errorMessage(error)); }
      })}>
        <PasswordField label="Temporary password" registration={register('temporary_password')} error={errors.temporary_password?.message} autoComplete="new-password" />
        <Button tone="ghost" className="generate-button" onClick={() => setValue('temporary_password', generatePassword(), { shouldValidate: true })}><WandSparkles size={16} /> Auto-generate strong password</Button>
        <label className="checkbox-field"><input type="checkbox" {...register('send_email')} /> Email the temporary password</label>
        {failure && <ErrorPanel message={failure} />}
        <div className="modal-footer"><Button onClick={onClose} disabled={isSubmitting}>Cancel</Button><Button type="submit" tone="primary" busy={isSubmitting}>Reset password</Button></div>
      </form>}
  </Modal>;
}

export function AdminDashboard({ directoryOnly = false }: { directoryOnly?: boolean }) {
  const [adding, setAdding] = useState(false);
  const analytics = analyticsQuery();
  return <>
    <PageHeading title={directoryOnly ? 'Guest Faculty' : 'Dashboard'} subtitle={directoryOnly ? 'Manage guest faculty appointments and access.' : 'A university-wide view of faculty appointments, dossiers and research activity.'}
      action={<Button tone="primary" onClick={() => setAdding(true)}><Plus size={18} /> Add Guest Faculty</Button>} />
    {!directoryOnly && <>
      <div className="dashboard-banner"><div><h2>Guest Faculty Management</h2><p>Onboard faculty, monitor their dossiers and prepare accreditation reports.</p></div>
        <div className="banner-art" aria-hidden="true"><Building2 size={126} strokeWidth={0.8} /></div>
        <Link className="banner-link" to="/admin/reports">View reports <ArrowRight size={16} /></Link>
      </div>
      <Metrics data={analytics.data} />
      {analytics.isError && <ErrorPanel message={errorMessage(analytics.error)} onRetry={() => void analytics.refetch()} />}
    </>}
    <FacultySection openAdd={() => setAdding(true)} />
    {!directoryOnly && analytics.data && <OverviewPanels data={analytics.data} />}
    {adding && <AddFaculty onClose={() => setAdding(false)} />}
  </>;
}

function DepartmentDialog({ row, onClose }: { row?: Department; onClose: () => void }) {
  const [failure, setFailure] = useState<string>();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(departmentSchema), defaultValues: { department_name: row?.department_name ?? '', department_code: row?.department_code ?? '' },
  });
  return <Modal open onOpenChange={value => { if (!value && !isSubmitting) onClose(); }} title={row ? 'Edit department' : 'Add department'}
    description="Use the official department name and a unique department code.">
    <form noValidate onSubmit={handleSubmit(async values => {
      setFailure(undefined);
      try {
        await api(row ? `/admin/departments/${row.id}` : '/admin/departments', { method: row ? 'PUT' : 'POST', body: values });
        await queryClient.invalidateQueries({ queryKey: ['departments'] });
        await refreshDirectory();
        toast.success(row ? 'Department updated' : 'Department created');
        onClose();
      } catch (error) { setFailure(errorMessage(error)); }
    })}>
      <div className="stack-fields">
        <FormControl label="Department name" required error={errors.department_name?.message}>{(id, description) =>
          <input id={id} {...register('department_name')} aria-describedby={description} aria-invalid={Boolean(description)} />}</FormControl>
        <FormControl label="Department code" required error={errors.department_code?.message}>{(id, description) =>
          <input id={id} {...register('department_code')} aria-describedby={description} aria-invalid={Boolean(description)} />}</FormControl>
        {failure && <ErrorPanel message={failure} />}
      </div>
      <div className="modal-footer"><Button onClick={onClose} disabled={isSubmitting}>Cancel</Button><Button type="submit" tone="primary" busy={isSubmitting}>Save department</Button></div>
    </form>
  </Modal>;
}

export function Departments() {
  const departments = departmentQuery();
  const analytics = analyticsQuery();
  const [editor, setEditor] = useState<Department | 'new'>();
  const [removing, setRemoving] = useState<Department>();
  const [search, setSearch] = useState('');
  const filtered = departments.data?.filter(row => `${row.department_name} ${row.department_code}`.toLowerCase().includes(search.trim().toLowerCase())) ?? [];
  const remove = useMutation({
    mutationFn: (id: number) => api(`/admin/departments/${id}`, { method: 'DELETE' }),
    onSuccess: async () => { setRemoving(undefined); await queryClient.invalidateQueries({ queryKey: ['departments'] }); await refreshDirectory(); toast.success('Department removed'); },
    onError: error => toast.error(errorMessage(error)),
  });
  return <>
    <PageHeading title="Departments" subtitle="Maintain the department directory used for faculty appointments." action={<Button tone="primary" onClick={() => setEditor('new')}><Plus size={18} /> Add Department</Button>} />
    <section className="card">
      <div className="section-heading directory-heading"><div><h2>Department directory</h2><p>{departments.data?.length ?? 0} departments</p></div><SearchField value={search} onChange={setSearch} placeholder="Search departments" /></div>
      {departments.isPending ? <Loading text="Loading departments…" /> : departments.isError ? <div className="padded-error"><ErrorPanel message={errorMessage(departments.error)} onRetry={() => void departments.refetch()} /></div>
        : filtered.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th scope="col">Department</th><th scope="col">Code</th><th scope="col">Faculty</th><th scope="col">Created</th><th scope="col">Actions</th></tr></thead>
          <tbody>{filtered.map(row => <tr key={row.id}><td><div className="person-cell"><span className="department-icon"><Building2 size={17} /></span><strong>{row.department_name}</strong></div></td>
            <td><Badge tone="blue">{row.department_code}</Badge></td><td>{analytics.data?.departments.find(dept => dept.id === row.id)?.faculty_count ?? '—'}</td>
            <td>{dateLabel(row.created_at)}</td><td><div className="table-actions">
              <Button className="icon-btn" tone="ghost" aria-label={`Edit ${row.department_name}`} onClick={() => setEditor(row)}><Pencil size={16} /></Button>
              <Button className="icon-btn" tone="ghost" aria-label={`Delete ${row.department_name}`} onClick={() => setRemoving(row)}><Trash2 size={16} /></Button>
            </div></td></tr>)}</tbody></table></div>
          : <Empty title={search ? 'No matching departments' : 'No departments yet'} message={search ? 'Try a different name or department code.' : 'Add a department to start onboarding guest faculty.'} />}
    </section>
    {editor && <DepartmentDialog row={editor === 'new' ? undefined : editor} onClose={() => setEditor(undefined)} />}
    <Confirm open={Boolean(removing)} onOpenChange={value => { if (!value && !remove.isPending) setRemoving(undefined); }}
      title="Remove this department?" message={`${removing?.department_name ?? 'This department'} can be removed when it has no assigned faculty.`}
      action="Remove department" busy={remove.isPending} onConfirm={() => { if (removing) remove.mutate(removing.id); }} />
  </>;
}

export function ReportPage() {
  const [department, setDepartment] = useState('');
  const [busy, setBusy] = useState<string>();
  const departments = departmentQuery();
  const summary = analyticsQuery();
  const university = useUniversity();
  const options = [
    { title: 'Excel workbook', detail: 'Faculty directory, academic indicator counts and a sheet for every dossier module.', icon: FileSpreadsheet, name: 'Excel' },
    { title: 'PDF accreditation report', detail: 'A paginated summary of faculty, dossier completion, publications and grants.', icon: FileText, name: 'PDF' },
    { title: 'Faculty directory CSV', detail: 'A spreadsheet-ready directory with account status and profile progress.', icon: ArrowDownToLine, name: 'CSV' },
  ] as const;
  async function generate(format: typeof options[number]['name']) {
    setBusy(format);
    try {
      const filters = new URLSearchParams();
      if (department) filters.set('dept_id', department);
      const dataset = await api<Reports>(`/admin/reports?${filters}`);
      if (format === 'Excel') await exportExcel(dataset);
      if (format === 'PDF') await exportPdf(dataset, university);
      if (format === 'CSV') exportCsv(dataset);
      toast.success(`${format} report downloaded`);
    } catch (error) { toast.error(errorMessage(error)); }
    finally { setBusy(undefined); }
  }
  return <><PageHeading title="Reports & Exports" subtitle="Download consolidated faculty records for institutional review and accreditation." />
    <Metrics data={summary.data} />
    <section className="card"><div className="section-heading directory-heading"><div><h2>Download accreditation reports</h2>
      <p>Include all departments or select one department for the export.</p></div>
      <SelectInput label="Export department" value={department} items={allDepartments(departments.data)} onChange={setDepartment} /></div>
      {departments.isError && <div className="padded-error"><ErrorPanel message={errorMessage(departments.error)} onRetry={() => void departments.refetch()} /></div>}
      <div className="report-options">{options.map(item => <div className="report-option" key={item.name}>
        <div className="metric-icon metric-blue"><item.icon size={22} /></div><div><h3>{item.title}</h3><p>{item.detail}</p></div>
        <Button onClick={() => void generate(item.name)} busy={busy === item.name} disabled={Boolean(busy)}><ArrowDownToLine size={17} /> Download {item.name}</Button>
      </div>)}</div>
    </section>
  </>;
}
