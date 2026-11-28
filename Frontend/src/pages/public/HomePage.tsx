import {
  Activity,
  ArrowRight,
  BookOpen,
  Camera,
  Info,
  ScanLine,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import ExerciseCard from '../../features/catalog/ExerciseCard';
import { exercises } from '../../features/catalog/exercises';

const RULES = exercises.reduce(
  (total, e) =>
    total + new Set(Object.values(e.views).flatMap((v) => v.rules.map((r) => r.ruleId))).size,
  0,
);

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy page-enter">
            <span className="eyebrow on-dark">Entrena con mejor técnica</span>
            <h1>
              Tu entrenador de técnica, <em>en tu cámara.</em>
            </h1>
            <p>
              APPGYM detecta tus articulaciones, cuenta cada repetición y te dice qué corregir, en
              vivo o a partir de un video. Todo con reglas biomecánicas validadas en una tesis.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary btn-lg" to="/app/en-vivo">
                <Camera size={18} /> Analizar en vivo
              </Link>
              <Link className="btn btn-ghost on-dark btn-lg" to="/ejercicios">
                Ver ejercicios <ArrowRight size={18} />
              </Link>
            </div>
            <div className="hero-facts">
              <div>
                <b>{exercises.length}</b>
                <span>ejercicios</span>
              </div>
              <div>
                <b>3</b>
                <span>vistas de cámara</span>
              </div>
              <div>
                <b>{RULES}</b>
                <span>correcciones validadas</span>
              </div>
              <div>
                <b>15</b>
                <span>análisis por segundo</span>
              </div>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-frame">
              <video
                src="/videos/hero-fitness.mp4"
                poster="/videos/hero-fitness-poster.jpg"
                autoPlay
                muted
                loop
                playsInline
              />
              <span className="hud top">
                <span className="live-dot" /> Análisis en vivo
              </span>
              <div className="hud bottom">
                <span>
                  <small>Cuenta</small>Repeticiones
                </span>
                <span>
                  <small>Mide</small>Ángulos
                </span>
                <span>
                  <small>Indica</small>Correcciones
                </span>
              </div>
            </div>
            <div className="hud side">
              <span className="hud-icon">
                <ShieldCheck size={18} />
              </span>
              <span>
                Te habla mientras entrenas
                <small>avisos por voz tras cada repetición</small>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Ejercicios compatibles</span>
              <h2 className="title">Aprende y evalúa cada movimiento</h2>
              <p>Un entrenador muestra la técnica correcta desde tres perspectivas.</p>
            </div>
            <Link className="link-arrow" to="/ejercicios">
              Ver catálogo <ArrowRight size={16} />
            </Link>
          </div>
          <div className="exercise-grid">
            {exercises.map((exercise) => (
              <ExerciseCard key={exercise.slug} exercise={exercise} />
            ))}
          </div>
        </div>
      </section>

      <section className="section dark">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Tu proceso</span>
              <h2 className="title">De la explicación a la corrección</h2>
            </div>
            <Link className="link-arrow" to="/como-funciona">
              Cómo funciona <ArrowRight size={16} />
            </Link>
          </div>
          <div className="process">
            <article>
              <span className="num">01</span>
              <span className="icon">
                <BookOpen size={22} />
              </span>
              <h3>Aprende la técnica</h3>
              <p>
                Observa al entrenador en vista frontal, lateral y diagonal, y revisa los puntos
                clave.
              </p>
            </article>
            <article>
              <span className="num">02</span>
              <span className="icon">
                <Camera size={22} />
              </span>
              <h3>Entrena frente a la cámara</h3>
              <p>En tiempo real desde tu navegador, o sube un video que ya grabaste.</p>
            </article>
            <article>
              <span className="num">03</span>
              <span className="icon">
                <ScanLine size={22} />
              </span>
              <h3>Recibe correcciones</h3>
              <p>Cada repetición se evalúa y escuchas qué ajustar antes de la siguiente.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container split">
          <div>
            <span className="eyebrow">Análisis con inteligencia artificial</span>
            <h2 className="title">Qué hace APPGYM</h2>
            <ul className="check-list">
              <li>
                <span className="icon">
                  <ScanLine size={18} />
                </span>
                <div>
                  <b>Detecta 33 puntos del cuerpo</b>
                  <span>
                    MediaPipe Pose y profundidad monocular estimada en la GPU del servidor.
                  </span>
                </div>
              </li>
              <li>
                <span className="icon">
                  <Activity size={18} />
                </span>
                <div>
                  <b>Separa cada repetición en fases</b>
                  <span>Inicio, ida, punto extremo y retorno, con sus ángulos articulares.</span>
                </div>
              </li>
              <li>
                <span className="icon">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <b>Corrige con reglas validadas</b>
                  <span>Umbrales calibrados con ejecuciones correctas de 26 participantes.</span>
                </div>
              </li>
              <li>
                <span className="icon">
                  <Upload size={18} />
                </span>
                <div>
                  <b>Guarda tu historial</b>
                  <span>
                    Revisa cada sesión y tu progreso por ejercicio. Los videos subidos no se
                    conservan.
                  </span>
                </div>
              </li>
            </ul>
          </div>
          <aside className="limits">
            <h3>
              <Info size={18} /> Alcances y limitaciones
            </h3>
            <ul>
              <li>
                Es una herramienta de apoyo: no sustituye la supervisión de un entrenador
                profesional.
              </li>
              <li>
                Analiza los {exercises.length} ejercicios del catálogo, sin carga o con mancuernas.
              </li>
              <li>
                Cada vista evalúa aspectos distintos; la ficha de cada ejercicio indica la
                recomendada.
              </li>
              <li>
                Si una articulación no se ve con claridad, no se evalúa en lugar de suponer un
                error.
              </li>
              <li>Con una sola cámara, la profundidad es una estimación, no una medición.</li>
            </ul>
          </aside>
        </div>
      </section>

      <section className="section tight">
        <div className="container">
          <div className="cta-band">
            <div>
              <span className="eyebrow on-dark">Empieza hoy</span>
              <h2>¿Listo para revisar tu técnica?</h2>
              <p>Crea tu cuenta gratis para guardar tus evaluaciones y seguir tu progreso.</p>
            </div>
            <Link className="btn btn-primary btn-lg" to="/registro">
              Crear cuenta <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
