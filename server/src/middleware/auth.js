import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config.js';
import { query } from '../models/db.js';
import { HttpError } from './http.js';

export const ADMIN = 'SUPER_ADMIN';
export const FACULTY = 'GUEST_FACULTY';
const signature = { issuer: 'gf-ims', audience: 'gf-ims-web', algorithm: 'HS256' };

export function signSession(user) {
  const { id, email, role, token_version } = user;
  return jwt.sign({ id, email, role, token_version }, config.jwtSecret, { ...signature, expiresIn: '24h' });
}

export function sessionUser(user) {
  const { id, email, role, name, first_name, last_name, is_first_login } = user;
  return { id, email, role, name: name ?? [first_name, last_name].filter(Boolean).join(' '), is_first_login: Boolean(is_first_login) };
}

export function authMiddleware(role, { allowTemporary = false } = {}) {
  return async (req, res, next) => {
    const token = req.get('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if (!token) throw new HttpError(401, 'Sign in to continue.');
    let claims;
    try {
      claims = jwt.verify(token, config.jwtSecret, { issuer: signature.issuer, audience: signature.audience, algorithms: ['HS256'] });
    } catch {
      throw new HttpError(401, 'Your session has expired. Sign in again.');
    }
    if (![ADMIN, FACULTY].includes(claims.role)) throw new HttpError(401, 'Invalid session.');
    if (role && claims.role !== role) throw new HttpError(403, 'You do not have access to this area.');
    const [user] = claims.role === ADMIN
      ? await query('SELECT id, name, email, role, token_version FROM admin_users WHERE id = ?', [claims.id])
      : await query(`SELECT id, first_name, last_name, email, is_active, is_first_login, token_version,
          'GUEST_FACULTY' AS role FROM guest_faculty WHERE id = ?`, [claims.id]);
    if (!user || user.token_version !== claims.token_version || user.role !== claims.role || (user.role === FACULTY && !user.is_active)) {
      throw new HttpError(401, 'Your session is no longer active. Sign in again.');
    }
    if (user.is_first_login && !allowTemporary) {
      throw new HttpError(403, 'Change your temporary password to continue.', 'PASSWORD_CHANGE_REQUIRED');
    }
    req.user = user;
    next();
  };
}

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Try again in 15 minutes.' },
});
