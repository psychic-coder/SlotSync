import { Link, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { AdminRoute, ProtectedRoute } from './components/Routes';
import { AppLayout } from './components/AppLayout';
import { PageLoading } from './components/Loading';
import { useAuth } from './context/useAuth';
import { AdminResourcesPage } from './pages/AdminResourcesPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { MyWaitlistPage } from './pages/MyWaitlistPage';
import { RegisterPage } from './pages/RegisterPage';
import { ResourceDetailPage } from './pages/ResourceDetailPage';
import { ResourcesPage } from './pages/ResourcesPage';

const PublicPage = ({ children }: { children: ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoading label="Restoring your session" />;
  return user ? <Navigate replace to="/resources" /> : children;
};

const NotFoundPage = () => (
  <div className="mx-auto max-w-xl py-20 text-center">
    <p className="text-sm font-bold uppercase tracking-[0.16em] text-sky-700">
      404 · Page not found
    </p>
    <h1 className="mt-3 text-3xl font-semibold text-slate-950">
      This page is off the map.
    </h1>
    <p className="mt-2 text-sm text-slate-600">
      The link may be outdated, or the page may have moved.
    </p>
    <Link
      className="mt-6 inline-flex rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
      to="/resources"
    >
      Find a resource
    </Link>
  </div>
);

const App = () => (
  <Routes>
    <Route
      element={
        <PublicPage>
          <LoginPage />
        </PublicPage>
      }
      path="/login"
    />
    <Route
      element={
        <PublicPage>
          <RegisterPage />
        </PublicPage>
      }
      path="/register"
    />
    <Route element={<ProtectedRoute />}>
      <Route element={<AppLayout />}>
        <Route element={<Navigate replace to="/resources" />} path="/" />
        <Route element={<ResourcesPage />} path="/resources" />
        <Route element={<ResourceDetailPage />} path="/resources/:id" />
        <Route element={<MyBookingsPage />} path="/my-bookings" />
        <Route element={<MyWaitlistPage />} path="/my-waitlist" />
        <Route element={<AdminRoute />}>
          <Route element={<AdminResourcesPage />} path="/admin/resources" />
        </Route>
        <Route element={<NotFoundPage />} path="*" />
      </Route>
    </Route>
    <Route element={<Navigate replace to="/resources" />} path="*" />
  </Routes>
);

export default App;
