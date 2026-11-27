import { Router } from 'express';
import * as controller from '../controllers/admin.js';
import { readProfileAsset } from '../controllers/faculty.js';
import { ADMIN, authMiddleware } from '../middleware/auth.js';

export const admin = Router();
admin.use(authMiddleware(ADMIN));
admin.get('/departments', controller.departments);
admin.post('/departments', controller.saveDepartment);
admin.put('/departments/:id', controller.saveDepartment);
admin.delete('/departments/:id', controller.deleteDepartment);
admin.get('/faculty', controller.listFaculty);
admin.post('/faculty', controller.addFaculty);
admin.get('/faculty/:id/profile', controller.profilePreview);
admin.get('/faculty/:id/photo', readProfileAsset('photo', 'admin'));
admin.put('/faculty/:id/status', controller.setStatus);
admin.put('/faculty/:id/reset-password', controller.resetPassword);
admin.get('/analytics/summary', controller.analytics);
admin.get('/reports', controller.report);
