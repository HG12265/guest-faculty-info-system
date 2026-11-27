import { z } from 'zod';

const text = (key, label, max, required = false, kind = 'text') => ({ key, label, max, required, kind });
const area = (key, label, required = false) => text(key, label, 4000, required, 'textarea');
const link = (key, label) => text(key, label, 2048, false, 'url');
const select = (key, label, options, required = true, defaultValue) => ({ key, label, options, required, kind: 'select', defaultValue });
const integer = (key, label, required = false, min = 1, max = 2147483647) => ({ key, label, required, min, max, kind: 'integer' });
const year = (key, label, required = false) => integer(key, label, required, 1800, 2100);
const date = (key, label, required = false) => ({ key, label, required, kind: 'date' });
const decimal = (key, label, max, scale = 2) => ({ key, label, max, scale, kind: 'decimal' });
const flag = (key, label) => ({ key, label, kind: 'boolean', defaultValue: false });
const levels = ['National', 'International'];
const span = (start, end) => ({ start, end });
const module = (table, label, singular, description, columns, fields, ranges = []) => ({ table, label, singular, description, columns, fields, ranges });

export const modules = {
  qualifications: module('guest_qualifications', 'Qualifications', 'qualification', 'Degrees, eligibility tests and other academic credentials.', ['qualification', 'institute', 'year_upto'], [
    text('qualification', 'Qualification', 100, true), text('institute', 'Institution', 200, true),
    year('year_from', 'Start year'), year('year_upto', 'Completion year', true),
    text('percentage_or_cgpa', 'Percentage or CGPA', 20), text('class_division', 'Class or division', 50),
    { ...integer('arrange_order', 'Display order', false, 1, 9999), defaultValue: 1 },
  ], [span('year_from', 'year_upto')]),
  experiences: module('guest_experiences', 'Experience', 'experience', 'Teaching, research and industry appointments.', ['institution', 'role', 'exp_type', 'from_date'], [
    text('institution', 'Institution', 200, true), text('role', 'Role', 100, true),
    select('exp_type', 'Experience type', ['Teaching', 'Research', 'Industry']), date('from_date', 'Start date', true),
    date('to_date', 'End date'), flag('is_current', 'I currently work in this role'),
  ], [span('from_date', 'to_date')]),
  publications: module('guest_publications', 'Publications', 'publication', 'Journal articles, conference papers, books and chapters.', ['title', 'p_type', 'p_year', 'indexing'], [
    area('title', 'Publication title', true), area('journal_or_publisher', 'Journal or publisher', true),
    select('p_type', 'Publication type', ['Journal', 'Conference', 'Book Chapter', 'Book']),
    select('p_level', 'Level', levels, false, 'International'), area('authors', 'Authors', true),
    select('author_order', 'Author role', ['First Author', 'Corresponding Author', 'Co-Author'], false),
    year('p_year', 'Publication year', true), integer('volume', 'Volume'), integer('issue', 'Issue'),
    integer('page_from', 'First page', false, 0), integer('page_to', 'Last page', false, 0),
    decimal('impact_factor', 'Impact factor', 999.999, 3), text('indexing', 'Indexing', 100),
    text('doi', 'DOI', 200), link('webpage', 'Publication URL'),
  ], [span('page_from', 'page_to')]),
  projects: module('guest_projects', 'Research Grants & Projects', 'research project', 'Sponsored projects, funding and grant milestones.', ['project_title', 'funding_agency', 'sanctioned_amount', 'status'], [
    area('project_title', 'Project title', true), text('funding_agency', 'Funding agency', 150, true),
    select('role', 'Project role', ['PI', 'Co-PI']), decimal('sanctioned_amount', 'Sanctioned amount (INR)', 9999999999.99),
    date('sanction_date', 'Sanction date'), date('duration_from', 'Start date'), date('duration_to', 'End date'),
    select('status', 'Status', ['Ongoing', 'Completed'], false, 'Ongoing'),
  ], [span('duration_from', 'duration_to')]),
  patents: module('guest_patents', 'Patents', 'patent', 'Filed, published and granted patents.', ['title', 'patent_number', 'country', 'status'], [
    area('title', 'Patent title', true), text('patent_number', 'Patent number', 50, true),
    { ...text('country', 'Country', 50), defaultValue: 'India' }, date('filing_date', 'Filing date'),
    select('status', 'Status', ['Filed', 'Published', 'Granted']),
  ]),
  copyrights: module('guest_copyrights', 'Copyrights', 'copyright', 'Registration records for protected academic works.', ['title', 'reg_number', 'category', 'status'], [
    area('title', 'Title', true), text('reg_number', 'Registration number', 100, true), date('reg_date', 'Registration date', true),
    select('category', 'Category', ['Software', 'Literary', 'Artistic', 'Other']),
    select('status', 'Status', ['Filed', 'Published', 'Registered', 'Granted', 'Pending']),
  ]),
  'phd-produced': module('guest_phd_produced', 'PhD Guidance', 'PhD guidance record', 'Doctoral scholars, theses and supervision outcomes.', ['scholar_name', 'thesis_title', 'university', 'status'], [
    text('scholar_name', 'Scholar name', 150, true), area('thesis_title', 'Thesis title', true),
    text('university', 'University', 200, true), year('reg_year', 'Registration year', true), year('awarded_year', 'Award year'),
    select('role', 'Supervision role', ['Supervisor', 'Joint Supervisor']),
    select('status', 'Status', ['Ongoing', 'Submitted', 'Awarded']),
  ], [span('reg_year', 'awarded_year')]),
  awards: module('guest_awards', 'Awards & Honours', 'award', 'Academic distinctions and professional recognition.', ['award_title', 'awarding_body', 'award_date', 'level'], [
    area('award_title', 'Award title', true), text('awarding_body', 'Awarding body', 200, true),
    date('award_date', 'Award date', true), select('level', 'Level', [...levels, 'State', 'University', 'Institution']),
  ]),
  seminars: module('guest_seminars', 'Seminars & Conferences', 'event', 'Seminars, workshops, conferences and faculty development programmes organized.', ['title', 'event_type', 'start_date', 'level'], [
    select('event_type', 'Event type', ['Seminar', 'Workshop', 'Conference', 'FDP']),
    area('title', 'Event title', true), select('role', 'Role', ['Coordinator', 'Convenor', 'Member', 'Organizer']),
    date('start_date', 'Start date', true), date('end_date', 'End date', true),
    select('level', 'Level', levels), decimal('funding_support', 'Funding support (INR)', 99999999.99),
  ], [span('start_date', 'end_date')]),
  lectures: module('guest_lectures', 'Invited Talks', 'invited talk', 'Keynotes, invited lectures and resource-person sessions.', ['topic', 'host_institution', 'lecture_date', 'mode'], [
    area('topic', 'Lecture topic', true), text('event_title', 'Event title', 200, true),
    select('lecture_type', 'Lecture type', ['Keynote Address', 'Invited Talk', 'Resource Person']),
    text('host_institution', 'Host institution', 200, true), date('lecture_date', 'Lecture date', true),
    select('mode', 'Mode', ['Offline', 'Online', 'Hybrid'], false, 'Offline'),
  ]),
  'foreign-visits': module('guest_foreign_visits', 'Foreign Visits', 'foreign visit', 'International academic visits and collaborations.', ['country', 'host_institution', 'purpose', 'from_date'], [
    text('country', 'Country', 100, true), text('host_institution', 'Host institution', 200, true),
    area('purpose', 'Purpose', true), date('from_date', 'Start date', true), date('to_date', 'End date', true),
    text('sponsoring_agency', 'Sponsoring agency', 150),
  ], [span('from_date', 'to_date')]),
  specializations: module('guest_specializations', 'Research Interests', 'specialization', 'Areas of academic expertise and research interests.', ['subject_area'], [
    text('subject_area', 'Subject area', 100, true),
  ]),
  'positions-held': module('guest_positions_held', 'Positions Held', 'position', 'Academic, committee and professional appointments.', ['position_title', 'department_or_body', 'from_date', 'to_date'], [
    text('position_title', 'Position title', 150, true), text('department_or_body', 'Department or body', 150, true),
    date('from_date', 'Start date', true), date('to_date', 'End date'), area('responsibilities', 'Responsibilities'),
  ], [span('from_date', 'to_date')]),
};

