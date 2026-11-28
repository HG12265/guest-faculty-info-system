import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { departmentSchema, facultyCreateSchema, modules, passwordSchema, webpageFields } from '../../../shared/index.js';
import { insert, query, transaction, update } from '../models/db.js';
import { directoryFields, facultyTable, readPublicProfile } from '../models/faculty.js';
import { emailCredentials } from '../models/mail.js';
import { HttpError, positiveId, validate } from '../middleware/http.js';

export async function departments(req, res) {
  res.json(await query('SELECT id, department_name, department_code, created_at FROM departments ORDER BY department_name'));
}

export async function saveDepartment(req, res) {
  const data = validate(departmentSchema, req.body);
  if (!req.params.id) {
    const { insertId: id } = await insert('departments', data);
    return res.status(201).json({ id, ...data });
  }
  const id = positiveId(req.params.id);
  if (!(await update('departments', data, 'id = ?', [id])).affectedRows) throw new HttpError(404, 'Department not found.');
  res.json({ id, ...data });
}

export async function deleteDepartment(req, res) {
  const id = positiveId(req.params.id);
  if (!(await query('DELETE FROM departments WHERE id = ?', [id])).affectedRows) throw new HttpError(404, 'Department not found.');
  res.sendStatus(204);
}

const facultyListSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  dept_id: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(150).default(''),
  sort: z.enum(['name', 'email', 'department', 'joining', 'status', 'completion', 'newest']).default('newest'),
  dir: z.enum(['asc', 'desc']).default('desc'),
});

function directoryFilter({ dept_id, search }) {
  const where = [];
  const params = [];
  if (dept_id) { where.push('f.dept_id = ?'); params.push(dept_id); }
  if (search) {
    where.push("(CONCAT_WS(' ', f.first_name, f.last_name) LIKE ? ESCAPE '!' OR f.email LIKE ? ESCAPE '!' OR f.emp_code LIKE ? ESCAPE '!')");
    const term = `%${search.replace(/[!_%]/g, '!$&')}%`;
    params.push(term, term, term);
  }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

export async function listFaculty(req, res) {
  const filters = validate(facultyListSchema, req.query);
  const { page, pageSize, sort, dir } = filters;
  const { clause, params } = directoryFilter(filters);
  const source = `FROM guest_faculty f JOIN departments d ON d.id = f.dept_id ${clause}`;
  const order = { name: 'f.first_name', email: 'f.email', department: 'd.department_name', joining: 'f.doj',
    status: 'f.is_active', completion: 'profile_completion', newest: 'f.id' }[sort];
  const [rows, [{ total }]] = await Promise.all([
    query(`SELECT ${directoryFields} ${source} ORDER BY ${order} ${dir.toUpperCase()}, f.id DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`, params),
    query(`SELECT COUNT(*) AS total ${source}`, params),
  ]);
  res.json({ rows, total, page, pageSize });
}

export async function addFaculty(req, res) {
  const { initial_password, ...data } = validate(facultyCreateSchema, req.body);
  const password = await bcrypt.hash(initial_password, 10);
  const result = await transaction(async connection => {
    const { insertId: id } = await insert(facultyTable, { ...data, last_name: data.last_name || null, password }, connection);
    const year = new Date().getFullYear();
    const emp_code = `GF${year}-${String(id).padStart(3, '0')}`;
    await update(facultyTable, { emp_code }, 'id = ?', [id], connection);
    return { id, emp_code };
  });
  const delivery = await emailCredentials({ email: data.email, name: [data.first_name, data.last_name].filter(Boolean).join(' '), temporary: initial_password });
  res.status(201).json({ ...result, email: data.email, delivery });
}

export async function setStatus(req, res) {
  const id = positiveId(req.params.id);
  const { is_active } = validate(z.strictObject({ is_active: z.boolean() }), req.body);
  const result = await query(`UPDATE guest_faculty SET token_version = token_version + IF(is_active != ?, 1, 0),
    is_active = ? WHERE id = ?`, [is_active, is_active, id]);
  if (!result.affectedRows) throw new HttpError(404, 'Faculty account not found.');
  res.json({ id, is_active });
}

export async function resetPassword(req, res) {
  const id = positiveId(req.params.id);
  const { temporary_password, send_email } = validate(z.strictObject({
    temporary_password: passwordSchema, send_email: z.boolean().default(true),
  }), req.body);
  const [faculty] = await query('SELECT email, first_name, last_name FROM guest_faculty WHERE id = ?', [id]);
  if (!faculty) throw new HttpError(404, 'Faculty account not found.');
  const password = await bcrypt.hash(temporary_password, 10);
  await query('UPDATE guest_faculty SET password = ?, is_first_login = 1, token_version = token_version + 1 WHERE id = ?', [password, id]);
  const delivery = send_email ? await emailCredentials({
    email: faculty.email, name: [faculty.first_name, faculty.last_name].filter(Boolean).join(' '), temporary: temporary_password, reset: true,
  }) : 'skipped';
  res.json({ id, email: faculty.email, delivery });
}

export async function analytics(req, res) {
  const [[summary], departments] = await Promise.all([
    query(`SELECT COUNT(*) AS faculty_count, COALESCE(SUM(is_active = 1), 0) AS active_count,
      COALESCE(SUM(registered_at IS NOT NULL), 0) AS registered_count,
      (SELECT COUNT(*) FROM departments) AS department_count,
      (SELECT COUNT(*) FROM guest_publications) AS publication_count,
      (SELECT COUNT(*) FROM guest_projects) AS grant_count FROM guest_faculty`),
    query(`SELECT d.id, d.department_name, d.department_code, COUNT(f.id) AS faculty_count
      FROM departments d LEFT JOIN guest_faculty f ON f.dept_id = d.id
      GROUP BY d.id, d.department_name, d.department_code ORDER BY faculty_count DESC, d.department_name`),
  ]);
  res.json({ ...summary, departments });
}

export async function profilePreview(req, res) {
  res.json(await readPublicProfile(positiveId(req.params.id), true));
}

export async function report(req, res) {
  const filters = validate(facultyListSchema, req.query);
  const { clause, params } = directoryFilter(filters);
  const result = await transaction(async connection => {
    const faculty = await query(`SELECT ${directoryFields} FROM guest_faculty f JOIN departments d ON d.id = f.dept_id
      ${clause} ORDER BY d.department_name, f.first_name, f.id`, params, connection);
    const dataset = {};
    for (const [key, module] of Object.entries(modules)) {
      const columns = module.fields.map(field => `r.\`${field.key}\``).join(', ');
      dataset[key] = await query(`SELECT f.emp_code, f.first_name, f.last_name, d.department_name, ${columns}
        FROM ${module.table} r JOIN guest_faculty f ON f.id = r.faculty_id JOIN departments d ON d.id = f.dept_id
        ${clause} ORDER BY d.department_name, f.first_name, f.id, r.id`, params, connection);
    }
    dataset.webpages = await query(`SELECT f.emp_code, f.first_name, f.last_name, d.department_name,
      ${webpageFields.map(field => `r.\`${field.key}\``).join(', ')}
      FROM guest_webpages r JOIN guest_faculty f ON f.id = r.faculty_id JOIN departments d ON d.id = f.dept_id
      ${clause} ORDER BY d.department_name, f.first_name, f.id`, params, connection);
    return { faculty, modules: dataset };
  });
  res.json(result);
}
