import { Router } from 'express';
import * as controller from '../controllers/faculty.js';
import { FACULTY, authMiddleware } from '../middleware/auth.js';
import { upload } from '../models/files.js';

const MiB = 1024 * 1024;
const pdfUpload = upload(10 * MiB, ['.pdf']);
const photoUpload = upload(5 * MiB, ['.jpg', '.jpeg', '.png', '.webp']);

export const faculty = Router();
faculty.use(authMiddleware(FACULTY));
faculty.get('/profile', controller.profile);
faculty.put('/profile', controller.saveProfile);
faculty.get('/profile/dossier', controller.ownDossier);
faculty.get('/profile/photo', controller.readProfileAsset('photo'));
faculty.get('/profile/resume', controller.readProfileAsset('resume'));
faculty.post('/profile/photo', photoUpload, controller.uploadProfileAsset('photo'));
faculty.post('/profile/resume', pdfUpload, controller.uploadProfileAsset('resume'));
faculty.get('/webpages', controller.webpages);
faculty.put('/webpages', controller.saveWebpages);
faculty.post('/publications/bulk-delete', controller.bulkDeletePublications);
faculty.get('/:module', controller.indexRecords);
faculty.get('/:module/:id', controller.showRecord);
faculty.post('/:module', controller.saveRecord);
faculty.put('/:module/:id', controller.saveRecord);
faculty.delete('/:module/:id', controller.deleteRecord);
faculty.get('/:module/:id/evidence', controller.listEvidence);
faculty.post('/:module/:id/evidence', pdfUpload, controller.uploadEvidence);
faculty.get('/:module/:id/evidence/:fileId', controller.readEvidence);
faculty.delete('/:module/:id/evidence/:fileId', controller.deleteEvidence);

export const publicRoutes = Router();
publicRoutes.get('/profile/:id', controller.publicProfile);
publicRoutes.get('/profile/:id/photo', controller.readProfileAsset('photo', 'public'));