export const webpageFields = [
  link('google_scholar', 'Google Scholar URL'), text('scopus_id', 'Scopus Author ID or URL', 2048),
  text('vidwan_id', 'Vidwan ID or URL', 2048), text('orcid_id', 'ORCID iD or URL', 50),
  link('personal_website', 'Personal website URL'),
];

export const profileFields = [
  text('first_name', 'First name', 60, true), text('last_name', 'Last name', 60),
  date('dob', 'Date of birth'), date('doj', 'Joining date'),
  select('gender', 'Gender', ['Female', 'Male', 'Other'], false),
  select('blood_group', 'Blood group', ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'], false),
  text('mobile_1', 'Primary mobile', 15), text('mobile_2', 'Alternate mobile', 15),
  text('personal_email', 'Personal email', 100, false, 'email'), flag('public_enabled', 'Publish my academic CV'),
  area('address_present', 'Present address'), area('address_permanent', 'Permanent address'),
  text('pan_no', 'PAN', 20), text('bank_account_no', 'Bank account number', 40),
  text('bank_name', 'Bank name', 100), text('ifsc_code', 'IFSC code', 20),
];

function fieldSchema(field) {
  let schema;
  switch (field.kind) {
    case 'boolean':
      return z.preprocess(value => value === 1 ? true : value === 0 ? false : value, z.boolean()).default(false);
    case 'select':
      schema = z.enum(field.options, { error: 'Select one of the listed options.' });
      break;
    case 'date':
      schema = z.iso.date({ error: 'Enter a valid date.' });
      break;
    case 'integer':
    case 'decimal':
      schema = z.preprocess(value => typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : value,
        (field.kind === 'integer' ? z.number().int() : z.number().refine(value => Number(value.toFixed(field.scale)) === value,
          { message: `Use up to ${field.scale} decimal places.` })).pipe(z.number().min(field.min ?? 0).max(field.max)));
      break;
    default:
      schema = z.string().trim().min(1, { error: 'This field is required.' }).max(field.max);
      if (field.kind === 'email') schema = schema.pipe(z.email({ error: 'Enter a valid email address.' }));
      if (field.kind === 'url') schema = schema.pipe(z.url({ protocol: /^https?$/, error: 'Enter an http or https URL.' }));
  }

  return z.preprocess(value => {
    if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) {
      return field.defaultValue ?? (field.required ? undefined : null);
    }
    return value;
  }, field.required ? schema : schema.nullable());
}

