import { useId, useState, type ReactNode } from 'react';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import type { z } from 'zod';
import type { Field } from '@gf-ims/shared';
import { ApiError, errorMessage } from '../hooks/api';
import { Button, ErrorPanel } from './ui';

export function FormControl({ label, error, required, children, className = '' }: {
  label: string; error?: string; required?: boolean; className?: string; children: (id: string, describedBy?: string) => ReactNode;
}) {
  const id = useId();
  return <div className={`form-field ${className}`}>
    <label htmlFor={id}>{label}{required && <span className="required-mark"> *</span>}</label>
    {children(id, error ? `${id}-error` : undefined)}
    {error && <span className="field-error" id={`${id}-error`}>{error}</span>}
  </div>;
}

export function PasswordField({ label, registration, error, autoComplete = 'current-password' }: {
  label: string; registration: UseFormRegisterReturn; error?: string; autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  return <FormControl label={label} error={error} required>{(id, description) => <div className="password-field">
    <input id={id} {...registration} aria-invalid={Boolean(error)} aria-describedby={description}
      type={visible ? 'text' : 'password'} autoComplete={autoComplete} />
    <button type="button" className="icon-btn password-eye" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  </div>}</FormControl>;
}

export function FieldInput({ field, registration, error }: { field: Field; registration: UseFormRegisterReturn; error?: string }) {
  const id = useId();
  if (field.kind === 'boolean') return <div className="checkbox-field">
    <input id={id} type="checkbox" {...registration} /><label htmlFor={id}>{field.label}</label>
  </div>;
  return <FormControl label={field.label} error={error} required={field.required} className={field.kind === 'textarea' ? 'field-wide' : ''}>
    {(inputId, description) => {
      const common = { id: inputId, ...registration, 'aria-invalid': Boolean(error), 'aria-describedby': description };
      if (field.kind === 'textarea') return <textarea {...common} rows={3} maxLength={field.max} />;
      if (field.kind === 'select') return <select {...common}><option value="">Select {field.label.toLowerCase()}</option>
        {field.options?.map(option => <option key={option}>{option}</option>)}</select>;
      const numeric = field.kind === 'integer' || field.kind === 'decimal';
      return <input {...common} maxLength={numeric ? undefined : field.max} min={field.min ?? (numeric ? 0 : undefined)}
        max={numeric ? field.max : undefined} step={field.kind === 'decimal' ? 1 / (10 ** (field.scale ?? 2)) : undefined}
        type={numeric ? 'number' : field.kind} />;
    }}
  </FormControl>;
}

export function RecordForm({ fields, schema, record, onSave, onCancel, action = 'Save', footer, groups }: {
  fields: Field[]; schema: z.ZodType<Record<string, unknown>, Record<string, unknown>>;
  record?: Record<string, unknown>; onSave: (values: Record<string, unknown>) => Promise<unknown>;
  onCancel?: () => void; action?: string; footer?: ReactNode;
  groups?: { title: string; detail?: string; fields: Field[] }[];
}) {
  const [failure, setFailure] = useState<string>();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(fields.map(field => {
      const value = record?.[field.key] ?? field.defaultValue ?? '';
      return [field.key, field.kind === 'boolean' ? Boolean(value) : value];
    })),
  });
  const input = (field: Field) => <FieldInput key={field.key} field={field} registration={register(field.key)} error={errors[field.key]?.message} />;
  return <form noValidate onSubmit={handleSubmit(async values => {
    setFailure(undefined);
    try {
      await onSave(values);
      if (groups) reset(Object.fromEntries(fields.map(field => [field.key, values[field.key] ?? ''])));
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        Object.entries(error.fields).forEach(([key, message]) => setError(key, { message }));
      }
      setFailure(errorMessage(error));
    }
  })}>
    {groups ? groups.map(group => <section className="form-section" key={group.title}>
      <div className="form-section-heading"><h2>{group.title}</h2>{group.detail && <p>{group.detail}</p>}</div>
      <div className="form-grid">{group.fields.map(input)}</div>
    </section>) : <div className="form-grid">{fields.map(input)}</div>}
    {failure && <div className="form-error"><ErrorPanel message={failure} /></div>}
    <div className="modal-footer">
      {footer}
      {onCancel && <Button onClick={onCancel} disabled={isSubmitting}>Cancel</Button>}
      <Button type="submit" tone="primary" busy={isSubmitting} disabled={Boolean(groups) && !isDirty}>{action}</Button>
    </div>
  </form>;
}
