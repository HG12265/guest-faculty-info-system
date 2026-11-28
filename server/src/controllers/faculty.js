import { z } from 'zod';
import { makeSchema, moduleSchemas, profileFields, webpageFields } from '../../../shared/index.js';
import { insert, query, transaction, update } from '../models/db.js';
import { directoryFields, facultyTable, listRecords, moduleFor, readPublicProfile, readWebpages } from '../models/faculty.js';
import { filePath, removeFile, requireFile, sendFile, storeFile } from '../models/files.js';
import { HttpError, idsSchema, positiveId, validate } from '../middleware/http.js';

const profileSchema = makeSchema(profileFields).partial();
const webpagesSchema = makeSchema(webpageFields);
const privateProfileFields = profileFields.filter(field => !['first_name', 'last_name', 'doj', 'public_enabled'].includes(field.key));
const assetColumn = { photo: 'photo_path', resume: 'resume_path' };

export async function profile(req, res) {
  const [row] = await query(`SELECT ${directoryFields}, ${privateProfileFields.map(field => `f.${field.key}`).join(', ')},
    (f.resume_path IS NOT NULL) AS has_resume
    FROM guest_faculty f JOIN departments d ON d.id = f.dept_id WHERE f.id = ?`, [req.user.id]);
  res.json(row);
}

export async function saveProfile(req, res) {
  const parsed = validate(profileSchema, req.body);
  const data = Object.fromEntries(Object.keys(req.body).map(key => [key, parsed[key]]));
  if (Object.keys(data).length) await update(facultyTable, data, 'id = ?', [req.user.id]);
  await profile(req, res);
}

export function uploadProfileAsset(kind) {
  return async (req, res) => {
    const id = req.user.id;
    const column = assetColumn[kind];
    const name = await storeFile(requireFile(req), kind);
    let previous;
    try {
      previous = await transaction(async connection => {
        const [row] = await query(`SELECT ${column} FROM guest_faculty WHERE id = ? AND is_active = 1 AND token_version = ? FOR UPDATE`,
          [id, req.user.token_version], connection);
        if (!row) throw new HttpError(401, 'Your session changed. Sign in again.');
        await update(facultyTable, { [column]: name }, 'id = ?', [id], connection);
        return row[column];
      });
    } catch (error) {
      await removeFile(filePath(name));
      throw error;
    }
    if (previous) await removeFile(filePath(previous));
    await profile(req, res);
  };
}

export function readProfileAsset(kind, access = 'owner') {
  return async (req, res) => {
    const id = access === 'owner' ? req.user.id : positiveId(req.params.id);
    const column = assetColumn[kind];
    const restriction = access === 'public' ? 'AND is_active = 1 AND public_enabled = 1 AND registered_at IS NOT NULL' : '';
    const [row] = await query(`SELECT ${column} FROM guest_faculty WHERE id = ? ${restriction}`, [id]);
    sendFile(res, row?.[column], kind, 'academic-resume.pdf');
  };
}

export async function webpages(req, res) {
  res.json(await readWebpages(req.user.id));
}

export async function saveWebpages(req, res) {
  const data = validate(webpagesSchema, req.body);
  const keys = Object.keys(data);
  const values = Object.values(data);
  await query(`INSERT INTO guest_webpages (faculty_id, ${keys.join(', ')}) VALUES (?, ${keys.map(() => '?').join(', ')})
    ON DUPLICATE KEY UPDATE ${keys.map(key => `${key} = ?`).join(', ')}`, [req.user.id, ...values, ...values]);
  res.json(data);
}

export async function publicProfile(req, res) {
  res.json(await readPublicProfile(positiveId(req.params.id)));
}

export async function ownDossier(req, res) {
  res.json(await readPublicProfile(req.user.id, true));
}

export async function indexRecords(req, res) {
  const key = req.params.module;
  moduleFor(key);
  res.json(await listRecords(key, req.user.id));
}

export async function showRecord(req, res) {
  const { table } = moduleFor(req.params.module);
  const id = positiveId(req.params.id);
  const [record] = await query(`SELECT * FROM ${table} WHERE id = ? AND faculty_id = ?`, [id, req.user.id]);
  if (!record) throw new HttpError(404, 'Academic record not found.');
  res.json(record);
}

export async function saveRecord(req, res) {
  const key = req.params.module;
  const { table } = moduleFor(key);
  const data = validate(moduleSchemas[key], req.body);
  const facultyId = req.user.id;
  if (!req.params.id) {
    const { insertId: id } = await insert(table, { faculty_id: facultyId, ...data });
    return res.status(201).json({ id, ...data });
  }
  const id = positiveId(req.params.id);
  if (!(await update(table, data, 'id = ? AND faculty_id = ?', [id, facultyId])).affectedRows) {
    throw new HttpError(404, 'Academic record not found.');
  }
  res.json({ id, ...data });
}

