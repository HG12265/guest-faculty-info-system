import type { z } from 'zod';
export type Field = {
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'email' | 'url' | 'date' | 'integer' | 'decimal' | 'select' | 'boolean';
  required?: boolean;
  max?: number;
  min?: number;
  scale?: number;
  options?: string[];
  defaultValue?: string | number | boolean;
};
export type Module = { table: string; label: string; singular: string; description: string; columns: string[]; fields: Field[]; ranges: {start: string; end: string}[] };
export const modules: Record<string, Module>;
export const webpageFields: Field[];
export const profileFields: Field[];
export function makeSchema(fields: Field[], ranges?: Module['ranges']): z.ZodType<Record<string, unknown>, Record<string, unknown>>;
export const moduleSchemas: Record<string, ReturnType<typeof makeSchema>>;
export const passwordSchema: z.ZodType<string, string>;
export const loginSchema: z.ZodType<{email: string; password: string}, {email: string; password: string}>;
export const facultyCreateSchema: z.ZodType<{first_name: string; last_name?: string; email: string; dept_id: number; designation: string; initial_password: string},
  {first_name: string; last_name?: string; email: string; dept_id: string; designation: string; initial_password: string}>;
export const departmentSchema: z.ZodType<{department_name: string; department_code: string},
  {department_name: string; department_code: string}>;
