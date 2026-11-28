import {
  AlertTriangle,
  ArrowRight,
  Camera,
  ChevronRight,
  Crosshair,
  ShieldAlert,
  Upload,
  Video,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ExerciseCard from '../../features/catalog/ExerciseCard';
import ReferencePlayer from '../../features/catalog/ReferencePlayer';
import { detectableErrors, exercises, getExercise } from '../../features/catalog/exercises';
import { VIEW_LABELS, type CameraView } from '../../features/catalog/types';
import NotFoundPage from './NotFoundPage';

export default function ExerciseDetailPage() {
  const { slug } = useParams();
  const exercise = getExercise(slug);
  // La vista elegida se recuerda por ejercicio: al cambiar de ficha vuelve a la recomendada.
  const [selected, setSelected] = useState<{ slug: string; view: CameraView } | null>(null);
  if (!exercise) return <NotFoundPage />;

  const view = selected?.slug === exercise.slug ? selected.view : exercise.recommendedView;
  const errors = detectableErrors(exercise);

  return (
    <div key={exercise.slug}>
      <section className="detail-hero">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Ruta">
            <Link to="/ejercicios">Ejercicios</Link>
            <ChevronRight size={14} />
            <b>{exercise.name}</b>
          </nav>
          <div className="detail-grid page-enter">
            <ReferencePlayer
              exercise={exercise}
              view={view}
              onViewChange={(next) => setSelected({ slug: exercise.slug, view: next })}
            />
            <div className="detail-info">
              <span className="eyebrow on-dark">{exercise.category}</span>
              <h1>{exercise.name}</h1>
              <p>{exercise.description}</p>
              <div className="facts">
                <div>
                  <span>Nivel</span>
                  <b>{exercise.level}</b>
                </div>
                <div>
                  <span>Vista recomendada</span>
                  <b>{VIEW_LABELS[exercise.recommendedView]}</b>
                </div>
                <div>
                  <span>Correcciones</span>
                  <b>{errors.length}</b>
                </div>
              </div>
              <div className="muscles">
                {exercise.muscles.map((muscle) => (
                  <span key={muscle}>{muscle}</span>
                ))}
              </div>
              <div className="detail-actions">
                <Link
                  className="btn btn-primary btn-lg"
                  to={`/app/en-vivo?ejercicio=${exercise.slug}`}
                >
                  <Camera size={18} /> Analizar en vivo
                </Link>
                <Link
                  className="btn btn-ghost on-dark btn-lg"
                  to={`/app/subir-video?ejercicio=${exercise.slug}`}
                >
                  <Upload size={18} /> Subir video
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Guía de movimiento</span>
              <h2 className="title">Técnica correcta</h2>
            </div>
          </div>
          <ol className="steps-list">
            {exercise.steps.map((step) => (
              <li key={step.title}>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section alt">
        <div className="container detect-grid">
          <div>
            <span className="eyebrow">Qué evalúa APPGYM</span>
            <h2 className="title">Errores que puede corregir</h2>
            <p className="lead">
              Cada corrección proviene de una regla biomecánica validada con ejecuciones correctas,
              y solo se aplica en las vistas indicadas.
            </p>
            <div className="rule-list">
              {errors.map((error) => (
                <article key={error.ruleId} className="rule-item">
                  <AlertTriangle size={18} />
                  <div>
                    <p>{error.message}</p>
                    <div className="chips">
                      {error.views.map((name) => (
                        <span key={name} className={`chip ${name === view ? 'solid' : ''}`}>
                          {VIEW_LABELS[name]}
                        </span>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
          <aside className="camera-card">
            <h3>
              <Crosshair size={18} /> Articulaciones analizadas
            </h3>
            <div className="joints">
              {exercise.joints.map((joint) => (
                <span key={joint}>{joint}</span>
              ))}
            </div>
            <h3>
              <Video size={18} /> Coloca tu cámara · vista {VIEW_LABELS[view].toLowerCase()}
            </h3>
            <p>{exercise.views[view].cameraSetup}</p>
            <p>
              Usa buena iluminación y ropa que contraste con el fondo; todo tu cuerpo debe verse en
              la imagen.
            </p>
          </aside>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Seguridad</span>
              <h2 className="title">Antes de comenzar</h2>
            </div>
          </div>
          <div className="tips">
            {exercise.safety.map((tip) => (
              <article key={tip}>
                <ShieldAlert size={20} />
                <p>{tip}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Sigue practicando</span>
              <h2 className="title">Otros ejercicios</h2>
            </div>
            <Link className="link-arrow" to="/ejercicios">
              Ver todos <ArrowRight size={16} />
            </Link>
          </div>
          <div className="exercise-grid three">
            {exercises
              .filter((other) => other.slug !== exercise.slug)
              .map((other) => (
                <ExerciseCard key={other.slug} exercise={other} />
              ))}
          </div>
        </div>
      </section>
    </div>
  );
}
