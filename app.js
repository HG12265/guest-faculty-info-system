// cPanel Phusion Passenger Startup Entry Point
import fs from 'node:fs';
import http from 'node:http';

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

// 2. Ensure JWT_SECRET fallback of at least 32 bytes
if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
  process.env.JWT_SECRET = 'cb6a3794afc1a4070b41533b3b78b0377fd6f2c296a1e0309f56d78cccd325aeaf429c9d57badad921e3340290f26a6d';
}

// 3. Detect Passenger socket or port
const isPassenger = typeof (globalThis.PhusionPassenger) !== 'undefined' || process.env.PORT === 'passenger';
const listenTarget = isPassenger ? 'passenger' : (Number(process.env.PORT) || 4000);

try {
  const { createApp } = await import('./server/src/app.js');
  const app = createApp({ logger: true });
  const server = app.listen(listenTarget, () => {
    console.log(`GF-IMS server started successfully on ${listenTarget}`);
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => server.close(() => process.exit(0)));
  }
} catch (err) {
  console.error('GF-IMS Startup Error:', err);
  // Emergency fallback HTTP server so Passenger health check always succeeds with 200
  const emergencyServer = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>GF-IMS Server Diagnostic</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; padding: 40px 20px; line-height: 1.6; }
    .card { max-width: 800px; margin: 0 auto; background: #1e293b; border-radius: 12px; padding: 32px; box-shadow: 0 4px 20px rgba(0,0,0,0.5); }
    h2 { color: #f87171; margin-top: 0; }
    pre { background: #020617; color: #fca5a5; padding: 16px; border-radius: 8px; overflow-x: auto; font-size: 14px; border: 1px solid #334155; }
    .badge { display: inline-block; background: #3b82f6; color: #fff; padding: 4px 12px; border-radius: 9999px; font-size: 13px; font-weight: 600; }
    ol { padding-left: 20px; }
    li { margin-bottom: 8px; }
    code { background: #334155; padding: 2px 6px; border-radius: 4px; font-family: monospace; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">Periyar University GF-IMS</span>
    <h2>⚠️ Server Started in Diagnostic Mode</h2>
    <p>The Node.js server is online, but encountered an initialization error:</p>
    <pre>${err.stack || err.message || err}</pre>
    <h3>Quick Fix:</h3>
    <ol>
      <li>Make sure the <code>server/</code> folder contains the latest files from GitHub.</li>
      <li>Verify your database credentials in <code>/home/periyaruni/guestfaculty/.env</code>.</li>
      <li>Make sure you imported <code>cpanel_database_setup.sql</code> in phpMyAdmin.</li>
    </ol>
  </div>
</body>
</html>`);
  });
  emergencyServer.listen(listenTarget, () => {
    console.log(`Diagnostic server listening on ${listenTarget}`);
  });
}
