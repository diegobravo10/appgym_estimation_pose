import { Camera, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import Logo from './Logo';

const LINKS = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/ejercicios', label: 'Ejercicios', end: false },
  { to: '/como-funciona', label: 'Cómo funciona', end: false },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { status } = useAuth();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className="navbar">
      <div className="container nav-inner">
        <Logo />
        <button
          className="menu-toggle"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={open}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav className={`nav-links ${open ? 'open' : ''}`}>
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end}>
              {link.label}
            </NavLink>
          ))}
          {status === 'authenticated' ? (
            <NavLink to="/app">Mi panel</NavLink>
          ) : (
            <NavLink to="/iniciar-sesion">Iniciar sesión</NavLink>
          )}
          <Link className="btn btn-primary btn-sm" to="/app/en-vivo">
            <Camera size={16} /> Analizar
          </Link>
        </nav>
      </div>
    </header>
  );
}
