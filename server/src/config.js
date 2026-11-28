import { config as dotenv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const root = fileURLToPath(new URL('../../', import.meta.url));
dotenv({ path: path.join(root, '.env'), quiet: true });
dotenv({ path: path.join(process.cwd(), '.env'), quiet: true });

// Parse port safely: if 'passenger' or socket, preserve it; otherwise cast to Number
const rawPort = process.env.PORT;
const port = rawPort && !isNaN(Number(rawPort)) ? Number(rawPort) : (rawPort || 4000);

export const config = {
  port,
  origin: process.env.APP_ORIGIN || 'https://periyaruniversity.ac.in',
  appUrl: process.env.APP_URL || 'https://periyaruniversity.ac.in/guestfaculty',
  university: process.env.UNIVERSITY_NAME || 'Periyar University',
  production: process.env.NODE_ENV === 'production',
  jwtSecret: process.env.JWT_SECRET || 'fallback_secret_must_be_set_in_production_env_32_bytes',
  uploads: process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.join(root, 'server/uploads'),
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'gf_ims',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'gf_ims',
    charset: 'utf8mb4',
    dateStrings: true,
    timezone: 'Z',
  },
};
