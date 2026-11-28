import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="not-found page-enter">
      <div>
        <b>404</b>
        <h1>Página no encontrada</h1>
        <p>La dirección no existe o fue movida.</p>
        <Link className="btn btn-primary" to="/">
          Volver al inicio
        </Link>
      </div>
    </section>
  );
}
