import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { loginSchema, passwordSchema } from '../../../shared/index.js';
import { query, update } from '../models/db.js';
import { ADMIN, sessionUser, signSession } from '../middleware/auth.js';
import { HttpError, validate } from '../middleware/http.js';

const dummyHash = bcrypt.hashSync(randomBytes(24).toString('hex'), 10);
const sendSession = (res, user) => res.json({ token: signSession(user), user: sessionUser(user) });

export function login(role) {
  return async (req, res) => {
    const { email, password } = validate(loginSchema, req.body);
    const [user] = role === ADMIN
      ? await query('SELECT id, name, email, role, password, token_version FROM admin_users WHERE email = ? AND role = ?', [email, role])
      : await query(`SELECT id, first_name, last_name, email, password, is_active, is_first_login, token_version,
          'GUEST_FACULTY' AS role FROM guest_faculty WHERE email = ?`, [email]);
    const valid = await bcrypt.compare(password, user?.password ?? dummyHash);
    if (!user || !valid || (role !== ADMIN && !user.is_active)) {
      throw new HttpError(401, 'Email or password is incorrect, or the account is inactive.');
    }
    return sendSession(res, user);
  };
}

const changeSchema = z.strictObject({ current_password: loginSchema.shape.password, new_password: passwordSchema });

export async function changePassword(req, res) {
  const { current_password, new_password } = validate(changeSchema, req.body);
  const admin = req.user.role === ADMIN;
  const table = admin ? 'admin_users' : 'guest_faculty';
  const { id, token_version } = req.user;
  const [record] = await query(`SELECT password FROM ${table} WHERE id = ? AND token_version = ?`, [id, token_version]);
  if (!record || !(await bcrypt.compare(current_password, record.password))) {
    throw new HttpError(422, 'Current password is incorrect.', 'VALIDATION', { current_password: 'Current password is incorrect.' });
  }
  if (current_password === new_password) {
    throw new HttpError(422, 'Choose a different password.', 'VALIDATION', { new_password: 'Choose a different password.' });
  }
  const password = await bcrypt.hash(new_password, 10);
  const version = token_version + 1;
  const result = admin
    ? await update(table, { password, token_version: version }, 'id = ? AND token_version = ?', [id, token_version])
    : await query(`UPDATE guest_faculty SET password = ?, is_first_login = 0, token_version = ?,
        registered_at = COALESCE(registered_at, CURRENT_TIMESTAMP)
        WHERE id = ? AND token_version = ? AND is_active = 1`, [password, version, id, token_version]);
  if (!result.affectedRows) throw new HttpError(409, 'The account changed. Sign in again.');
  return sendSession(res, { ...req.user, token_version: version, is_first_login: 0 });
}
