import {
  Activity,
  ArrowRight,
  Camera,
  CheckCircle2,
  Dumbbell,
  History,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import ServerStatus from '../../components/ServerStatus';
import { useHealth } from '../../features/analysis/useHealth';
import { useAuth } from '../../features/auth/AuthContext';
import { exercises, posterOf } from '../../features/catalog/exercises';
import EvaluationRow from '../../features/results/EvaluationRow';
import { relativeDay } from '../../features/results/format';
import type { EvaluationItem, Stats } from '../../services/api/types';
import { useApi } from '../../services/api/useApi';

export default function DashboardPage() {
  const { user } = useAuth();
  const { state } = useHealth();
  const stats = useApi<Stats>('/evaluations/stats');
  const recent = useApi<EvaluationItem[]>('/evaluations?limit=5');
  const s = stats.data;
  const review = s ? s.repetitions - s.correct - (s.uncertain ?? 0) : 0;

  return (
    <div className="page-enter">
      <header className="app-header">
        <div>
          <h1>Hola, {user?.name.split(' ')[0]}</h1>
          <p>Este es el resumen de tu entrenamiento.</p>
        </div>
        <ServerStatus state={state} />
      </header>

      <section className="welcome">
        <div>
          <h2>¿Qué entrenamos hoy?</h2>
          <p>Elige un ejercicio y APPGYM te corrige repetición a repetición.</p>
        </div>
        <div className="actions">
          <Link className="btn btn-primary btn-lg" to="/app/en-vivo">
            <Camera size={18} /> Analizar en vivo
          </Link>
          <Link className="btn btn-ghost on-dark btn-lg" to="/app/subir-video">
            <Upload size={18} /> Subir video
          </Link>
        </div>
      </section>

      <section className="stat-grid" style={{ marginTop: 20 }}>
        <div className="card stat">
          <span>
            <History size={15} /> Sesiones
          </span>
          <b>{s?.sessions ?? '—'}</b>
        </div>
        <div className="card stat">
          <span>
            <Activity size={15} /> Repeticiones
          </span>
          <b>{s?.repetitions ?? '—'}</b>
        </div>
        <div className="card stat ok">
          <span>
            <CheckCircle2 size={15} /> Bien ejecutadas
          </span>
          <b>{s?.correct ?? '—'}</b>
        </div>
        <div className="card stat warn">
          <span>
            <Dumbbell size={15} /> Por corregir
          </span>
          <b>{s ? review : '—'}</b>
        </div>
      </section>

      <div className="dash-grid">
        <section className="card">
          <div className="panel-head">
            <h3>Últimas sesiones</h3>
            <Link className="link-arrow" to="/app/historial">
              Ver todo <ArrowRight size={15} />
            </Link>
          </div>
          {recent.error ? (
            <div className="panel-body">
              <p className="alert error">{recent.error.message}</p>
            </div>
          ) : recent.data && recent.data.length === 0 ? (
            <div className="empty">
              <span className="empty-icon">
                <Camera size={26} />
              </span>
              <h3>Aún no tienes sesiones</h3>
              <p>Haz tu primer análisis en vivo o sube un video; aparecerá aquí.</p>
            </div>
          ) : (
            <div className="eval-list" style={{ marginTop: 10 }}>
              {recent.data?.map((item) => (
                <EvaluationRow key={item.id} item={item} />
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="panel-head">
            <h3>Por ejercicio</h3>
          </div>
          <div className="panel-body">
            {exercises.map((exercise) => {
              const row = s?.by_exercise[exercise.slug];
              return (
                <Link
                  key={exercise.slug}
                  to={`/app/historial?ejercicio=${exercise.slug}`}
                  className="mini-exercise"
                >
                  <img className="thumb" src={posterOf(exercise)} alt="" />
                  <div>
                    <b>{exercise.name}</b>
                    <span>
                      {row
                        ? `${row.repetitions} repeticiones · última ${relativeDay(row.last)}`
                        : 'Sin sesiones todavía'}
                    </span>
                    {row && row.repetitions > 0 && (
                      <div
                        className="ratio"
                        title={`${row.correct} bien ejecutadas de ${row.repetitions}`}
                      >
                        <i
                          className="ok"
                          style={{ width: `${(100 * row.correct) / row.repetitions}%` }}
                        />
                        <i
                          className="review"
                          style={{
                            width: `${(100 * (row.repetitions - row.correct - (row.uncertain ?? 0))) / row.repetitions}%`,
                          }}
                        />
                        <i
                          className="uncertain"
                          style={{ width: `${(100 * (row.uncertain ?? 0)) / row.repetitions}%` }}
                        />
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
