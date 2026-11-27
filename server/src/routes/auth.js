import { Router } from 'express';
import { changePassword, login } from '../controllers/auth.js';
import { ADMIN, FACULTY, authMiddleware, loginLimiter, sessionUser } from '../middleware/auth.js';

export const auth = Router();
auth.post('/admin/login', loginLimiter, login(ADMIN));
auth.post('/faculty/login', loginLimiter, login(FACULTY));
auth.get('/me', authMiddleware(null, { allowTemporary: true }), (req, res) => res.json(sessionUser(req.user)));
auth.put('/change-password', loginLimiter, authMiddleware(null, { allowTemporary: true }), changePassword);
