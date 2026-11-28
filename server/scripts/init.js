import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { loginSchema, passwordSchema } from '../../shared/index.js';
import mysql from 'mysql2/promise';
import { config } from '../src/config.js';

const schema = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
const email = loginSchema.shape.email.parse(process.env.ADMIN_EMAIL);
const password = passwordSchema.parse(process.env.ADMIN_PASSWORD);
const name = (process.env.ADMIN_NAME || 'GF-IMS Administrator').trim();
if (!name || name.length > 100) throw new Error('ADMIN_NAME must contain between 1 and 100 characters.');

const connection = await mysql.createConnection({ ...config.database, multipleStatements: true });
try {
  await connection.query(schema);
  const [existing] = await connection.execute('SELECT id FROM admin_users WHERE email = ?', [email]);
  if (!existing.length) {
    const [allAdmins] = await connection.execute('SELECT id FROM admin_users LIMIT 1');
    if (allAdmins.length) {
      await connection.execute('UPDATE admin_users SET name = ?, email = ?, password = ?, token_version = token_version + 1 WHERE id = ?', [name, email, await bcrypt.hash(password, 10), allAdmins[0].id]);
    } else {
      await connection.execute('INSERT INTO admin_users (name, email, password) VALUES (?, ?, ?)', [name, email, await bcrypt.hash(password, 10)]);
    }
  } else {
    await connection.execute('UPDATE admin_users SET name = ?, password = ? WHERE id = ?', [name, await bcrypt.hash(password, 10), existing[0].id]);
  }
  console.log('MySQL schema and administrator account are ready.');
} finally {
  await connection.end();
}
