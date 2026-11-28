import { modules, webpageFields } from '../../../shared/index.js';
import { query, transaction } from './db.js';
import { HttpError } from '../middleware/http.js';

export const facultyTable = 'guest_faculty';
const publicIdentity = `f.id, f.emp_code, f.first_name, f.last_name, f.email, f.designation,
  f.doj, (f.photo_path IS NOT NULL) AS has_photo, d.department_name, d.department_code`;
const facultyProgress = `( (f.mobile_1 IS NOT NULL) + (f.doj IS NOT NULL)
  + (f.photo_path IS NOT NULL) + (f.resume_path IS NOT NULL)
  + EXISTS(SELECT 1 FROM guest_qualifications q WHERE q.faculty_id = f.id)
  + EXISTS(SELECT 1 FROM guest_specializations s WHERE s.faculty_id = f.id) )`;
export const directoryFields = `${publicIdentity}, f.dept_id, f.is_active, f.is_first_login, f.created_at,
  f.registered_at, f.public_enabled, ROUND(100 * ${facultyProgress} / 6) AS profile_completion`;

export function moduleFor(key) {
  if (!Object.hasOwn(modules, key)) throw new HttpError(404, 'Academic module not found.');
  return modules[key];
}

export function listRecords(key, facultyId, connection) {
  const { table } = moduleFor(key);
  const sort = key === 'qualifications' ? 'arrange_order, id' : key === 'publications' ? 'p_year DESC, id DESC' : 'id DESC';
  return query(`SELECT * FROM ${table} WHERE faculty_id = ? ORDER BY ${sort}`, [facultyId], connection);
}

export async function readWebpages(facultyId, connection) {
  const [row] = await query(`SELECT ${webpageFields.map(field => field.key).join(', ')} FROM guest_webpages WHERE faculty_id = ?`, [facultyId], connection);
  return row ?? Object.fromEntries(webpageFields.map(field => [field.key, null]));
}

export async function readPublicProfile(id, adminPreview = false) {
  return transaction(async connection => {
    const [profile] = await query(`SELECT ${publicIdentity}, f.public_enabled
      FROM guest_faculty f JOIN departments d ON d.id = f.dept_id
      WHERE f.id = ? ${adminPreview ? '' : 'AND f.is_active = 1 AND f.public_enabled = 1 AND f.registered_at IS NOT NULL'}`, [id], connection);
    if (!profile) throw new HttpError(404, 'This academic profile is unavailable.');
    const records = {};
    for (const key of Object.keys(modules)) {
      const rows = await listRecords(key, id, connection);
      records[key] = rows.map(({ faculty_id, ...row }) => row);
    }
    return { profile, modules: records, webpages: await readWebpages(id, connection) };
  });
}
