import mysql from 'mysql2/promise';
import { config } from '../src/config.js';

const tables = [
  'guest_evidence', 'guest_webpages', 'guest_positions_held', 'guest_specializations',
  'guest_foreign_visits', 'guest_lectures', 'guest_seminars', 'guest_awards',
  'guest_phd_produced', 'guest_copyrights', 'guest_patents', 'guest_projects',
  'guest_publications', 'guest_experiences', 'guest_qualifications', 'guest_faculty',
  'departments'
];

const connection = await mysql.createConnection({ ...config.database, multipleStatements: true });
try {
  await connection.query('SET FOREIGN_KEY_CHECKS = 0;');
  for (const table of tables) {
    await connection.query(`TRUNCATE TABLE \`${table}\`;`);
    console.log('Truncated table: ' + table);
  }
  await connection.query('SET FOREIGN_KEY_CHECKS = 1;');

  const adminEmail = process.env.ADMIN_EMAIL || 'guestfaculty@periyaruniversity.ac.in';
  await connection.execute('DELETE FROM admin_users WHERE email != ?', [adminEmail]);
  const [admins] = await connection.execute('SELECT id, name, email, role FROM admin_users');
  console.log('Preserved Admin Users:', admins);
} finally {
  await connection.end();
}
