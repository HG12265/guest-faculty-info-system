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

  const apiRouter = express.Router();
  apiRouter.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  apiRouter.use(express.json({ limit: '3mb' }));
  apiRouter.get('/health', (req, res) => res.json({ status: 'ok' }));
  apiRouter.get('/config', (req, res) => res.json({ university: config.university }));
  apiRouter.use('/auth', auth);
  apiRouter.use('/admin', admin);
  apiRouter.use('/faculty', faculty);
  apiRouter.use('/public', publicRoutes);
  apiRouter.use((req, res) => res.status(404).json({ message: 'Endpoint not found.' }));

  const prefix = config.basePath ? `/${config.basePath}` : '';
  if (prefix) {
    app.use(`${prefix}/api`, apiRouter);
  }
  app.use('/api', apiRouter);

  const web = path.join(root, 'client/dist');
  if (fs.existsSync(path.join(web, 'index.html'))) {
    if (prefix) {
      app.use(`${prefix}/assets`, express.static(path.join(web, 'assets'), { maxAge: '1y', immutable: true }));
      app.use(prefix, express.static(web, { index: false }));
      app.get(`${prefix}/{*path}`, (req, res) => res.sendFile(path.join(web, 'index.html')));
      app.get(prefix, (req, res) => res.sendFile(path.join(web, 'index.html')));
    }
    app.use('/assets', express.static(path.join(web, 'assets'), { maxAge: '1y', immutable: true }));
    app.use(express.static(web, { index: false }));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(web, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}
