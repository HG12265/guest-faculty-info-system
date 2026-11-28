import { config as dotenv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const root = fileURLToPath(new URL('../../', import.meta.url));
dotenv({ path: path.join(root, '.env'), quiet: true });
dotenv({ path: path.resolve('.env'), quiet: true });

const rawPort = process.env.PORT;
const parsedPort = rawPort && isNaN(Number(rawPort)) ? rawPort : Number(rawPort || 4000);

export const config = {
  port: parsedPort,
  origin: process.env.APP_ORIGIN || 'http://localhost:5173',
  appUrl: process.env.APP_URL || process.env.APP_ORIGIN || 'http://localhost:5173',
  basePath: (process.env.APP_BASE_PATH || 'guestfaculty').replace(/^\/|\/$/g, ''),
  university: process.env.UNIVERSITY_NAME || 'University Academic Affairs',
  production: process.env.NODE_ENV === 'production',
  jwtSecret: process.env.JWT_SECRET || 'cb6a3794afc1a4070b41533b3b78b0377fd6f2c296a1e0309f56d78cccd325aeaf429c9d57badad921e3340290f26a6d',
  uploads: process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.join(root, 'server/uploads'),
  database: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'gf_ims',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'gf_ims',
    charset: 'utf8mb4',
    dateStrings: true,
    timezone: 'Z',
  },
};
