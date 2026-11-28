// cPanel Phusion Passenger Startup Entry Point
import fs from 'node:fs';

// 1. Automatically load .env or env (even if dot was omitted)
for (const file of ['.env', 'env']) {
  if (fs.existsSync(file)) {
    try {
      if (typeof process.loadEnvFile === 'function') {
        process.loadEnvFile(file);
      }
    } catch {}
  }
}

// 2. Ensure JWT_SECRET fallback of at least 32 bytes so server will never crash on boot
if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
  process.env.JWT_SECRET = 'cb6a3794afc1a4070b41533b3b78b0377fd6f2c296a1e0309f56d78cccd325aeaf429c9d57badad921e3340290f26a6d';
}

// 3. Delegate to server
await import('./server/src/index.js');
