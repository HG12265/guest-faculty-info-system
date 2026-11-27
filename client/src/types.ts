export type Role = 'SUPER_ADMIN' | 'GUEST_FACULTY';
export type User = { id: number; email: string; name: string; role: Role; is_first_login: boolean };
export type Session = { token: string; user: User };
export type Department = { id: number; department_name: string; department_code: string; created_at: string };
export type Row = { id: number } & Record<string, string | number | boolean | null | undefined>;
export type Faculty = Row & {
  emp_code: string; first_name: string; last_name: string | null; email: string;
  department_name: string; department_code: string; dept_id: number; designation: string;
  is_active: number; is_first_login: number; public_enabled: number; has_photo: number; has_resume?: number;
  doj: string | null; registered_at: string | null; created_at: string; profile_completion: number | string;
};
export type Directory = { rows: Faculty[]; total: number; page: number; pageSize: number };
export type Analytics = {
  faculty_count: number; department_count: number; active_count: number | string;
  publication_count: number; grant_count: number; registered_count: number | string;
  departments: (Department & { faculty_count: number })[];
};
export type Dossier = { profile: Faculty; modules: Record<string, Row[]>; webpages: Record<string, string | null> };
export type Reports = { faculty: Faculty[]; modules: Record<string, Row[]> };
