import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config, root } from './config.js';
import { auth } from './routes/auth.js';
import { admin } from './routes/admin.js';
import { faculty, publicRoutes } from './routes/faculty.js';
import { errorHandler } from './middleware/http.js';

export function createApp({ logger = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));
  app.use(helmet({
    contentSecurityPolicy: { directives: {
      imgSrc: ["'self'", 'data:', 'blob:'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      upgradeInsecureRequests: config.production ? [] : null,
    } },
  }));
  app.use(cors({ origin: config.origin, methods: ['GET', 'POST', 'PUT', 'DELETE'], allowedHeaders: ['Authorization', 'Content-Type'] }));
  if (logger) app.use(morgan(':method :url :status :response-time ms'));
  const api = express.Router();
  api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use(express.json({ limit: '3mb' }));
  api.get('/health', (req, res) => res.json({ status: 'ok' }));
  api.get('/config', (req, res) => res.json({ university: config.university }));
  api.use('/auth', auth);
  api.use('/admin', admin);
  api.use('/faculty', faculty);
  api.use('/public', publicRoutes);
  api.use((req, res) => res.status(404).json({ message: 'Endpoint not found.' }));

  app.use('/api', api);
  app.use('/guestfaculty/api', api);

  const web = path.join(root, 'client/dist');
  if (fs.existsSync(path.join(web, 'index.html'))) {
    const assetsDir = path.join(web, 'assets');
    app.use('/assets', express.static(assetsDir, { maxAge: '1y', immutable: true }));
    app.use('/guestfaculty/assets', express.static(assetsDir, { maxAge: '1y', immutable: true }));
    app.use(express.static(web, { index: false }));
    app.use('/guestfaculty', express.static(web, { index: false }));
    app.get(['/guestfaculty', '/guestfaculty/{*path}', '/{*path}'], (req, res) => res.sendFile(path.join(web, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}
