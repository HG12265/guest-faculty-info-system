import { useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, ExternalLink, FileText, Landmark, Mail, Printer, ShieldCheck } from 'lucide-react';
import { useReactToPrint } from 'react-to-print';
import { modules, webpageFields, type Module } from '@gf-ims/shared';
import { api, errorMessage, useUniversity } from '../hooks/api';
import { formattedValue, fullName } from '../hooks/exports';
import { Avatar, Badge, Brand, Button, Empty, ErrorPanel, Loading } from '../components/ui';
import { moduleIcons, PageHeading } from '../components/layout';
import { useSession } from '../store/session';
import type { Dossier, Row } from '../types';

const sections = ['qualifications', 'experiences', 'specializations', 'positions-held', 'publications', 'projects', 'patents', 'copyrights',
  'phd-produced', 'awards', 'seminars', 'lectures', 'foreign-visits'];
const tabs = [
  ['overview', 'Full CV'], ['publications', 'Publications'], ['qualifications', 'Qualifications'], ['projects', 'Grants'], ['awards', 'Awards'],
] as const;

function safeUrl(value: string) {
  if (!/^https?:\/\//i.test(value)) return undefined;
  try { return new URL(value).href; } catch { return undefined; }
}

function academicUrl(key: string, value: string) {
  const direct = safeUrl(value);
  if (direct) return direct;
  if (key === 'scopus_id' && /^\d+$/.test(value)) return `https://www.scopus.com/authid/detail.uri?authorId=${value}`;
  if (key === 'vidwan_id' && /^\d+$/.test(value)) return `https://vidwan.inflibnet.ac.in/profile/${value}`;
  if (key === 'orcid_id' && /^\d{4}-\d{4}-\d{4}-[\dX]{4}$/i.test(value)) return `https://orcid.org/${value}`;
  return undefined;
}

function SectionRecord({ module, row }: { module: Module; row: Row }) {
  const primary = module.fields.find(field => field.key === module.columns[0])!;
  const fields = module.fields.filter(field => field.key !== primary.key && field.key !== 'arrange_order'
    && row[field.key] !== undefined && row[field.key] !== null && row[field.key] !== '' && (field.kind !== 'boolean' || Boolean(row[field.key])));
  return <article className="cv-record"><h3>{formattedValue(primary, row[primary.key])}</h3>
    {fields.length > 0 && <dl>{fields.map(field => {
      const text = formattedValue(field, row[field.key]);
      const doi = text.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '');
      const href = field.kind === 'url' ? safeUrl(text) : field.key === 'doi' && /^10\.\d{4,9}\/\S+$/i.test(doi) ? `https://doi.org/${encodeURI(doi)}` : undefined;
      return <div key={field.key}><dt>{field.label}</dt><dd>{href ? <a target="_blank" rel="noreferrer" href={href}>{text}</a> : text}</dd></div>;
    })}</dl>}
  </article>;
}

type View = 'public' | 'admin' | 'owner';

function CVContent({ data, university, tab, view }: { data: Dossier; university: string; tab: string; view: View }) {
  const profile = data.profile;
  const name = fullName(profile);
  const list = tab === 'overview' ? sections.filter(key => data.modules[key]?.length) : [tab];
  const links = webpageFields.filter(field => data.webpages[field.key]);
  const photoPath = profile.has_photo ? (view === 'owner' ? '/faculty/profile/photo'
    : `/${view === 'admin' ? 'admin/faculty' : 'public/profile'}/${profile.id}/photo`) : undefined;
  return <div className="cv-content">
    <section className="cv-hero">
      <div className="cv-institution"><Landmark size={19} /> {university}</div>
      <div className="cv-identity"><Avatar name={name} path={photoPath} authenticated={view !== 'public'} size="large" />
        <div><h1>{name}</h1><p>{profile.designation} · {profile.department_name}</p>
          <a href={`mailto:${profile.email}`}><Mail size={15} /> {profile.email}</a>
        </div>
        <Badge tone="blue"><ShieldCheck size={13} /> University account</Badge>
      </div>
    </section>
    <div className="cv-body">
      {!list.length && !links.length && <Empty title="Academic CV in progress" message="Academic records will appear here as they are added to the dossier." />}
      {list.map(key => {
        const module = modules[key];
        const Icon = moduleIcons[key as keyof typeof moduleIcons] ?? FileText;
        const records = data.modules[key] ?? [];
        return <section className="cv-section" key={key}>
          <div className="cv-section-heading"><span className="metric-icon metric-blue"><Icon size={19} /></span><h2>{module.label}</h2><span className="cv-count">{records.length}</span></div>
          {records.length ? records.map(row => <SectionRecord key={row.id} module={module} row={row} />) : <p className="empty-copy">No {module.label.toLowerCase()} listed.</p>}
        </section>;
      })}
      {tab === 'overview' && links.length > 0 && <section className="cv-section"><div className="cv-section-heading"><span className="metric-icon metric-blue"><ExternalLink size={19} /></span><h2>Academic profiles</h2></div>
        <div className="cv-links">{links.map(field => {
          const value = data.webpages[field.key]!;
          const href = academicUrl(field.key, value);
          return <div key={field.key}><strong>{field.label}</strong>{href ? <a href={href} rel="noreferrer" target="_blank">{value} <ExternalLink size={13} /></a> : <span>{value}</span>}</div>;
        })}</div>
      </section>}
    </div>
  </div>;
}

