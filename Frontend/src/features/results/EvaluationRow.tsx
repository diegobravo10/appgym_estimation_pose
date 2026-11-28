import { Camera, ChevronRight, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EvaluationItem } from '../../services/api/types';
import { getExercise, posterOf } from '../catalog/exercises';
import { formatDateTime, formatDuration, viewText } from './format';

export default function EvaluationRow({ item }: { item: EvaluationItem }) {
  const exercise = getExercise(item.exercise);
  return (
    <Link to={`/app/historial/${item.id}`} className="eval-row">
      {exercise ? (
        <img className="thumb" src={posterOf(exercise)} alt="" />
      ) : (
        <span className="thumb" />
      )}
      <div>
        <h4>{exercise?.name ?? item.exercise}</h4>
        <div className="meta">
          <span>
            {item.mode === 'live' ? <Camera size={13} /> : <Upload size={13} />}
            {item.mode === 'live' ? 'En vivo' : 'Video'}
          </span>
          <span>{formatDateTime(item.created_at)}</span>
          <span className="hide-sm">Vista {viewText(item).toLowerCase()}</span>
          <span className="hide-sm">{formatDuration(item.duration_s)}</span>
        </div>
      </div>
      <div className="eval-score">
        <b>
          {item.correct}/{item.repetitions}
        </b>
        bien ejecutadas
      </div>
      <ChevronRight size={18} className="hide-sm" />
    </Link>
  );
}
