import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

/** Protege el área privada: sin sesión, lleva a Iniciar sesión y vuelve después. */
export default function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading')
    return (
      <div className="empty" style={{ minHeight: '100vh', alignContent: 'center' }}>
        <span className="spinner" />
      </div>
    );
  if (status === 'anonymous')
    return (
      <Navigate
        to={`/iniciar-sesion?next=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  return <Outlet />;
}
