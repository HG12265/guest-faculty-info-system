import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import sharp from 'sharp';
import { modules } from '../src/shared.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { pool, query } from '../src/models/db.js';

const temporary = () => randomBytes(20).toString('hex');
const testDatabase = process.env.GF_IMS_TEST_DB === '1';
const moduleData = {
  qualifications: { qualification: 'Ph.D.', institute: 'Academic University', year_upto: 2025 },
  experiences: { institution: 'Academic University', role: 'Lecturer', exp_type: 'Teaching', from_date: '2022-10-01', is_current: true },
  publications: { title: 'Academic Work', authors: 'First Faculty', p_type: 'Journal', journal_or_publisher: 'Research Journal', p_year: 2026 },
  projects: { project_title: 'Research Project', funding_agency: 'Agency', role: 'PI', sanctioned_amount: '3000.50' },
  patents: { title: 'Patent Title', patent_number: 'PT-100', status: 'Filed' },
  copyrights: { title: 'Copyright Title', reg_number: 'CR-100', reg_date: '2025-03-01', category: 'Software', status: 'Registered' },
  'phd-produced': { scholar_name: 'Research Scholar', thesis_title: 'Thesis', university: 'Academic University', reg_year: 2020, role: 'Supervisor', status: 'Awarded', awarded_year: 2025 },
  awards: { award_title: 'Academic Award', awarding_body: 'Academic University', award_date: '2025-05-01', level: 'University' },
  seminars: { event_type: 'Seminar', title: 'Academic Seminar', role: 'Coordinator', start_date: '2025-02-06', end_date: '2025-02-06', level: 'National' },
  lectures: { topic: 'Scientific Writing', event_title: 'Seminar', lecture_type: 'Invited Talk', host_institution: 'Academic University', lecture_date: '2026-03-07' },
  'foreign-visits': { country: 'Singapore', host_institution: 'Academic University', purpose: 'Collaboration', from_date: '2025-04-10', to_date: '2025-04-12' },
  specializations: { subject_area: 'Artificial Intelligence' },
  'positions-held': { position_title: 'Programme Coordinator', department_or_body: 'Department of Computing', from_date: '2024-03-01' },
};

