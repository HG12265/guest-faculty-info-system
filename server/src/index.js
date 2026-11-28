import { createApp } from './app.js';
import { config } from './config.js';
import { pool, query } from './models/db.js';

if (!config.jwtSecret || Buffer.byteLength(config.jwtSecret, 'utf8') < 32) {
  console.warn('⚠️ WARNING: Set JWT_SECRET in .env to a secure string of at least 32 bytes.');
}

// Check database connection asynchronously without killing the process on boot
query('SELECT 1 FROM admin_users LIMIT 1')
  .then(() => console.log('✅ Database connected successfully.'))
  .catch(error => {
    console.error('⚠️ Database connection warning (check MySQL settings in .env):', error.message || error.code);
  });

const isPassenger = typeof (globalThis.PhusionPassenger) !== 'undefined' || process.env.PORT === 'passenger';
const listenTarget = isPassenger ? 'passenger' : config.port;

const app = createApp();
const server = app.listen(listenTarget, () => console.log(`GF-IMS listening on ${listenTarget}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => { await pool.end(); process.exit(0); }));
}
