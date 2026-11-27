import { useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  AudioLines, Award, BookOpen, Building2, ChevronRight, ClipboardList, FileText, FlaskConical,
  Globe, GraduationCap, Landmark, LayoutDashboard, Link2, LogOut, Menu, Plane, Shield, Sparkles,
  UserRound, UsersRound, BriefcaseBusiness, CalendarDays, Copyright, X,
} from 'lucide-react';
import { modules } from '@gf-ims/shared';
import type { Role } from '../types';
import { useSession } from '../store/session';
import { logout, useUniversity } from '../hooks/api';
import { Avatar, Brand, Button } from './ui';

export const moduleIcons = {
  qualifications: GraduationCap, experiences: BriefcaseBusiness, publications: BookOpen, projects: FlaskConical,
  patents: Shield, copyrights: Copyright, 'phd-produced': GraduationCap, awards: Award,
  seminars: CalendarDays, lectures: AudioLines, 'foreign-visits': Plane, specializations: Sparkles, 'positions-held': Landmark,
};

const facultyGroups = [
  { label: 'My dossier', items: [
    { label: 'Personal Profile', path: '/faculty/profile', icon: UserRound },
    ...['qualifications', 'experiences', 'specializations', 'positions-held'].map(moduleNav),
  ] },
  { label: 'Research & recognition', items: ['publications', 'projects', 'patents', 'copyrights', 'phd-produced', 'awards'].map(moduleNav) },
  { label: 'Academic activity', items: [
    ...['seminars', 'lectures', 'foreign-visits'].map(moduleNav),
    { label: 'Academic Webpages', path: '/faculty/webpages', icon: Link2 },
  ] },
];

function moduleNav(key: string) {
  return { label: modules[key].label, path: `/faculty/${key}`, icon: moduleIcons[key as keyof typeof moduleIcons] || FileText };
}

const adminGroups = [
  { label: 'Management', items: [
    { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Guest Faculty', path: '/admin/faculty', icon: UsersRound },
    { label: 'Departments', path: '/admin/departments', icon: Building2 },
    { label: 'Reports & Exports', path: '/admin/reports', icon: ClipboardList },
  ] },
];

export function PageHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
    {action && <div className="page-actions">{action}</div>}
  </div>;
}

export function PortalLayout({ role }: { role: Role }) {
  const user = useSession(state => state.session!.user);
  const university = useUniversity();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const admin = role === 'SUPER_ADMIN';
  const groups = admin ? adminGroups : facultyGroups;
  const active = groups.flatMap(group => group.items).find(item => item.path === location.pathname);
  const home = admin ? '/admin/dashboard' : '/faculty/profile';
  const nav = <nav className="sidebar-nav" aria-label="Portal navigation">
    {groups.map(group => <div className="nav-group" key={group.label}><h2>{group.label}</h2>
      {group.items.map(item => <NavLink key={item.path} to={item.path} onClick={() => setMobileOpen(false)}>
        <item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span>
      </NavLink>)}
    </div>)}
    {!admin && <div className="nav-group public-nav"><h2>Share</h2>
      <NavLink to="/faculty/public-profile" onClick={() => setMobileOpen(false)}><Globe size={18} /><span>View My Public Profile</span></NavLink>
    </div>}
  </nav>;
  const sidebar = <><Link className="sidebar-brand" to={home} onClick={() => setMobileOpen(false)}><Brand /></Link>
    {nav}<div className="sidebar-bottom"><div className="sidebar-caption"><Landmark size={16} /><span>{university}</span></div>
      <Button tone="ghost" className="sidebar-logout" onClick={logout}><LogOut size={17} /> Sign out</Button>
    </div></>;
  return <div className="app-frame">
    <a href="#portal-content" className="skip">Skip to main content</a>
    <aside className="sidebar desktop-sidebar">{sidebar}</aside>
    <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="sidebar mobile-sidebar"><Dialog.Title className="sr-only">Navigation</Dialog.Title>
          <Dialog.Description className="sr-only">Guest faculty portal sections</Dialog.Description>
          <Dialog.Close asChild><Button className="mobile-close icon-btn" tone="ghost" aria-label="Close navigation"><X size={20} /></Button></Dialog.Close>
          {sidebar}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    <div className="main-frame">
      <header className="topbar"><div className="crumbs">
        <Button tone="ghost" className="icon-btn menu-toggle" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={22} /></Button>
        <Link to={home}>{admin ? 'Administration' : 'Faculty Portal'}</Link><ChevronRight size={14} />
        <span>{active?.label ?? (admin ? 'Faculty Profile' : 'Public CV Preview')}</span>
      </div>
        <div className="top-user"><Avatar name={user.name} size="small" /><div><strong>{user.name}</strong><small>{admin ? 'Super Admin' : 'Guest Faculty'}</small></div>
          <span className="top-user-divider" /><Button className="icon-btn top-logout" tone="ghost" onClick={logout} aria-label="Sign out"><LogOut size={18} /></Button>
        </div>
      </header>
      <main className="portal-content" id="portal-content"><Outlet /></main>
    </div>
  </div>;
}
