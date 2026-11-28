import { createApp } from './app.js';
import { config } from './config.js';
import { pool, query } from './models/db.js';

// Verify database connection asynchronously without crashing Passenger on startup
query('SELECT 1 FROM guest_faculty LIMIT 1')
  .then(() => console.log('Database connected successfully.'))
  .catch(error => {
    console.error('Database connection warning (check MySQL settings):', error.message || error.code);
  });

// Support Phusion Passenger (cPanel), named pipes, and standard ports
const listenTarget = (typeof PhusionPassenger !== 'undefined' || process.env.PASSENGER_APP_ENV || process.env.PORT === 'passenger')
  ? 'passenger'
  : config.port;

const server = createApp().listen(listenTarget, () => console.log(`GF-IMS listening on ${listenTarget}`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => { await pool.end(); process.exit(0); }));
}