test('MySQL integration covers onboarding, dossier modules, uploads, ownership, publishing and revocation', { skip: !testDatabase }, async () => {
  assert.match(config.database.database, /_test$/, 'Use a dedicated database ending in _test.');
  const server = createApp({ logger: false }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}/api`;
  const unique = randomBytes(6).toString('hex');
  const facultyIds = [];
  let departmentId;
  async function request(path, { method = 'GET', token, data, status = 200 } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (data !== undefined && !(data instanceof FormData)) headers['Content-Type'] = 'application/json';
    const body = data instanceof FormData ? data : data === undefined ? undefined : JSON.stringify(data);
    const response = await fetch(origin + path, { method, headers, body });
    assert.equal(response.status, status, response.status !== status ? `${method} ${path}: ${await response.clone().text()}` : '');
    if (status === 204) return;
    return response.headers.get('content-type')?.includes('application/json') ? response.json() : response.arrayBuffer();
  }
  async function onboard(admin, first_name) {
    const email = `${first_name.toLowerCase()}-${unique}@example.test`;
    const initial_password = temporary();
    const created = await request('/admin/faculty', { method: 'POST', token: admin, status: 201,
      data: { first_name, email, dept_id: departmentId, initial_password } });
    facultyIds.push(created.id);
    const session = await request('/auth/faculty/login', { method: 'POST', data: { email, password: initial_password } });
    assert.equal(session.user.is_first_login, true);
    await request('/faculty/profile', { token: session.token, status: 403 });
    const changed = await request('/auth/change-password', { method: 'PUT', token: session.token,
      data: { current_password: initial_password, new_password: temporary() } });
    assert.equal(changed.user.is_first_login, false);
    await request('/auth/me', { token: session.token, status: 401 });
    return { ...changed, email };
  }
  const form = (filename, content, type) => {
    const data = new FormData();
    data.append('file', new Blob([content], { type }), filename);
    return data;
  };
  try {
    const admin = (await request('/auth/admin/login', {
      method: 'POST', data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
    })).token;
    const added = await request('/admin/departments', { method: 'POST', token: admin, status: 201,
      data: { department_name: `Academic Dept ${unique}`, department_code: `TEST-${unique.toUpperCase()}` } });
    departmentId = added.id;
    const one = await onboard(admin, 'First');
    const two = await onboard(admin, 'Second');
    await request('/admin/faculty', { token: one.token, status: 403 });
    await request('/faculty/profile', { token: admin, status: 403 });
    await request('/unknown', { status: 404 });
    const directory = await request(`/admin/faculty?dept_id=${departmentId}&pageSize=1&sort=name&dir=asc`, { token: admin });
    assert.equal(directory.total, 2);
    assert.equal(directory.rows[0].first_name, 'First');
    assert.match(directory.rows[0].emp_code, /^GF\d{4}-\d{3,}$/);
    const assets = [];
    for (const key of Object.keys(modules)) {
      const path = `/faculty/${key}`;
      const created = await request(path, { token: one.token, method: 'POST', data: moduleData[key], status: 201 });
      assets.push([key, created.id]);
      const own = await request(path, { token: one.token });
      assert.equal(own.length, 1, key);
      assert.deepEqual(await request(path, { token: two.token }), []);
      await request(`${path}/${created.id}`, { token: two.token, method: 'PUT', data: moduleData[key], status: 404 });
      await request(`${path}/${created.id}`, { token: one.token, method: 'PUT', data: moduleData[key] });
    }
    const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: '#2563eb' } }).png().toBuffer();
    await request('/faculty/profile/photo', { token: one.token, method: 'POST', data: form('profile.png', png, 'image/png') });
    const pdf = '%PDF-1.7\n%%EOF';
    await request('/faculty/profile/resume', { token: one.token, method: 'POST', data: form('resume.pdf', pdf, 'application/pdf') });
    assert.equal((await request('/faculty/profile/resume', { token: one.token })).byteLength, pdf.length);
    const evidencePath = `/faculty/${assets[0][0]}/${assets[0][1]}/evidence`;
    const attachment = await request(evidencePath, { token: one.token, method: 'POST', data: form('certificate.pdf', pdf, 'application/pdf'), status: 201 });
    await request(`${evidencePath}/${attachment.id}`, { token: two.token, status: 404 });
    assert.equal((await request(`${evidencePath}/${attachment.id}`, { token: one.token })).byteLength, pdf.length);
    const secondPub = await request('/faculty/publications', { token: one.token, method: 'POST', status: 201, data: {
      title: 'Second article', authors: 'First Faculty; Second Faculty', p_type: 'Journal', journal_or_publisher: 'Research Journal', p_year: 2024,
    } });
    const publications = await request('/faculty/publications', { token: one.token });
    await request('/faculty/publications/bulk-delete', { token: two.token, method: 'POST', data: { ids: publications.map(record => record.id) }, status: 404 });
    await request('/faculty/webpages', { token: one.token, method: 'PUT', data: { google_scholar: 'https://scholar.google.com/', orcid_id: '0000-0000-0000-000X' } });
    const publicPath = `/public/profile/${one.user.id}`;
    await request(publicPath, { status: 404 });
    const profile = await request('/faculty/profile', { token: one.token, method: 'PUT',
      data: { mobile_1: '9876543210', doj: '2025-01-05', pan_no: 'FACULTY-PRIVATE', bank_account_no: '7770001', public_enabled: true } });
    assert.equal(Number(profile.profile_completion), 100);
    const publicCv = await request(publicPath);
    assert.equal(publicCv.profile.first_name, 'First');
    assert.equal(publicCv.modules.publications.length, 2);
    assert.equal('pan_no' in publicCv.profile, false);
    assert.equal('mobile_1' in publicCv.profile, false);
    assert.equal('bank_account_no' in publicCv.profile, false);
    assert.ok((await request(publicPath + '/photo')).byteLength > 0);
    await request('/faculty/profile', { token: one.token, method: 'PUT', data: { last_name: 'Updated' } });
    assert.equal((await request(publicPath)).profile.last_name, 'Updated');
    const report = await request(`/admin/reports?dept_id=${departmentId}`, { token: admin });
    assert.equal(report.faculty.length, 2);
    assert.equal(report.modules.publications.length, 2);
    await request('/faculty/publications/bulk-delete', { token: one.token, method: 'POST', data: { ids: publications.map(record => record.id) }, status: 204 });
    for (const [key, id] of assets.filter(([key]) => key !== 'publications')) {
      await request(`/faculty/${key}/${id}`, { token: one.token, method: 'DELETE', status: 204 });
    }
    assert.deepEqual(await request('/faculty/qualifications', { token: one.token }), []);
    await request(evidencePath, { token: one.token, status: 404 });
    const temp = temporary();
    await request(`/admin/faculty/${one.user.id}/reset-password`, { token: admin, method: 'PUT', data: { temporary_password: temp, send_email: false } });
    await request('/auth/me', { token: one.token, status: 401 });
    const reset = await request('/auth/faculty/login', { method: 'POST', data: { email: one.email, password: temp } });
    assert.equal(reset.user.is_first_login, true);
    await request(`/admin/faculty/${one.user.id}/status`, { token: admin, method: 'PUT', data: { is_active: false } });
    await request(publicPath, { status: 404 });
    await request('/auth/me', { token: reset.token, status: 401 });
  } finally {
    for (const id of facultyIds) await query('DELETE FROM guest_faculty WHERE id = ?', [id]);
    if (departmentId) await query('DELETE FROM departments WHERE id = ?', [departmentId]);
    await new Promise(resolve => server.close(resolve));
    await pool.end();
  }
});
