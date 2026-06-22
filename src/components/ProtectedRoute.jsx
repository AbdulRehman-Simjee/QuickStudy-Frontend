import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function ProtectedRoute({ children, role }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const storedUser =
    user ??
    (() => {
      try {
        return JSON.parse(localStorage.getItem('quickstudy_user'));
      } catch {
        return null;
      }
    })();
  const currentRole = String(storedUser?.role ?? '').toLowerCase();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (role === 'teacher' && currentRole !== 'teacher') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
