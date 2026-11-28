import { Sparkles } from 'lucide-react';
import type { ViewChoice } from '../../services/api/types';
import { exercises, posterOf } from './exercises';
import { VIEW_LABELS, VIEW_ORDER, type ExerciseConfig } from './types';

export function ExercisePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (slug: string) => void;
}) {
  return (
    <div className="pick-grid" role="group" aria-label="Ejercicio">
      {exercises.map((exercise) => (
        <button
          key={exercise.slug}
          type="button"
          className="pick"
          aria-pressed={value === exercise.slug}
          onClick={() => onChange(exercise.slug)}
        >
          <img src={posterOf(exercise)} alt="" loading="lazy" />
          <span>{exercise.name}</span>
        </button>
      ))}
    </div>
  );
}

type ViewProps = {
  exercise: ExerciseConfig;
  value: ViewChoice;
  onChange: (view: ViewChoice) => void;
  autoAvailable: boolean;
};

/** Vista de cámara: cada una evalúa reglas distintas (rules.json), así que se informa cuántas. */
export function ViewPicker({ exercise, value, onChange, autoAvailable }: ViewProps) {
  return (
    <div className="option-list" role="group" aria-label="Vista de la cámara">
      {VIEW_ORDER.map((view) => {
        const rules = exercise.views[view].rules.length;
        return (
          <button
            key={view}
            type="button"
            className="option"
            aria-pressed={value === view}
            onClick={() => onChange(view)}
          >
            <span className="radio" />
            <div>
              <b>
                {VIEW_LABELS[view]}
                {view === exercise.recommendedView && (
                  <span className="chip yellow">Recomendada</span>
                )}
              </b>
              <small>
                {rules > 0
                  ? `Corrige ${rules} ${rules === 1 ? 'aspecto' : 'aspectos'} de la técnica`
                  : 'Cuenta repeticiones y compara con el entrenador; sin reglas de corrección'}
              </small>
            </div>
          </button>
        );
      })}
      {autoAvailable && (
        <button
          type="button"
          className="option"
          aria-pressed={value === 'auto'}
          onClick={() => onChange('auto')}
        >
          <span className="radio" />
          <div>
            <b>
              Automática <Sparkles size={14} />
            </b>
            <small>APPGYM deduce la vista de tu cuerpo en los primeros segundos</small>
          </div>
        </button>
      )}
    </div>
  );
}
