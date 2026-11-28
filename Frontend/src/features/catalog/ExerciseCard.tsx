import { ArrowUpRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { posterOf } from './exercises';
import { VIEW_LABELS, VIEW_ORDER, type ExerciseConfig } from './types';

/** Tarjeta del catálogo: fotograma del entrenador; al pasar el cursor reproduce el video. */
export default function ExerciseCard({ exercise }: { exercise: ExerciseConfig }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [hovered, setHovered] = useState(false);
  const evaluable = VIEW_ORDER.filter((view) => exercise.views[view].rules.length > 0);

  const enter = () => {
    if (!matchMedia('(hover: hover)').matches) return;
    setHovered(true);
    ref.current?.play().catch(() => undefined);
  };
  const leave = () => {
    ref.current?.pause();
    if (ref.current) ref.current.currentTime = 0;
  };

  return (
    <article className="exercise-card" onMouseEnter={enter} onMouseLeave={leave}>
      <div className="exercise-media">
        <img src={posterOf(exercise)} alt="" loading="lazy" />
        {hovered && (
          <video
            ref={ref}
            className={ready ? 'ready' : ''}
            src={exercise.views[exercise.recommendedView].video}
            muted
            loop
            playsInline
            autoPlay
            onPlaying={() => setReady(true)}
          />
        )}
        <span className="chip yellow">{exercise.category}</span>
        <div className="exercise-overlay">
          <h3>{exercise.name}</h3>
          <p>{exercise.cardDescription}</p>
        </div>
      </div>
      <div className="exercise-foot">
        <span className="views">
          <b>{evaluable.map((view) => VIEW_LABELS[view]).join(' · ')}</b>
          {evaluable.length === 1 ? 'vista con correcciones' : 'vistas con correcciones'}
        </span>
        <Link
          className="card-link btn btn-ghost on-dark btn-sm"
          to={`/ejercicios/${exercise.slug}`}
          aria-label={`Ver ${exercise.name}`}
        >
          Ver <ArrowUpRight size={16} />
        </Link>
      </div>
    </article>
  );
}
