import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowDownToLine, Camera, CircleHelp, ExternalLink, Globe, KeyRound, Link2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { makeSchema, profileFields, webpageFields } from '@gf-ims/shared';
import { api, downloadFile, errorMessage, fileBody, queryClient } from '../hooks/api';
import { fullName } from '../hooks/exports';
import { useSession } from '../store/session';
import { Avatar, Badge, Button, ErrorPanel, Loading, Modal } from '../components/ui';
import { RecordForm } from '../components/forms';
import { PageHeading } from '../components/layout';
import { ChangePassword } from './Auth';
import type { Faculty as FacultyProfile } from '../types';

const webpagesSchema = makeSchema(webpageFields);
const profileGroups = [
  { title: 'Personal information', detail: 'Your individual details and appointment dates.', keys: ['first_name', 'last_name', 'dob', 'doj', 'gender', 'blood_group'] },
  { title: 'Contact information', detail: 'Your contact details and addresses are available within your account.', keys: ['mobile_1', 'mobile_2', 'personal_email', 'address_present', 'address_permanent'] },
  { title: 'Payroll information', detail: 'PAN and banking details are private.', keys: ['pan_no', 'bank_account_no', 'bank_name', 'ifsc_code'] },
].map(({ keys, ...group }) => ({ ...group, fields: keys.map(key => profileFields.find(field => field.key === key)!) }));
const editFields = profileFields.filter(field => field.key !== 'public_enabled');
const editSchema = makeSchema(editFields);

