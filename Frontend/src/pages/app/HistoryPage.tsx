import { Camera } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { exercises } from '../../features/catalog/exercises';
import EvaluationRow from '../../features/results/EvaluationRow';
import type { EvaluationItem } from '../../services/api/types';
import { useApi } from '../../services/api/useApi';

export default function HistoryPage() {
  const [params, setParams] = useSearchParams();
  const filter = params.get('ejercicio');
  const { data, error, loading } = useApi<EvaluationItem[]>(
    `/evaluations${filter ? `?exercise=${filter}` : ''}`,
  );

  const select = (slug: string | null) => setParams(slug ? { ejercicio: slug } : {});

  return (
    <div className="page-enter">
      <header className="app-header">
        <div>
          <h1>Historial</h1>
          <p>Todas tus sesiones, en vivo y con video.</p>
        </div>
      </header>
      <div className="filters" role="group" aria-label="Filtrar por ejercicio">
        <button aria-pressed={!filter} onClick={() => select(null)}>
          Todos
        </button>
        {exercises.map((exercise) => (
          <button
            key={exercise.slug}
            aria-pressed={filter === exercise.slug}
            onClick={() => select(exercise.slug)}
          >
            {exercise.name}
          </button>
        ))}
      </div>
      <section className="card">
        {error ? (
          <div className="panel-body">
            <p className="alert error">{error.message}</p>
          </div>
        ) : loading && !data ? (
          <div className="empty">
            <span className="spinner" />
          </div>
        ) : data && data.length === 0 ? (
          <div className="empty">
            <span className="empty-icon">
              <Camera size={26} />
            </span>
            <h3>{filter ? 'Sin sesiones de este ejercicio' : 'Aún no tienes sesiones'}</h3>
            <p>Cuando termines un análisis, quedará guardado aquí con cada repetición.</p>
            <Link className="btn btn-primary" to="/app/en-vivo">
              Analizar en vivo
            </Link>
          </div>
        ) : (
          <div className="eval-list">
            {data?.map((item) => (
              <EvaluationRow key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
