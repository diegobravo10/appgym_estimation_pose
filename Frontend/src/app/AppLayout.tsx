import {
  BookOpen,
  Camera,
  History,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Upload,
  User,
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import { useAuth } from '../features/auth/AuthContext';

const NAV: { to: string; label: string; short: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/app', label: 'Panel', short: 'Panel', icon: LayoutDashboard, end: true },
  { to: '/app/en-vivo', label: 'Analizar en vivo', short: 'En vivo', icon: Camera },
  { to: '/app/subir-video', label: 'Subir video', short: 'Video', icon: Upload },
  { to: '/app/historial', label: 'Historial', short: 'Historial', icon: History },
  { to: '/app/perfil', label: 'Perfil', short: 'Perfil', icon: User },
];

/** Área privada: barra lateral en escritorio y barra inferior en móvil. */
export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const immersive = pathname.startsWith('/app/en-vivo/sesion');

  const exit = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className={`app-shell ${immersive ? 'immersive' : ''}`}>
      <aside className="sidebar">
        <Logo />
        <nav className="side-nav" aria-label="Área privada">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="side-link">
              <Icon size={18} /> {label}
            </NavLink>
          ))}
          <p>Aprender</p>
          <NavLink to="/ejercicios" className="side-link">
            <BookOpen size={18} /> Ver ejercicios
          </NavLink>
        </nav>
        <div className="side-user">
          <span className="avatar">{user?.name.charAt(0).toUpperCase()}</span>
          <div>
            <b>{user?.name}</b>
            <span>{user?.email}</span>
          </div>
          <button onClick={exit} aria-label="Cerrar sesión" title="Cerrar sesión">
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <main className={`app-main ${immersive ? 'flush' : ''}`}>
        <Outlet />
      </main>
      {!immersive && (
        <nav className="bottom-nav" aria-label="Área privada">
          {NAV.map(({ to, short, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={20} />
              {short}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
