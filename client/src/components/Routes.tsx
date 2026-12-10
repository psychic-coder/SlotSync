import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { PageLoading } from './Loading';

export const ProtectedRoute = () => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoading label="Restoring your session" />;
  if (!user) {
    return <Navigate replace state={{ from: location }} to="/login" />;
  }
  return <Outlet />;
};

export const AdminRoute = () => {
  const { user } = useAuth();
  return user?.role === 'admin' ? (
    <Outlet />
  ) : (
    <Navigate replace to="/resources" />
  );
};