export function Profile() {
  const [password, setPassword] = useState(false);
  const photo = useRef<HTMLInputElement>(null);
  const resume = useRef<HTMLInputElement>(null);
  const state = useQuery({ queryKey: ['profile'], queryFn: ({ signal }) => api<FacultyProfile>('/faculty/profile', { signal }) });
  const upload = useMutation({
    mutationFn: ({ kind, file }: { kind: 'photo' | 'resume'; file: File }) =>
      api<FacultyProfile>(`/faculty/profile/${kind}`, { method: 'POST', body: fileBody(file) }),
    onSuccess: async (result, { kind }) => {
      queryClient.setQueryData(['profile'], result);
      if (kind === 'photo') await queryClient.invalidateQueries({ queryKey: ['asset', '/faculty/profile/photo'] });
      toast.success(kind === 'photo' ? 'Profile photo updated' : 'Academic résumé uploaded');
    },
    onError: error => toast.error(errorMessage(error)),
  });
  const publish = useMutation({
    mutationFn: (enabled: boolean) => api<FacultyProfile>('/faculty/profile', { method: 'PUT', body: { public_enabled: enabled } }),
    onSuccess: result => { queryClient.setQueryData(['profile'], result); toast.success(result.public_enabled ? 'Public profile published' : 'Public profile hidden'); },
    onError: error => toast.error(errorMessage(error)),
  });
  if (state.isPending) return <Loading text="Loading your dossier…" />;
  if (state.isError) return <ErrorPanel message={errorMessage(state.error)} onRetry={() => void state.refetch()} />;
  const profile = state.data;
  const name = fullName(profile);
  const url = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/guest-faculty/profile?id=${profile.id}`;
  async function save(values: Record<string, unknown>) {
    const updated = await api<FacultyProfile>('/faculty/profile', { method: 'PUT', body: values });
    queryClient.setQueryData(['profile'], updated);
    const session = useSession.getState().session;
    if (session) useSession.getState().setSession({ ...session, user: { ...session.user, name: fullName(updated) } });
    toast.success('Personal profile saved');
  }
  return <>
    <PageHeading title="Personal Profile" subtitle="Update your information and manage access to your academic CV."
      action={<Button onClick={() => setPassword(true)}><KeyRound size={17} /> Change password</Button>} />
    <div className="profile-grid">
      <section className="card profile-summary">
        <div className="profile-identity"><Avatar name={name} path={profile.has_photo ? '/faculty/profile/photo' : undefined} authenticated size="large" />
          <div><h2>{name}</h2><p>{profile.designation} · {profile.department_name}</p><span className="identity-email">{profile.email}</span></div>
          <Badge tone="blue">{profile.emp_code}</Badge>
        </div>
        <div className="profile-files">
          <input ref={photo} type="file" accept=".jpg,.jpeg,.png,.webp" hidden onChange={event => {
            const file = event.target.files?.[0]; event.target.value = ''; if (file) upload.mutate({ kind: 'photo', file });
          }} />
          <input ref={resume} type="file" accept=".pdf" hidden onChange={event => {
            const file = event.target.files?.[0]; event.target.value = ''; if (file) upload.mutate({ kind: 'resume', file });
          }} />
          <Button onClick={() => photo.current?.click()} busy={upload.isPending && upload.variables?.kind === 'photo'} disabled={upload.isPending}>
            <Camera size={16} /> {profile.has_photo ? 'Replace photo' : 'Upload photo'}
          </Button>
          <Button onClick={() => resume.current?.click()} busy={upload.isPending && upload.variables?.kind === 'resume'} disabled={upload.isPending}>
            <Upload size={16} /> {profile.has_resume ? 'Replace résumé' : 'Upload résumé'}
          </Button>
          {Boolean(profile.has_resume) && <Button tone="ghost" onClick={() => void downloadFile('/faculty/profile/resume', 'academic-resume.pdf').catch(error => toast.error(errorMessage(error)))}>
            <ArrowDownToLine size={16} /> Download résumé
          </Button>}
        </div>
      </section>
      <section className="card dossier-progress"><div className="section-heading"><h2>Dossier completion</h2><CircleHelp size={17} aria-hidden="true" /></div>
        <strong className="progress-figure">{profile.profile_completion}%</strong>
        <div className="track" role="progressbar" aria-label="Dossier completion" aria-valuenow={Number(profile.profile_completion)}><div style={{ width: `${profile.profile_completion}%` }} /></div>
        <p>Complete your mobile number, joining date, photo, résumé, a qualification and a research interest.</p>
      </section>
    </div>
    <section className="card public-settings">
      <span className="metric-icon metric-blue"><Globe size={21} /></span>
      <div><h2>Public academic CV</h2><p>Publish your academic record so anyone with the link can view and print it.</p></div>
      <div className="public-controls">{Boolean(profile.public_enabled) &&
        <Link className="btn btn-default" to={url} target="_blank" rel="noreferrer">Open public CV <ExternalLink size={15} /></Link>}
        <Button tone={profile.public_enabled ? 'default' : 'primary'} onClick={() => publish.mutate(!profile.public_enabled)} busy={publish.isPending}>
          {profile.public_enabled ? 'Unpublish CV' : 'Publish CV'}
        </Button>
      </div>
    </section>
    <section className="card profile-form"><RecordForm fields={editFields} schema={editSchema} groups={profileGroups} record={profile} onSave={save} action="Save profile" /></section>
    {password && <Modal open title="Change password" description="Use at least 6 characters for your new password."
      onOpenChange={open => { if (!open) setPassword(false); }}>
      <ChangePassword onCancel={() => setPassword(false)} onSuccess={() => { setPassword(false); toast.success('Password updated'); }} />
    </Modal>}
  </>;
}

export function AcademicWebpages() {
  const state = useQuery({ queryKey: ['webpages'], queryFn: ({ signal }) => api<Record<string, unknown>>('/faculty/webpages', { signal }) });
  return <>
    <PageHeading title="Academic Webpages" subtitle="Link your scholarly profiles and research identifiers to your dossier." />
    <section className="card profile-form compact-form">
      <div className="section-heading webpage-heading"><span className="metric-icon metric-blue"><Link2 size={21} /></span><div>
        <h2>Academic profiles and identifiers</h2><p>Add the links or identifiers you want included in your CV.</p></div></div>
      {state.isPending ? <Loading text="Loading academic links…" /> : state.isError ? <ErrorPanel message={errorMessage(state.error)} onRetry={() => void state.refetch()} />
        : <RecordForm fields={webpageFields} schema={webpagesSchema} record={state.data} action="Save academic links" onSave={async values => {
          const result = await api<Record<string, unknown>>('/faculty/webpages', { method: 'PUT', body: values });
          queryClient.setQueryData(['webpages'], result);
          toast.success('Academic links saved');
        }} />}
    </section>
  </>;
}
