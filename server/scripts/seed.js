import bcrypt from 'bcryptjs';
import { passwordSchema } from '../../shared/index.js';
import { insert, pool, query, transaction, update } from '../src/models/db.js';

const demoPassword = passwordSchema.parse(process.env.DEMO_FACULTY_PASSWORD);
const departments = [
  ['Computer Science', 'CSE'], ['Mathematics', 'MAT'], ['English', 'ENG'], ['Physics', 'PHY'],
];
const faculty = [
  ['Meera', 'Raman', 'CSE', '2025-08-04', true],
  ['Arun', 'Krishnan', 'CSE', '2025-08-11', true],
  ['Nila', 'Karthik', 'ENG', '2025-09-02', true],
  ['Vikram', 'Rao', 'MAT', '2025-08-15', true],
  ['Anjali', 'Devi', 'PHY', '2026-01-08', false],
  ['Kiran', 'Selvam', 'CSE', null, false],
];

try {
  const password = await bcrypt.hash(demoPassword, 10);
  await transaction(async connection => {
    const departmentsByCode = new Map();
    for (const [department_name, department_code] of departments) {
      const [existing] = await query('SELECT id FROM departments WHERE department_code = ?', [department_code], connection);
      const id = existing?.id ?? (await insert('departments', { department_name, department_code }, connection)).insertId;
      departmentsByCode.set(department_code, id);
    }
    for (const [first_name, last_name, code, doj, registered] of faculty) {
      const email = `${first_name.toLowerCase()}.${last_name.toLowerCase()}@faculty.example.test`;
      const [existing] = await query('SELECT id FROM guest_faculty WHERE email = ?', [email], connection);
      if (existing) continue;
      const { insertId: id } = await insert('guest_faculty', {
        first_name, last_name, email, password, doj, dept_id: departmentsByCode.get(code),
        is_first_login: !registered,
        public_enabled: first_name === 'Meera',
        registered_at: registered ? new Date() : null,
      }, connection);
      await update('guest_faculty', { emp_code: `GF${new Date().getFullYear()}-${String(id).padStart(3, '0')}` }, 'id = ?', [id], connection);
      if (!registered) continue;
      await insert('guest_qualifications', { faculty_id: id, qualification: 'Ph.D.', institute: 'Example University', year_upto: 2023 }, connection);
      if (code === 'CSE') {
        await insert('guest_specializations', { faculty_id: id, subject_area: 'Applied Machine Learning' }, connection);
        await insert('guest_publications', { faculty_id: id, p_type: 'Journal', title: 'An Evaluation of Classroom Learning Models',
          journal_or_publisher: 'Example Journal of Academic Practice', authors: `${first_name} ${last_name}`, p_year: 2025, indexing: 'Scopus' }, connection);
      }
      if (first_name === 'Meera') {
        await insert('guest_projects', { faculty_id: id, project_title: 'Inclusive Academic Analytics',
          funding_agency: 'Example University Research Office', role: 'PI', sanctioned_amount: 75000 }, connection);
        await insert('guest_awards', { faculty_id: id, award_title: 'Teaching Innovation Award',
          awarding_body: 'Example University', award_date: '2025-11-10', level: 'University' }, connection);
      }
    }
  });
  console.log('Synthetic demo records are ready. See README for the demo email addresses.');
} finally {
  await pool.end();
}
