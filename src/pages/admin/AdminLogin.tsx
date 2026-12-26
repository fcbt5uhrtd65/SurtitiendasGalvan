import { Navigate } from 'react-router';
import { useAdmin } from '../../context/AdminContext';

/** `/admin` ya no tiene formulario propio: todos ingresan por `/login`. */
export default function AdminLogin() {
  const { isAuthenticated, authLoading, homePath } = useAdmin();
  if (authLoading) return null;
  return <Navigate to={isAuthenticated ? homePath : '/login'} replace />;
}
