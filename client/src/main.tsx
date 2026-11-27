import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import '@fontsource-variable/inter';
import './styles.css';
import { queryClient } from './hooks/api';
import { useSession } from './store/session';
import { FirstLogin, homeFor, Login, RequireAuth } from './pages/Auth';
import { PortalLayout } from './components/layout';
import { Brand, Empty, Loading } from './components/ui';

const AdminDashboard = lazy(async () => ({ default: (await import('./pages/Admin')).AdminDashboard }));
const Departments = lazy(async () => ({ default: (await import('./pages/Admin')).Departments }));
const ReportPage = lazy(async () => ({ default: (await import('./pages/Admin')).ReportPage }));
const Profile = lazy(async () => ({ default: (await import('./pages/Faculty')).Profile }));
const AcademicWebpages = lazy(async () => ({ default: (await import('./pages/Faculty')).AcademicWebpages }));
const AcademicRecords = lazy(async () => ({ default: (await import('./pages/AcademicRecords')).AcademicRecords }));
const PublicProfile = lazy(async () => ({ default: (await import('./pages/PublicProfile')).PublicProfile }));

function Home() {
  const user = useSession(state => state.session?.user);
  return <Navigate replace to={user ? homeFor(user) : '/auth/login'} />;
}

function App() {
  return <Routes>
    <Route index element={<Home />} />
    <Route path="/auth/login" element={<Login />} />
    <Route element={<RequireAuth />}><Route path="/auth/change-password" element={<FirstLogin />} /></Route>
    <Route element={<RequireAuth role="SUPER_ADMIN" />}>
      <Route path="/admin" element={<PortalLayout role="SUPER_ADMIN" />}>
        <Route index element={<Navigate replace to="dashboard" />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="faculty" element={<AdminDashboard directoryOnly />} />
        <Route path="faculty/:id/profile" element={<PublicProfile view="admin" />} />
        <Route path="departments" element={<Departments />} />
        <Route path="reports" element={<ReportPage />} />
      </Route>
    </Route>
    <Route element={<RequireAuth role="GUEST_FACULTY" />}>
      <Route path="/faculty" element={<PortalLayout role="GUEST_FACULTY" />}>
        <Route index element={<Navigate replace to="profile" />} />
        <Route path="profile" element={<Profile />} />
        <Route path="webpages" element={<AcademicWebpages />} />
        <Route path="public-profile" element={<PublicProfile view="owner" />} />
        <Route path=":moduleKey" element={<AcademicRecords />} />
      </Route>
    </Route>
    <Route path="/guest-faculty/profile" element={<PublicProfile />} />
    <Route path="/profile" element={<PublicProfile />} />
    <Route path="*" element={<main className="auth-standalone"><Brand /><Empty title="Page not found" message="This portal page is unavailable."
      action={<Link className="btn btn-primary" to="/">Return to portal</Link>} /></main>} />
  </Routes>;
}

const basename = import.meta.env.BASE_URL.replace(/\/+$/, '') || undefined;

createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={queryClient}><BrowserRouter basename={basename}><Suspense fallback={<Loading text="Opening portal…" />}><App /></Suspense>
    <Toaster position="top-right" richColors closeButton />
  </BrowserRouter></QueryClientProvider></StrictMode>,
);
