import { Navigate, Outlet } from 'react-router-dom';
import { getAccessToken, getStoredUser, isAllowedAdminRole } from '../lib/auth';

export function ProtectedRoute() {
  const token = getAccessToken();
  const user = getStoredUser();

  if (!token || !user || !isAllowedAdminRole(user.role)) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
