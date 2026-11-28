// app.js (CommonJS entry point required by cPanel Phusion Passenger)
const fs = require('node:fs');
const path = require('node:path');

const logFile = path.join(__dirname, 'passenger_debug.log');

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  console.log(line);
  try {
    fs.appendFileSync(logFile, line);
  } catch (e) {}
}

log('Initializing GF-IMS via Phusion Passenger CommonJS bootstrap...');

process.on('uncaughtException', (err) => {
  log('Uncaught Exception: ' + (err?.stack || err));
});

process.on('unhandledRejection', (reason) => {
  log('Unhandled Rejection: ' + (reason?.stack || reason));
});

// Dynamically import the ES module server
import('./server/src/index.js')
  .then(() => {
    log('GF-IMS backend imported successfully and running!');
  })
  .catch((err) => {
    log('CRITICAL: Failed to import server/src/index.js:\n' + (err?.stack || err));
  });
