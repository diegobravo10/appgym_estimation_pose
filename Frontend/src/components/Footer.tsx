import { Link } from 'react-router-dom';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Logo />
            <p>
              Proyecto de tesis: evaluación de la técnica de ejercicios con estimación de pose y
              profundidad monocular. Es una herramienta de apoyo y no sustituye a un entrenador
              profesional.
            </p>
          </div>
          <nav className="footer-links" aria-label="Pie de página">
            <Link to="/ejercicios">Ejercicios</Link>
            <Link to="/como-funciona">Cómo funciona</Link>
            <Link to="/registro">Crear cuenta</Link>
            <Link to="/app">Mi panel</Link>
          </nav>
        </div>
        <small>© {new Date().getFullYear()} APPGYM</small>
      </div>
    </footer>
  );
}