async function deleteRecords(key, facultyId, ids) {
  const { table } = moduleFor(key);
  const placeholders = ids.map(() => '?').join(', ');
  const files = await transaction(async connection => {
    const owned = await query(`SELECT id FROM ${table} WHERE faculty_id = ? AND id IN (${placeholders}) FOR UPDATE`, [facultyId, ...ids], connection);
    if (owned.length !== ids.length) throw new HttpError(404, 'One or more academic records were not found.');
    const evidence = await query(`SELECT disk_name FROM guest_evidence WHERE faculty_id = ? AND module_key = ? AND record_id IN (${placeholders}) FOR UPDATE`,
      [facultyId, key, ...ids], connection);
    await query(`DELETE FROM guest_evidence WHERE faculty_id = ? AND module_key = ? AND record_id IN (${placeholders})`, [facultyId, key, ...ids], connection);
    await query(`DELETE FROM ${table} WHERE faculty_id = ? AND id IN (${placeholders})`, [facultyId, ...ids], connection);
    return evidence;
  });
  await Promise.all(files.map(file => removeFile(filePath(file.disk_name))));
}

export async function deleteRecord(req, res) {
  await deleteRecords(req.params.module, req.user.id, [positiveId(req.params.id)]);
  res.sendStatus(204);
}

export async function bulkDeletePublications(req, res) {
  const { ids } = validate(idsSchema, req.body);
  await deleteRecords('publications', req.user.id, [...new Set(ids)]);
  res.sendStatus(204);
}

async function ownedRecord(req, connection, lock = false) {
  const key = req.params.module;
  const { table } = moduleFor(key);
  const id = positiveId(req.params.id);
  const facultyId = req.user.id;
  const [record] = await query(`SELECT id FROM ${table} WHERE faculty_id = ? AND id = ? ${lock ? 'FOR UPDATE' : ''}`, [facultyId, id], connection);
  if (!record) throw new HttpError(404, 'Academic record not found.');
  return [facultyId, key, id];
}

const evidenceWhere = 'faculty_id = ? AND module_key = ? AND record_id = ?';

export async function listEvidence(req, res) {
  const scope = await ownedRecord(req);
  res.json(await query(`SELECT id, original_name, created_at FROM guest_evidence WHERE ${evidenceWhere} ORDER BY id DESC`, scope));
}

export async function uploadEvidence(req, res) {
  const file = requireFile(req);
  let name;
  try {
    await ownedRecord(req);
    name = await storeFile(file, 'evidence');
    const original = file.originalname.replace(/[\u0000-\u001f\u007f/\\]/g, '').slice(0, 190) || 'certificate.pdf';
    const result = await transaction(async connection => {
      const [faculty_id, module_key, record_id] = await ownedRecord(req, connection, true);
      const [{ count }] = await query(`SELECT COUNT(*) AS count FROM guest_evidence WHERE ${evidenceWhere}`, [faculty_id, module_key, record_id], connection);
      if (count >= 10) throw new HttpError(422, 'Each record can contain up to 10 supporting PDFs.');
      return insert('guest_evidence', { faculty_id, module_key, record_id, original_name: original, disk_name: name }, connection);
    });
    res.status(201).json({ id: result.insertId, original_name: original });
  } catch (error) {
    if (name) await removeFile(filePath(name));
    throw error;
  } finally {
    await removeFile(file.path);
  }
}

export async function readEvidence(req, res) {
  const scope = await ownedRecord(req);
  const id = positiveId(req.params.fileId);
  const [row] = await query(`SELECT disk_name, original_name FROM guest_evidence WHERE ${evidenceWhere} AND id = ?`, [...scope, id]);
  sendFile(res, row?.disk_name, 'evidence', row?.original_name);
}

export async function deleteEvidence(req, res) {
  const id = positiveId(req.params.fileId);
  const row = await transaction(async connection => {
    const scope = await ownedRecord(req, connection, true);
    const [file] = await query(`SELECT disk_name FROM guest_evidence WHERE ${evidenceWhere} AND id = ?`, [...scope, id], connection);
    if (!file) throw new HttpError(404, 'File not found.');
    await query(`DELETE FROM guest_evidence WHERE ${evidenceWhere} AND id = ?`, [...scope, id], connection);
    return file;
  });
  await removeFile(filePath(row.disk_name));
  res.sendStatus(204);
}
