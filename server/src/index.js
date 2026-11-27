import { createApp } from './app.js';
import { config } from './config.js';
import { pool, query } from './models/db.js';

if (Buffer.byteLength(config.jwtSecret ?? '', 'utf8') < 32) {
  console.error('Set JWT_SECRET to a randomly generated secret of at least 32 bytes.');
  process.exit(1);
}

try {
  await query('SELECT 1 FROM guest_faculty LIMIT 1');
} catch (error) {
  console.error('Database unavailable. Check MySQL settings and run npm run db:init.', error.code || error.name);
  await pool.end();
  process.exit(1);
}

const server = createApp().listen(config.port, () => console.log(`GF-IMS listening on port ${config.port}`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => { await pool.end(); process.exit(0); }));
}
