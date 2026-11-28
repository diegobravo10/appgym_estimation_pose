import { ArrowRight, Box, Camera, Gauge, MessageSquare, ScanLine, Split } from 'lucide-react';
import { Link } from 'react-router-dom';

const PIPELINE = [
  {
    icon: Camera,
    title: 'Captura',
    text: 'Tu navegador envía al servidor 15 imágenes por segundo de tu cámara, o se recorre el video que subiste al mismo ritmo.',
  },
  {
    icon: ScanLine,
    title: 'Pose humana',
    text: 'MediaPipe Pose localiza 33 puntos anatómicos con su visibilidad. Los puntos poco visibles no se evalúan.',
  },
  {
    icon: Box,
    title: 'Profundidad',
    text: 'Depth Anything V2 estima en la GPU la distancia de cada articulación a la cámara, para medir lo que una imagen plana no muestra.',
  },
  {
    icon: Split,
    title: 'Repeticiones y fases',
    text: 'La señal principal del ejercicio se divide en repeticiones: inicio, ida, punto extremo y retorno.',
  },
  {
    icon: Gauge,
    title: 'Evaluación',
    text: 'Un modelo entrenado con el dataset de la tesis y las reglas validadas deciden si la repetición necesita corrección.',
  },
  {
    icon: MessageSquare,
    title: 'Retroalimentación',
    text: 'La corrección más importante aparece en pantalla y se dice por voz justo al terminar la repetición.',
  },
];

export default function HowItWorksPage() {
  return (
    <div className="page-enter">
      <section className="section dark">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Cómo funciona</span>
              <h1 className="title">Del video a la corrección</h1>
              <p>
                El mismo análisis de la tesis corre en el servidor, tanto en vivo como con videos
                subidos, para que los resultados sean idénticos a los validados.
              </p>
            </div>
          </div>
          <ol className="pipeline">
            {PIPELINE.map(({ icon: Icon, title, text }, index) => (
              <li key={title}>
                <div className="step">
                  <span>PASO {String(index + 1).padStart(2, '0')}</span>
                  <Icon size={20} />
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section" id="recomendaciones">
        <div className="container split">
          <div>
            <span className="eyebrow">Antes de entrenar</span>
            <h2 className="title">Recomendaciones de uso</h2>
            <ul className="check-list">
              {[
                [
                  'Elige la vista recomendada',
                  'Es la que permite corregir más aspectos de cada ejercicio.',
                ],
                [
                  'Cámara estable y a la altura de la cadera',
                  'Debe verse todo tu cuerpo, de la cabeza a los pies.',
                ],
                [
                  'Quédate quieto 3 segundos al empezar',
                  'APPGYM mide la inclinación y la distancia de la cámara.',
                ],
                [
                  'Buena luz y sin otras personas',
                  'La pose es más precisa con contraste y sin oclusiones.',
                ],
              ].map(([title, text], index) => (
                <li key={title}>
                  <span className="icon">{index + 1}</span>
                  <div>
                    <b>{title}</b>
                    <span>{text}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <aside className="limits">
            <h3>Limitaciones</h3>
            <ul>
              <li>
                No sustituye la supervisión de un entrenador profesional ni el criterio médico.
              </li>
              <li>Con una sola cámara, la profundidad es una estimación, no una medición.</li>
              <li>
                Las oclusiones (un brazo detrás del cuerpo, ropa holgada) reducen la precisión.
              </li>
              <li>
                Solo se muestran correcciones respaldadas por reglas validadas o por la comparación
                con el entrenador.
              </li>
              <li>El servidor necesita una GPU para analizar en tiempo real.</li>
            </ul>
          </aside>
        </div>
      </section>

      <section className="section tight">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>Empieza por un ejercicio</h2>
              <p>Revisa la técnica del entrenador antes de tu primer análisis.</p>
            </div>
            <Link className="btn btn-primary btn-lg" to="/ejercicios">
              Ver ejercicios <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
