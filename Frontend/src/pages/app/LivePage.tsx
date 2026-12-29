import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  HelpCircle,
  Crosshair,
  ScanLine,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { LiveClient, type LiveEvent, type LiveState } from '../../features/analysis/liveClient';
import { drawSkeleton } from '../../features/analysis/skeleton';
import { CAMERA_ERRORS, useCamera } from '../../features/analysis/useCamera';
import { preloadVoice, speak, stopVoice } from '../../features/analysis/voice';
import { WaveStore } from '../../features/analysis/wave';
import WaveChart from '../../features/analysis/WaveChart';
import { getExercise } from '../../features/catalog/exercises';
import { VIEW_LABELS, VIEW_ORDER, type CameraView } from '../../features/catalog/types';
import RepCard from '../../features/results/RepCard';
import type { Repetition, ViewChoice } from '../../services/api/types';

type Phase = 'camera' | 'connecting' | 'loading' | 'running' | 'finishing' | 'empty' | 'failed';

const PHASE_PILL: Record<Phase, { text: string; tone: string }> = {
  camera: { text: 'Abriendo cámara', tone: 'loading' },
  connecting: { text: 'Conectando', tone: 'loading' },
  loading: { text: 'Cargando modelos', tone: 'warn loading' },
  running: { text: 'Analizando', tone: 'ok' },
  finishing: { text: 'Guardando', tone: 'loading' },
  empty: { text: 'Terminado', tone: '' },
  failed: { text: 'Sin conexión', tone: 'error' },
};

/** Respaldo si el servidor no envía la frase hablada. */
function spoken(rep: Repetition) {
  if (rep.spoken?.length) return rep.spoken;
  return [
    `${rep.number}.`,
    rep.verdict === 'ok'
      ? '¡Bien!'
      : (rep.messages[0]?.message ?? (rep.verdict === 'uncertain' ? '' : 'Revisa la técnica.')),
  ];
}

