import { Maximize, Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { VIEW_LABELS, VIEW_ORDER, type CameraView, type ExerciseConfig } from './types';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];

type Props = {
  exercise: ExerciseConfig;
  view: CameraView;
  onViewChange: (view: CameraView) => void;
};

/**
 * Ejecución del entrenador en tres perspectivas. Si el ejercicio declara `synchronized`,
 * conserva el instante al cambiar de vista; los videos actuales se grabaron por separado.
 */
export default function ReferencePlayer({ exercise, view, onViewChange }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const resumeAt = useRef(0);
  const [playing, setPlaying] = useState(true);
  const [rate, setRate] = useState(1);
  const source = exercise.views[view];
  const rules = source.rules.length;

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = rate;
  }, [rate]);

  const select = (next: CameraView) => {
    if (next === view) return;
    resumeAt.current = exercise.synchronized ? (videoRef.current?.currentTime ?? 0) : 0;
    onViewChange(next);
  };

  const onLoaded = () => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = rate;
    if (resumeAt.current > 0 && resumeAt.current < video.duration)
      video.currentTime = resumeAt.current;
    resumeAt.current = 0;
    if (playing) video.play().catch(() => setPlaying(false));
  };

  const toggle = () => {
    const video = videoRef.current;
    if (video) void (video.paused ? video.play() : video.pause());
  };

  const restart = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    void video.play();
  };

  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frameRef.current?.requestFullscreen?.();
  };

  return (
    <div className="player">
      <div ref={frameRef} className="player-frame">
        <video
          key={source.video}
          ref={videoRef}
          src={source.video}
          poster={source.poster}
          muted
          loop
          playsInline
          preload="metadata"
          onLoadedMetadata={onLoaded}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        <span className="hud top">
          Vista {VIEW_LABELS[view].toLowerCase()}
          {view === exercise.recommendedView && <span className="chip yellow">Recomendada</span>}
        </span>
        <div className="player-controls">
          <button onClick={toggle} aria-label={playing ? 'Pausar' : 'Reproducir'}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button onClick={restart} aria-label="Reiniciar">
            <RotateCcw size={17} />
          </button>
          <span className="spacer" />
          <label>
            <span className="sr-only">Velocidad</span>
            <select value={rate} onChange={(event) => setRate(Number(event.target.value))}>
              {SPEEDS.map((speed) => (
                <option key={speed} value={speed}>
                  {speed}×
                </option>
              ))}
            </select>
          </label>
          <button onClick={fullscreen} aria-label="Pantalla completa">
            <Maximize size={17} />
          </button>
        </div>
      </div>
      <div className="segmented on-dark" role="group" aria-label="Perspectiva">
        {VIEW_ORDER.map((name) => (
          <button key={name} onClick={() => select(name)} aria-pressed={view === name}>
            {VIEW_LABELS[name]}
          </button>
        ))}
      </div>
      <p className="player-note">
        <span className={`dot ${rules ? 'ok' : ''}`} />
        {rules
          ? `En esta vista APPGYM corrige ${rules} ${rules === 1 ? 'aspecto' : 'aspectos'} de tu técnica.`
          : 'Esta vista sirve para observar el movimiento; aún no tiene reglas de corrección validadas.'}
      </p>
    </div>
  );
}
