import { modules, webpageFields, type Field } from '@gf-ims/shared';
import type { Faculty, Reports, Row } from '../types';

export const fullName = (row: Pick<Faculty, 'first_name' | 'last_name'>) => [row.first_name, row.last_name].filter(Boolean).join(' ');
export const dateLabel = (value?: string | null) => {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value.slice(0, 10) + 'T00:00:00Z'));
};

export function formattedValue(field: Field, value: Row[string]) {
  if (value === null || value === undefined || value === '') return '—';
  if (field.kind === 'boolean') return value ? 'Yes' : 'No';
  if (field.kind === 'date') return dateLabel(String(value));
  if (['sanctioned_amount', 'funding_support'].includes(field.key)) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value));
  }
  return String(value);
}

const directoryColumns = ['Faculty code', 'Faculty name', 'Official email', 'Department', 'Designation', 'Joining date', 'Account', 'Registration', 'Profile completion'];
const directoryRows = (faculty: Faculty[]) => faculty.map(row => [
  row.emp_code, fullName(row), row.email, row.department_name, row.designation, row.doj ?? '',
  row.is_active ? 'Active' : 'Inactive',
  row.is_first_login ? (row.registered_at ? 'Password reset pending' : 'Pending') : 'Registered',
  `${row.profile_completion}%`,
]);

const reportBase = 'GF-IMS-faculty-report';

function saveDownload(text: string, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCsv(data: Reports) {
  const rows = [directoryColumns, ...directoryRows(data.faculty)];
  const csv = rows.map(row => row.map(value => {
    const text = String(value ?? '');
    const safe = /^[\s\u0000-\u001f]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  }).join(',')).join('\r\n');
  saveDownload('\uFEFF' + csv, 'text/csv;charset=utf-8', `${reportBase}.csv`);
}

export async function exportExcel(data: Reports) {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  const addSheet = (name: string, rows: (string | number | boolean | null | undefined)[][]) => {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols'] = rows[0].map(header => ({ wch: Math.max(19, Math.min(42, String(header).length + 13)) }));
    sheet['!autofilter'] = { ref: sheet['!ref'] ?? 'A1' };
    XLSX.utils.book_append_sheet(workbook, sheet, name.slice(0, 31));
  };
  addSheet('Faculty directory', [directoryColumns, ...directoryRows(data.faculty)]);
  addSheet('Academic indicators', [['Indicator', 'Count'], ['Guest faculty', data.faculty.length],
    ...Object.entries(modules).map(([key, module]) => [module.label, data.modules[key]?.length ?? 0])]);
  const list = [...Object.entries(modules).map(([key, module]) => [key, module.label, module.fields] as const),
    ['webpages', 'Academic Webpages', webpageFields] as const];
  for (const [key, label, fields] of list) {
    const rows = data.modules[key] ?? [];
    addSheet(label, [['Faculty code', 'Faculty name', 'Department', ...fields.map(field => field.label)],
      ...rows.map(row => [row.emp_code, [row.first_name, row.last_name].filter(Boolean).join(' '), row.department_name,
        ...fields.map(field => row[field.key])])]);
  }
  XLSX.writeFile(workbook, `${reportBase}.xlsx`);
}

function countByFaculty(rows: Row[] = []) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const code = String(row.emp_code);
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return counts;
}

export async function exportPdf(data: Reports, university: string) {
  const { jsPDF } = await import('jspdf');
  const document = new jsPDF({ orientation: 'landscape', format: 'a4', compress: true });
  const publications = countByFaculty(data.modules.publications);
  const projects = countByFaculty(data.modules.projects);
  // Draw text with the browser's Unicode shaping so faculty names render in their original scripts.
  const rowsPerPage = 16;
  const pages = Math.max(1, Math.ceil(data.faculty.length / rowsPerPage));
  const canvas = window.document.createElement('canvas');
  canvas.width = 1782;
  canvas.height = 1260;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('PDF generation is unavailable in this browser.');
  context.scale(1.5, 1.5);
  const width = 1188;
  const height = 840;
  const columns = [
    { x: 56, width: 126, title: 'FACULTY CODE' }, { x: 190, width: 245, title: 'FACULTY NAME' },
    { x: 445, width: 224, title: 'DEPARTMENT' }, { x: 679, width: 96, title: 'ACCOUNT' },
    { x: 787, width: 112, title: 'COMPLETION' }, { x: 908, width: 96, title: 'PAPERS' }, { x: 1012, width: 104, title: 'GRANTS' },
  ];
  const draw = (value: string, x: number, y: number, max: number) => {
    const characters = Array.from(value);
    while (characters.length && context.measureText(characters.join('') + (characters.length < Array.from(value).length ? '…' : '')).width > max) {
      characters.pop();
    }
    const text = characters.join('') + (characters.length < Array.from(value).length ? '…' : '');
    context.fillText(text, x, y);
  };
  for (let page = 0; page < pages; page++) {
    if (page) document.addPage();
    context.fillStyle = '#ffffff'; context.fillRect(0, 0, width, height);
    context.fillStyle = '#1e3a8a'; context.fillRect(0, 0, width, 161);
    context.fillStyle = '#dbeafe'; context.font = '600 17px sans-serif'; draw(university, 56, 43, 1050);
    context.fillStyle = '#ffffff'; context.font = '700 34px sans-serif'; draw('Guest Faculty Accreditation Report', 56, 90, 1050);
    context.fillStyle = '#dbeafe'; context.font = '17px sans-serif';
    draw(`${data.faculty.length} faculty  •  ${data.modules.publications?.length ?? 0} publications  •  ${data.modules.projects?.length ?? 0} projects and grants`, 56, 125, 1050);
    context.fillStyle = '#eff6ff'; context.fillRect(44, 181, 1100, 36);
    context.fillStyle = '#1e3a8a'; context.font = '700 13px sans-serif';
    columns.forEach(column => draw(column.title, column.x, 204, column.width));
    data.faculty.slice(page * rowsPerPage, (page + 1) * rowsPerPage).forEach((row, index) => {
      const y = 217 + index * 34;
      context.fillStyle = index % 2 ? '#f8fafc' : '#ffffff'; context.fillRect(44, y, 1100, 34);
      context.fillStyle = '#0f172a'; context.font = '15px sans-serif';
      const values = [row.emp_code, fullName(row), row.department_name, row.is_active ? 'Active' : 'Inactive',
        `${row.profile_completion}%`, String(publications.get(row.emp_code) ?? 0), String(projects.get(row.emp_code) ?? 0)];
      columns.forEach((column, columnIndex) => draw(values[columnIndex], column.x, y + 22, column.width));
    });
    context.fillStyle = '#475569'; context.font = '14px sans-serif';
    draw(new Intl.DateTimeFormat('en-IN', { dateStyle: 'long' }).format(new Date()), 56, 804, 560);
    draw(`Page ${page + 1} of ${pages}`, 1012, 804, 120);
    document.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 297, 210);
  }
  document.save(`${reportBase}.pdf`);
}
