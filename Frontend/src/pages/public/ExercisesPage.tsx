import ExerciseCard from '../../features/catalog/ExerciseCard';
import { exercises } from '../../features/catalog/exercises';

export default function ExercisesPage() {
  return (
    <section className="section page-enter">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">Catálogo</span>
            <h1 className="title">Ejercicios compatibles</h1>
            <p>
              Cada ejercicio incluye la ejecución de un entrenador en tres perspectivas, los errores
              que APPGYM puede corregir y cómo colocar la cámara.
            </p>
          </div>
        </div>
        <div className="exercise-grid">
          {exercises.map((exercise) => (
            <ExerciseCard key={exercise.slug} exercise={exercise} />
          ))}
        </div>
      </div>
    </section>
  );
}
