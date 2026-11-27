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
  if (process.env.TRUST_PROXY_HOPS || config.production) {
    app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 1));
  }
  app.use(helmet({
    contentSecurityPolicy: { directives: {
      imgSrc: ["'self'", 'data:', 'blob:'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      upgradeInsecureRequests: config.production ? [] : null,
    } },
  }));
  app.use(cors({
    origin: config.production ? true : config.origin,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type'],
  }));
  if (logger) app.use(morgan(':method :url :status :response-time ms'));
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api', express.json({ limit: '3mb' }));
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.get('/api/config', (req, res) => res.json({ university: config.university }));
  app.use('/api/auth', auth);
  app.use('/api/admin', admin);
  app.use('/api/faculty', faculty);
  app.use('/api/public', publicRoutes);
  app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint not found.' }));

  const web = path.join(root, 'client/dist');
  if (fs.existsSync(path.join(web, 'index.html'))) {
    app.use('/assets', express.static(path.join(web, 'assets'), { maxAge: '1y', immutable: true }));
    app.use(express.static(web, { index: false }));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(web, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}
