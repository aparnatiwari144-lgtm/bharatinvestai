import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Landing from '../pages/Landing.jsx';

/**
 * Root route handler:
 * - Logged in  → redirect to /dashboard
 * - Logged out → show Landing page
 */
export default function HomeRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-red border-t-transparent" />
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Landing />;
}
