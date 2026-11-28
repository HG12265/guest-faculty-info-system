// cPanel Phusion Passenger Startup Entry Point
import fs from 'node:fs';
import { config as dotenv } from 'dotenv';

// 1. Automatically load .env or env (even if dot was omitted)
for (const file of ['.env', 'env']) {
  if (fs.existsSync(file)) {
    dotenv({ path: file, quiet: true });
  }
}

// 2. Ensure JWT_SECRET fallback of at least 32 bytes so server will never crash on boot
if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
  process.env.JWT_SECRET = 'cb6a3794afc1a4070b41533b3b78b0377fd6f2c296a1e0309f56d78cccd325aeaf429c9d57badad921e3340290f26a6d';
}

// 3. Import app, config and db safely
const { createApp } = await import('./server/src/app.js');
const { config } = await import('./server/src/config.js');
const { pool, query } = await import('./server/src/models/db.js');

// 4. Non-fatal DB connection check (logs status without crashing Passenger)
query('SELECT 1 FROM admin_users LIMIT 1')
  .then(() => console.log('✅ Database connected successfully.'))
  .catch(error => {
    console.warn('⚠️ Database connection warning (check MySQL settings in .env and import cpanel_database_setup.sql):', error.message || error.code);
  });

// 5. Detect Passenger socket or port
const isPassenger = typeof (globalThis.PhusionPassenger) !== 'undefined' || process.env.PORT === 'passenger';
const listenTarget = isPassenger ? 'passenger' : config.port;

const app = createApp();
const server = app.listen(listenTarget, () => {
  console.log(`GF-IMS server started successfully on ${listenTarget}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => {
    try { await pool.end(); } catch {}
    process.exit(0);
  }));
}