export function PublicProfile({ view = 'public' }: { view?: View }) {
  const [params] = useSearchParams();
  const route = useParams();
  const ownId = useSession(state => state.session?.user.id);
  const id = view === 'admin' ? route.id : view === 'owner' ? String(ownId ?? '') : params.get('id');
  const valid = Boolean(id && /^\d{1,10}$/.test(id) && Number(id) > 0 && Number(id) <= 2147483647);
  const university = useUniversity();
  const [tab, setTab] = useState('overview');
  const state = useQuery({
    queryKey: ['cv', view, id],
    queryFn: ({ signal }) => api<Dossier>(view === 'owner' ? '/faculty/profile/dossier'
      : view === 'admin' ? `/admin/faculty/${id}/profile` : `/public/profile/${id}`, { signal, public: view === 'public' }),
    enabled: valid,
    staleTime: 0,
  });
  const printRef = useRef<HTMLDivElement>(null);
  const print = useReactToPrint({
    contentRef: printRef, documentTitle: state.data ? `${fullName(state.data.profile)} - Academic CV` : 'Academic CV',
    pageStyle: '@page { size: A4; margin: 15mm; }',
  });
  const stateContent = !valid ? <Empty title="Faculty profile unavailable" message="Check the academic profile link and try again." />
    : state.isPending ? <Loading text="Loading academic CV…" />
    : state.isError ? <ErrorPanel message={errorMessage(state.error)} onRetry={() => void state.refetch()} />
    : <><div className="cv-tabs no-print" role="group" aria-label="Academic CV sections">
      {tabs.map(([key, label]) => <button className={key === tab ? 'selected' : ''} type="button" key={key} onClick={() => setTab(key)} aria-pressed={key === tab}>{label}</button>)}
    </div>
      <CVContent data={state.data} university={university} tab={tab} view={view} />
      <div className="print-source"><div className="print-cv" ref={printRef}><CVContent data={state.data} university={university} tab="overview" view={view} /></div></div>
    </>;
  const action = state.data && <Button tone={view === 'admin' ? 'default' : 'primary'} onClick={() => print()}><Printer size={17} /> Print / Save as PDF</Button>;
  if (view === 'admin') return <><PageHeading title="Faculty Academic Profile" subtitle="Institutional preview of the faculty member’s academic dossier." action={<>
    <Link className="btn btn-default" to="/admin/faculty"><ArrowLeft size={17} /> Faculty directory</Link>{action}
  </>} /><section className="card cv-shell">{stateContent}</section></>;
  if (view === 'owner') return <><PageHeading title="My Public Profile" subtitle="Preview the academic CV that appears when you publish your profile." action={<>
    {Boolean(state.data?.profile.public_enabled) && <Link className="btn btn-default" target="_blank" rel="noreferrer"
      to={`/guest-faculty/profile?id=${id}`}>Open public CV <ExternalLink size={15} /></Link>}
    {action}
  </>} /><section className="card cv-shell">{stateContent}</section></>;
  return <div className="public-frame"><header className="public-header"><Link to="/auth/login"><Brand small /></Link>
    <Link className="public-sign-in" to="/auth/login">Portal sign in</Link></header>
    <main className="public-main"><div className="public-head"><span><BookOpen size={17} /> Academic curriculum vitae</span>{action}</div>
      <section className="card cv-shell">{stateContent}</section>
    </main>
  </div>;
}
