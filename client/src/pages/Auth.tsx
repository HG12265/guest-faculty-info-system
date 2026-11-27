import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, BookOpen, FileBadge2, GraduationCap, Landmark, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react';
import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { loginSchema, passwordSchema } from '@gf-ims/shared';
import { api, ApiError, errorMessage, queryClient, logout, useUniversity } from '../hooks/api';
import { usePreferences, useSession } from '../store/session';
import { FormControl, PasswordField } from '../components/forms';
import { Brand, Button, ErrorPanel, Loading, Modal } from '../components/ui';
import type { Role, Session, User } from '../types';

export function homeFor(user: User) {
  if (user.role === 'SUPER_ADMIN') return '/admin/dashboard';
  return user.is_first_login ? '/auth/change-password' : '/faculty/profile';
}

export function RequireAuth({ role }: { role?: Role }) {
  const session = useSession(state => state.session);
  const userQuery = useQuery({
    queryKey: ['me', session?.token],
    queryFn: ({ signal }) => api<User>('/auth/me', { signal }),
    enabled: Boolean(session),
    staleTime: 0,
  });
  if (!session) return <Navigate replace to="/auth/login" />;
  if (userQuery.isPending) return <Loading text="Checking your session…" />;
  if (userQuery.isError) return <div className="auth-standalone"><ErrorPanel message={errorMessage(userQuery.error)} onRetry={() => void userQuery.refetch()} /></div>;
  const user = userQuery.data;
  if (role && (role !== user.role || user.is_first_login)) return <Navigate replace to={homeFor(user)} />;
  return <Outlet />;
}

function AcademicPanel() {
  const name = useUniversity();
  return <aside className="login-aside">
    <div className="login-grid-pattern" aria-hidden="true" />
    <div className="login-aside-top"><Brand /><span>{name}</span></div>
    <div className="login-aside-content">
      <div className="login-emblem"><Landmark size={38} strokeWidth={1.45} /></div>
      <h1>Guest Faculty<br />Academic Portal</h1>
      <p>Manage faculty appointments, academic records and research contributions in one secure workspace.</p>
      <div className="login-capabilities"><span><FileBadge2 size={18} /> Academic dossiers</span><span><BookOpen size={18} /> Research & publications</span></div>
    </div>
    <div className="login-aside-bottom"><ShieldCheck size={16} /> Institutional access</div>
  </aside>;
}

export function Login() {
  const session = useSession(state => state.session);
  const setSession = useSession(state => state.setSession);
  const { role, setRole } = usePreferences();
  const navigate = useNavigate();
  const [failure, setFailure] = useState<string>();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' },
  });
  if (session) return <Navigate replace to={homeFor(session.user)} />;
  const admin = role === 'SUPER_ADMIN';
  function selectRole(next: Role) {
    if (next === role || isSubmitting) return;
    setRole(next);
    setFailure(undefined);
    reset();
  }
  return <div className="login-layout">
    <AcademicPanel />
    <main className="login-main">
      <div className="login-form-wrap">
        <div className="login-mobile-brand"><Brand /></div>
        <div className="sign-in-icon"><LockKeyhole size={23} /></div>
        <h2>Sign in to GF-IMS</h2>
        <p>Use the official email linked to your guest faculty or administrator account.</p>
        <div className="role-switch" role="group" aria-label="Account type">
          <button className={!admin ? 'selected' : ''} type="button" aria-pressed={!admin} onClick={() => selectRole('GUEST_FACULTY')}><GraduationCap size={17} /> Guest Faculty</button>
          <button className={admin ? 'selected' : ''} type="button" aria-pressed={admin} onClick={() => selectRole('SUPER_ADMIN')}><ShieldCheck size={17} /> Super Admin</button>
        </div>
        <form className="login-form" noValidate onSubmit={handleSubmit(async values => {
          setFailure(undefined);
          try {
            const result = await api<Session>(`/auth/${admin ? 'admin' : 'faculty'}/login`, { method: 'POST', body: values, public: true });
            queryClient.clear();
            setSession(result);
            navigate(homeFor(result.user), { replace: true });
          } catch (error) { setFailure(errorMessage(error)); }
        })}>
          <FormControl label="Official email" required error={errors.email?.message}>{(id, description) =>
            <input id={id} {...register('email')} type="email" placeholder="name@university.edu" autoComplete="username"
              aria-invalid={Boolean(errors.email)} aria-describedby={description} />}
          </FormControl>
          <PasswordField label="Password" registration={register('password')} error={errors.password?.message} />
          {failure && <ErrorPanel message={failure} />}
          <Button type="submit" tone="primary" className="login-submit" busy={isSubmitting}>Sign in {!isSubmitting && <ArrowRight size={17} />}</Button>
        </form>
        <div className="login-help"><UserRound size={16} /><span>Need access or a password reset? Contact your university administrator.</span></div>
      </div>
      <footer className="login-footer">Guest Faculty Information & Academic Dossier Management System</footer>
    </main>
  </div>;
}

const changeSchema = z.object({
  current_password: z.string().min(1, 'Enter your current password.'),
  new_password: passwordSchema,
  confirm: z.string(),
}).refine(values => values.new_password === values.confirm, { path: ['confirm'], message: 'The passwords must match.' });

export function ChangePassword({ forced = false, onSuccess, onCancel }: { forced?: boolean; onSuccess?: () => void; onCancel?: () => void }) {
  const navigate = useNavigate();
  const [failure, setFailure] = useState<string>();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(changeSchema) });
  return <form noValidate onSubmit={handleSubmit(async ({ current_password, new_password }) => {
    setFailure(undefined);
    try {
      const result = await api<Session>('/auth/change-password', { method: 'PUT', body: { current_password, new_password } });
      queryClient.clear();
      useSession.getState().setSession(result);
      if (forced) navigate(homeFor(result.user), { replace: true });
      else onSuccess?.();
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        for (const field of ['current_password', 'new_password'] as const) {
          if (error.fields[field]) setError(field, { message: error.fields[field] });
        }
      }
      setFailure(errorMessage(error));
    }
  })}>
    <div className="stack-fields">
      <PasswordField label={forced ? 'Temporary password' : 'Current password'} registration={register('current_password')} error={errors.current_password?.message} />
      <PasswordField label="New password" registration={register('new_password')} error={errors.new_password?.message} autoComplete="new-password" />
      <PasswordField label="Confirm new password" registration={register('confirm')} error={errors.confirm?.message} autoComplete="new-password" />
      {failure && <ErrorPanel message={failure} />}
    </div>
    <div className="modal-footer">{forced ? <Button onClick={logout}>Sign out</Button> : <Button onClick={onCancel}>Cancel</Button>}
      <Button type="submit" tone="primary" busy={isSubmitting}>Change password</Button>
    </div>
  </form>;
}

export function FirstLogin() {
  const user = useSession(state => state.session?.user);
  if (!user || !user.is_first_login) return <Navigate replace to={user ? homeFor(user) : '/auth/login'} />;
  return <div className="first-login"><Brand />
    <Modal open onOpenChange={() => undefined} locked title="Set your permanent password"
      description="Change your temporary password before opening your academic dossier. Use at least 6 characters.">
      <ChangePassword forced />
    </Modal>
  </div>;
}