export default function LivePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const exercise = getExercise(params.get('ejercicio') ?? '');
  const viewParam = params.get('vista') ?? '';
  const view: ViewChoice | null =
    viewParam === 'auto' || VIEW_ORDER.includes(viewParam as CameraView)
      ? (viewParam as ViewChoice)
      : null;
  const facingParam = params.get('camara') === 'environment' ? 'environment' : 'user';

  const { videoRef, start, stop, active, error: cameraError, facing } = useCamera();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const clientRef = useRef<LiveClient | null>(null);
  const [phase, setPhase] = useState<Phase>('camera');
  const [failure, setFailure] = useState('');
  const [live, setLive] = useState<LiveState | null>(null);
  const [reps, setReps] = useState<Repetition[]>([]);
  const [flash, setFlash] = useState<Repetition | null>(null);
  const [voiceOn, setVoiceOn] = useState(params.get('voz') === '1');
  const voiceRef = useRef(voiceOn);
  const setupActive = useRef<boolean | null>(null);
  // Frases de inicio que envía el servidor: [instrucción inicial, "¡Comienza!"].
  const startPhrases = useRef<string[]>([]);
  const [started, setStarted] = useState(false);
  const [go, setGo] = useState(false);
  const [wave] = useState(() => new WaveStore());
  const [waveLabel, setWaveLabel] = useState<string | null>(null);

  voiceRef.current = voiceOn;

  // Evento del servidor → estado de la pantalla. Se guarda en una ref para que el cliente no cambie.
  const handler = useRef<(event: LiveEvent) => void>(() => undefined);
  handler.current = (event) => {
    switch (event.type) {
      case 'status':
        setPhase('loading');
        break;
      case 'ready':
        setPhase('running');
        startPhrases.current = event.phrases;
        if (voiceRef.current) {
          void speak(event.phrases[0]);
          void preloadVoice(event.phrases.slice(1));
        }
        // Sin medición de cámara (flexiones) se empieza de inmediato.
        if (!event.setup) setStarted(true);
        break;
      case 'ideal':
        wave.setIdeal(event);
        setWaveLabel(event.label);
        break;
      case 'state': {
        setLive(event);
        if (event.wave) wave.push(event.wave);
        if (canvasRef.current) drawSkeleton(canvasRef.current, event.landmarks);
        const nowActive = event.setup?.active ?? false;
        if (setupActive.current === true && !nowActive) {
          // Terminó la medición (o se agotó el tiempo): ya se cuentan repeticiones.
          setStarted(true);
          setGo(true);
          if (voiceRef.current) void speak(startPhrases.current[1] ?? '¡Comienza!');
        }
        setupActive.current = nowActive;
        break;
      }
      case 'rep': {
        const { type: _type, ...rep } = event;
        setReps((current) => [rep, ...current]);
        setFlash(rep);
        if (voiceRef.current) void speak(spoken(rep));
        break;
      }
      case 'summary':
        stop();
        if (event.evaluation_id)
          navigate(`/app/historial/${event.evaluation_id}`, { replace: true });
        else setPhase('empty');
        break;
      case 'error':
        setFailure(event.message);
        setPhase('failed');
        break;
      case 'closed':
        setPhase((current) =>
          current === 'finishing' || current === 'empty' ? 'empty' : 'failed',
        );
        setFailure((current) => current || 'Se perdió la conexión con el servidor de análisis.');
        break;
    }
  };

  useEffect(() => {
    if (!exercise || !view) return;
    void start(facingParam);
    return () => {
      clientRef.current?.close();
      clientRef.current = null;
      stop();
      stopVoice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!active || !video || !exercise || !view || clientRef.current) return;
    setPhase('connecting');
    const client = new LiveClient(video, (event) => handler.current(event));
    client.connect(exercise.slug, view);
    clientRef.current = client;
  }, [active, exercise, view, videoRef]);

  useEffect(() => {
    if (!go) return;
    const timer = window.setTimeout(() => setGo(false), 1600);
    return () => window.clearTimeout(timer);
  }, [go]);

  // La última repetición se destaca 4 s en el banner.
  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), 4000);
    return () => window.clearTimeout(timer);
  }, [flash]);

  if (!exercise || !view) return <Navigate to="/app/en-vivo" replace />;

  const sizeCanvas = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }
  };

  const finish = () => {
    setPhase('finishing');
    clientRef.current?.finish();
  };

  const toggleVoice = () => {
    if (voiceOn) stopVoice();
    setVoiceOn(!voiceOn);
  };

  const setup = live?.setup;
  const detectedView = live?.view
    ? VIEW_LABELS[live.view]
    : view === 'auto'
      ? 'Detectando…'
      : VIEW_LABELS[view];

  let guidance: { tone: string; icon: typeof ScanLine; text: string } | null = null;
  const measuring = phase === 'running' && !started && !!setup;
  if (phase === 'running' && live && !measuring && !go) {
    if (flash)
      guidance = {
        tone: flash.verdict,
        icon:
          flash.verdict === 'ok'
            ? CheckCircle2
            : flash.verdict === 'uncertain'
              ? HelpCircle
              : AlertTriangle,
        text:
          flash.verdict === 'ok'
            ? `Repetición ${flash.number}: ${flash.spoken?.[1] ?? '¡bien!'}`
            : (flash.messages[0]?.message ??
              (flash.verdict === 'uncertain'
                ? `Repetición ${flash.number} contada`
                : 'Revisa la técnica')),
      };
    else if (!live.pose)
      guidance = {
        tone: '',
        icon: ScanLine,
        text: 'No te veo bien: colócate de cuerpo completo frente a la cámara.',
      };
    else if (live.view_warning)
      guidance = {
        tone: 'review',
        icon: AlertTriangle,
        text: `La cámara parece estar en vista ${live.view_warning}.`,
      };
    else if (live.notice) guidance = { tone: '', icon: ScanLine, text: live.notice };
  }

  const pill = PHASE_PILL[phase];
  const latency = clientRef.current?.latency ?? 0;

  return (
    <div className="live">
      <div className="live-main">
        <div className={`stage ${facing === 'user' ? 'mirror' : ''}`}>
          <video ref={videoRef} muted playsInline onLoadedMetadata={sizeCanvas} />
          <canvas ref={canvasRef} />

          <span className="hud top">
            <span className="live-dot" /> {exercise.name}
          </span>
          <div className="stage-status">
            <span className={`pill ${pill.tone}`}>{pill.text}</span>
          </div>

          {cameraError ? (
            <div className="stage-message">
              <AlertTriangle size={32} color="var(--warn)" />
              <h2>No se pudo abrir la cámara</h2>
              <p>{CAMERA_ERRORS[cameraError]}</p>
              <button className="btn btn-primary" onClick={() => void start(facingParam)}>
                Reintentar
              </button>
            </div>
          ) : phase === 'failed' ? (
            <div className="stage-message">
              <AlertTriangle size={32} color="var(--error)" />
              <h2>El análisis se detuvo</h2>
              <p>{failure}</p>
              {reps.length > 0 && (
                <p>Las {reps.length} repeticiones analizadas quedaron guardadas en tu historial.</p>
              )}
              <Link className="btn btn-primary" to="/app/en-vivo">
                Volver a empezar
              </Link>
            </div>
          ) : phase === 'empty' ? (
            <div className="stage-message">
              <ScanLine size={32} color="var(--yellow)" />
              <h2>No se detectaron repeticiones</h2>
              <p>Asegúrate de que todo tu cuerpo se vea y haz repeticiones completas.</p>
              <Link className="btn btn-primary" to="/app/en-vivo">
                Intentar de nuevo
              </Link>
            </div>
          ) : (
            (phase === 'connecting' || phase === 'loading' || phase === 'camera') && (
              <div className="stage-message">
                <span className="spinner" />
                <p>
                  {phase === 'loading'
                    ? 'El servidor está cargando los modelos (unos segundos)…'
                    : pill.text + '…'}
                </p>
              </div>
            )
          )}

          {phase === 'running' && (
            <div className="rep-counter">
              <b>{live?.reps ?? 0}</b>
              <span>repeticiones</span>
            </div>
          )}
          {measuring && live && (
            <div className="countdown" role="status">
              {live.pose && (setup?.progress ?? 0) > 0 ? (
                <>
                  <b key={Math.ceil(3 * (1 - (setup?.progress ?? 0)))}>
                    {Math.max(1, Math.ceil(3 * (1 - (setup?.progress ?? 0))))}
                  </b>
                  <span>Quédate quieto</span>
                  <i style={{ width: `${Math.round(100 * (setup?.progress ?? 0))}%` }} />
                </>
              ) : (
                <>
                  <Crosshair size={40} />
                  <span>
                    {live.pose ? 'Quédate quieto 3 segundos' : 'Colócate de cuerpo completo'}
                  </span>
                  <small>{setup?.status}</small>
                </>
              )}
            </div>
          )}
          {go && (
            <div className="countdown go" role="status">
              <b>¡Comienza!</b>
            </div>
          )}
          {guidance && (
            <div className={`guidance ${guidance.tone}`} key={guidance.text}>
              <span className="g-icon">
                <guidance.icon size={20} />
              </span>
              {guidance.text}
            </div>
          )}
        </div>
        {phase === 'running' && <WaveChart store={wave} label={waveLabel} />}
      </div>

      <aside className="live-side">
        <Link to="/app/en-vivo" className="back">
          <ArrowLeft size={15} /> Cambiar ejercicio
        </Link>
        <div>
          <h2>{exercise.name}</h2>
          <p className="sub">Vista {detectedView.toLowerCase()}</p>
        </div>

        <div className="live-metrics">
          <div>
            <span>{live?.angle?.label ?? 'Ángulo'}</span>
            <b>{live?.angle ? `${Math.round(live.angle.value)}°` : '—'}</b>
          </div>
          <div>
            <span>Bien / total</span>
            <b>
              {reps.filter((r) => r.verdict === 'ok').length}/{reps.length}
            </b>
          </div>
        </div>

        {setup && (
          <div className="setup-box">
            <b>
              <Crosshair size={15} /> {setup.active ? 'Midiendo la cámara' : 'Cámara medida'}
            </b>
            <p>{setup.status}</p>
            {setup.warnings.length > 0 && (
              <ul>
                {setup.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="live-actions">
          <button className="btn btn-primary" onClick={finish} disabled={phase !== 'running'}>
            <Square size={15} /> Terminar y guardar
          </button>
          <button
            className="icon-btn"
            onClick={toggleVoice}
            aria-pressed={voiceOn}
            aria-label={voiceOn ? 'Silenciar voz' : 'Activar voz'}
            title={voiceOn ? 'Silenciar voz' : 'Activar voz'}
          >
            {voiceOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            className="icon-btn"
            onClick={() => clientRef.current?.remeasure()}
            disabled={phase !== 'running' || !setup}
            aria-label="Medir la cámara de nuevo"
            title="Medir la cámara de nuevo"
          >
            <Crosshair size={18} />
          </button>
        </div>

        <div className="feed">
          <span className="feed-title">Repeticiones</span>
          {reps.length === 0 ? (
            <p className="feed-empty">
              Cada repetición aparecerá aquí con su corrección al terminarla.
            </p>
          ) : (
            reps.map((rep) => <RepCard key={rep.number} rep={rep} />)
          )}
        </div>

        {live && (
          <p className="tech-line">
            pose {live.timings.pose_ms} ms · profundidad {live.timings.depth_ms} ms · ida y vuelta{' '}
            {Math.round(latency)} ms
          </p>
        )}
      </aside>
    </div>
  );
}
