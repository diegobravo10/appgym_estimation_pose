import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  HelpCircle,
  Info,
  RotateCcw,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getExercise, posterOf } from '../../features/catalog/exercises';
import { formatDateTime, formatDuration, viewText } from '../../features/results/format';
import RepCard from '../../features/results/RepCard';
import { apiFetch } from '../../services/api/client';
import type { EvaluationDetail } from '../../services/api/types';
import { useApi } from '../../services/api/useApi';

const pct = (value: number | null) => (value === null ? '—' : value.toFixed(2));

export default function EvaluationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, loading } = useApi<EvaluationDetail>(`/evaluations/${id}`);
  const [deleting, setDeleting] = useState(false);

  if (loading && !data)
    return (
      <div className="empty">
        <span className="spinner" />
      </div>
    );
  if (error || !data)
    return (
      <div className="empty">
        <h3>No se encontró la evaluación</h3>
        <p>{error?.message}</p>
        <Link className="btn btn-primary" to="/app/historial">
          Ir al historial
        </Link>
      </div>
    );

  const exercise = getExercise(data.exercise);
  const reps = [...data.results].sort((a, b) => a.number - b.number);
  const uncertain = reps.filter((r) => r.verdict === 'uncertain').length;
  const review = data.repetitions - data.correct - uncertain;
  // Correcciones más frecuentes de la sesión.
  const counts = new Map<string, number>();
  reps.forEach((rep) =>
    rep.messages.forEach((m) => counts.set(m.message, (counts.get(m.message) ?? 0) + 1)),
  );
  const frequent = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const advice = data.summary.advice;
  const warnings = [...(data.summary.setup_warnings ?? [])];
  if (data.summary.view_warning)
    warnings.push(`La cámara parecía estar en vista ${data.summary.view_warning}.`);
  const again = `/app/${data.mode === 'live' ? 'en-vivo' : 'subir-video'}?ejercicio=${data.exercise}`;

  const remove = async () => {
    if (!window.confirm('¿Eliminar esta evaluación? No se puede deshacer.')) return;
    setDeleting(true);
    await apiFetch(`/evaluations/${data.id}`, { method: 'DELETE' }).catch(() => setDeleting(false));
    navigate('/app/historial', { replace: true });
  };

  return (
    <div className="page-enter">
      <Link to="/app/historial" className="back">
        <ArrowLeft size={15} /> Historial
      </Link>

      <section className="result-hero">
        {exercise && <img src={posterOf(exercise)} alt="" />}
        <div>
          <span className="eyebrow on-dark">Resultado de la sesión</span>
          <h1 style={{ marginTop: 10 }}>{exercise?.name ?? data.exercise}</h1>
          <div className="meta">
            <span className="chip">
              {data.mode === 'live' ? <Camera size={13} /> : <Upload size={13} />}
              {data.mode === 'live' ? 'En vivo' : (data.source_name ?? 'Video')}
            </span>
            <span className="chip">{formatDateTime(data.created_at)}</span>
            <span className="chip">Vista {viewText(data).toLowerCase()}</span>
            <span className="chip">
              <Clock size={13} /> {formatDuration(data.duration_s)}
            </span>
          </div>
          {reps.length > 0 && (
            <div className="timeline" aria-label="Repeticiones en orden">
              {reps.map((rep) => (
                <i key={rep.number} className={rep.verdict} title={`Repetición ${rep.number}`} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="stat-grid" style={{ marginTop: 20 }}>
        <div className="card stat">
          <span>Repeticiones</span>
          <b>{data.repetitions}</b>
        </div>
        <div className="card stat ok">
          <span>
            <CheckCircle2 size={15} /> Bien ejecutadas
          </span>
          <b>{data.correct}</b>
        </div>
        <div className="card stat warn">
          <span>
            <AlertTriangle size={15} /> Por corregir
          </span>
          <b>{review}</b>
        </div>
        {uncertain > 0 && (
          <div
            className="card stat"
            title="El sistema no estuvo seguro; igual se muestran las indicaciones"
          >
            <span>
              <HelpCircle size={15} /> Sin veredicto
            </span>
            <b>{uncertain}</b>
          </div>
        )}
        <div className="card stat">
          <span>
            <Clock size={15} /> Duración
          </span>
          <b>{formatDuration(data.duration_s)}</b>
        </div>
      </section>

      {advice && (
        <section className="card card-pad advice" aria-label="Lo principal de esta serie">
          <h3 className="step-title">
            <Target size={17} /> Lo principal de esta serie
          </h3>
          <p className="main">{advice.main.message}</p>
          {advice.second && (
            <p className="second">
              <span>También puede ser</span>
              {advice.second.message}
            </p>
          )}
        </section>
      )}

      <div className="result-grid">
        <section>
          <h2 className="step-title">Cada repetición</h2>
          <div className="rep-grid">
            {reps.map((rep) => (
              <RepCard key={rep.number} rep={rep} />
            ))}
          </div>
        </section>
        <aside className="stack">
          <section className="card card-pad">
            <h3 className="step-title">{advice ? 'Avisos por repetición' : 'Qué mejorar'}</h3>
            {frequent.length === 0 ? (
              <p className="muted">
                {advice || review > 0
                  ? 'Ningún aviso concreto en las repeticiones.'
                  : 'Ninguna corrección en esta sesión. ¡Buen trabajo!'}
              </p>
            ) : (
              <div className="freq">
                {frequent.map(([message, count]) => (
                  <div key={message} className="freq-item">
                    <p>{message}</p>
                    <div className="bar">
                      <span>
                        <i style={{ width: `${(100 * count) / data.repetitions}%` }} />
                      </span>
                      {count} de {data.repetitions}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
          {warnings.length > 0 && (
            <section className="alert warn">
              <Info size={16} />
              <div>
                <b>Sobre la cámara</b>
                {warnings.map((w) => (
                  <p key={w}>{w}</p>
                ))}
              </div>
            </section>
          )}
          <section className="card card-pad">
            <details className="tech">
              <summary>Datos técnicos</summary>
              <p>
                Probabilidad de ejecución incorrecta por repetición: clasificador de producción,
                modelo de forma y su combinación. La decisión mostrada también considera las reglas
                validadas. Uso en investigación.
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Rep.</th>
                    <th>Clasif.</th>
                    <th>Forma</th>
                    <th>Final</th>
                    <th>Regla</th>
                  </tr>
                </thead>
                <tbody>
                  {reps.map((rep) => (
                    <tr key={rep.number}>
                      <td>{rep.number}</td>
                      <td>{pct(rep.technical.p_classifier)}</td>
                      <td>{pct(rep.technical.p_shape)}</td>
                      <td>{pct(rep.technical.p_bad)}</td>
                      <td>{rep.by_rule ? 'sí' : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
          <div className="stack" style={{ gap: 10 }}>
            <Link className="btn btn-primary btn-block" to={again}>
              <RotateCcw size={16} /> Repetir el ejercicio
            </Link>
            <button className="btn btn-danger btn-block" onClick={remove} disabled={deleting}>
              <Trash2 size={16} /> Eliminar evaluación
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
