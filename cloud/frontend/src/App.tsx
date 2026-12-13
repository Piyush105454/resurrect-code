import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './features/auth/AuthProvider';
import { useAuth } from './features/auth/AuthContext';
import AuthGuard from './features/auth/AuthGuard';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import NotFoundPage from './pages/NotFoundPage';

const Projects = lazy(() => import('./pages/DashboardPage'));
const Editor = lazy(() => import('./pages/IDEPage'));
const Deployment = lazy(() => import('./pages/DeploymentPage'));
const Settings = lazy(() => import('./pages/SettingsPage'));
const Health = lazy(() => import('./pages/VmHealthPage'));
const Checks = lazy(() => import('./pages/ChecksPage'));

// Keep existing project, deployment and OAuth callback bookmarks functional.
function PreviousLink() {
  const { pathname, search, hash } = useLocation();
  return <Navigate replace to={{ pathname: pathname.slice(6) || '/', search, hash }} />;
}

function Account({ register = false }: { register?: boolean }) {
  const { loading, user } = useAuth();
  const { state } = useLocation();
  if (loading) return <Loading />;
  if (user) return <Navigate replace to={state?.returnTo || '/dashboard'} />;
  return register ? <RegisterPage /> : <LoginPage />;
}

function Loading() {
  return <div className="grid h-dvh place-items-center text-sm text-neutral-400">Opening workspace…</div>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/cloud/*" element={<PreviousLink />} />
            <Route path="/editor" element={<Editor />} />
            <Route path="/auth" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<Account />} />
            <Route path="/register" element={<Account register />} />
            <Route path="/github-ide" element={<Navigate to="/dashboard?import=github" replace />} />
            <Route
              path="/dashboard"
              element={
                <AuthGuard>
                  <Projects />
                </AuthGuard>
              }
            />
            <Route
              path="/checks"
              element={
                <AuthGuard>
                  <Checks />
                </AuthGuard>
              }
            />
            <Route
              path="/projects/:id"
              element={
                <AuthGuard>
                  <Editor />
                </AuthGuard>
              }
            />
            <Route
              path="/deployments/:id"
              element={
                <AuthGuard>
                  <Deployment />
                </AuthGuard>
              }
            />
            <Route
              path="/settings"
              element={
                <AuthGuard>
                  <Settings />
                </AuthGuard>
              }
            />
            <Route
              path="/vm"
              element={
                <AuthGuard>
                  <Health />
                </AuthGuard>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
