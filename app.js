import fs from 'node:fs';

function logError(title, err) {
  const line = `\n===================\n[${new Date().toISOString()}] ${title}:\n${err?.stack || err}\n`;
  console.error(line);
  try {
    fs.appendFileSync('startup_error.log', line);
  } catch {}
}

process.on('uncaughtException', (err) => logError('Uncaught Exception', err));
process.on('unhandledRejection', (reason) => logError('Unhandled Rejection', reason));

try {
  await import('./server/src/index.js');
} catch (err) {
  logError('Failed to import server/src/index.js', err);
  throw err;
}