export function makeSchema(fields, ranges = []) {
  const schema = z.strictObject(Object.fromEntries(fields.map(field => [field.key, fieldSchema(field)])));
  if (!ranges.length) return schema;
  return schema.superRefine((values, ctx) => {
    for (const { start, end } of ranges) {
      if (values[start] != null && values[end] != null && values[end] < values[start]) {
        const field = fields.find(item => item.key === start);
        ctx.addIssue({ code: 'custom', path: [end], message: `Must be on or after ${field.label.toLowerCase()}.` });
      }
    }
  });
}

export const moduleSchemas = Object.fromEntries(Object.entries(modules).map(([key, value]) => [
  key, makeSchema(value.fields, value.ranges).superRefine((data, ctx) => {
    if (key === 'experiences' && data.is_current && data.to_date) {
      ctx.addIssue({ code: 'custom', path: ['to_date'], message: 'Remove the end date for a current role.' });
    }
    if (key === 'phd-produced' && data.status === 'Awarded' && data.awarded_year == null) {
      ctx.addIssue({ code: 'custom', path: ['awarded_year'], message: 'Enter the year the degree was awarded.' });
    }
  }),
]));

export const passwordSchema = z.string().min(6, { error: 'Use at least 6 characters.' }).refine(
  value => new TextEncoder().encode(value).length <= 72, { message: 'Use at most 72 UTF-8 bytes.' },
);

export const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(100)),
  password: z.string().min(1).max(72).refine(value => new TextEncoder().encode(value).length <= 72),
});

export const facultyCreateSchema = z.strictObject({
  first_name: z.string().trim().min(1).max(60),
  last_name: z.string().trim().max(60).optional(),
  email: loginSchema.shape.email,
  dept_id: z.coerce.number().int().positive(),
  designation: z.string().trim().min(1).max(100).default('Guest Lecturer'),
  initial_password: passwordSchema,
});

export const departmentSchema = z.strictObject({
  department_name: z.string().trim().min(1).max(150),
  department_code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,20}$/, { error: 'Use 1–20 letters, digits or hyphens.' }),
});
