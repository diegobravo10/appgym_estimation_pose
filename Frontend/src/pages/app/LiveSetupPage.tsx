import { AlertCircle, Camera, Lightbulb, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ServerStatus from '../../components/ServerStatus';
import { useHealth } from '../../features/analysis/useHealth';
import {
  checkBrowserVoices,
  setServerVoice,
  setVoicePreference,
  speak,
  unlockVoice,
  VOICE_HELP,
  voicePreference,
  type VoiceStatus,
} from '../../features/analysis/voice';
import { exercises, getExercise } from '../../features/catalog/exercises';
import { ExercisePicker, ViewPicker } from '../../features/catalog/Pickers';
import { VIEW_LABELS } from '../../features/catalog/types';
import type { ViewChoice } from '../../services/api/types';

export default function LiveSetupPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { health, state } = useHealth();
  const [slug, setSlug] = useState(
    getExercise(params.get('ejercicio') ?? '')?.slug ?? exercises[0].slug,
  );
  const exercise = getExercise(slug)!;
  const [view, setView] = useState<ViewChoice>(exercise.recommendedView);
  const [voice, setVoice] = useState(voicePreference());
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus | null>(null);

  const serverVoice = health?.voice === 'cartesia';

  useEffect(() => {
    void checkBrowserVoices().then(setVoiceStatus);
  }, []);
  useEffect(() => setServerVoice(health?.voice), [health]);

  // Con Cartesia en el servidor no hacen falta voces instaladas en el navegador.
  const canSpeak = serverVoice || voiceStatus === 'ok' || voiceStatus === 'no-spanish';
  const voiceOn = voice && canSpeak;

  const choose = (next: string) => {
    setSlug(next);
    setView(getExercise(next)!.recommendedView);
  };

  const start = () => {
    setVoicePreference(voice);
    if (voiceOn) unlockVoice();
    navigate(
      `/app/en-vivo/sesion?ejercicio=${slug}&vista=${view}&camara=${facing}&voz=${voiceOn ? 1 : 0}`,
    );
  };

  const offline = state === 'offline' || state === 'error';

  return (
    <div className="page-enter">
      <header className="app-header">
        <div>
          <h1>Analizar en vivo</h1>
          <p>Prepara tu sesión: elige el ejercicio y desde dónde te verá la cámara.</p>
        </div>
        <ServerStatus state={state} />
      </header>

      <div className="setup-grid">
        <div className="stack">
          <section>
            <h2 className="step-title">
              <i>1</i> Ejercicio
            </h2>
            <ExercisePicker value={slug} onChange={choose} />
          </section>
          <section>
            <h2 className="step-title">
              <i>2</i> Vista de la cámara
            </h2>
            <ViewPicker
              exercise={exercise}
              value={view}
              onChange={setView}
              autoAvailable={health?.engine.auto_view ?? false}
            />
          </section>
        </div>

        <aside className="setup-aside">
          <div className="card card-pad">
            <h2 className="step-title">
              <i>3</i> Antes de empezar
            </h2>
            <div className="toggle">
              <span>
                <Volume2 size={15} /> Correcciones por voz
                <small>
                  {serverVoice
                    ? 'Voz natural (Cartesia) tras cada repetición'
                    : canSpeak
                      ? 'Voz del navegador tras cada repetición'
                      : 'No disponible en este navegador'}
                </small>
              </span>
              <button
                className="switch"
                role="switch"
                aria-checked={voiceOn}
                aria-label="Correcciones por voz"
                disabled={!canSpeak}
                onClick={() => setVoice((v) => !v)}
              />
            </div>
            {!serverVoice && voiceStatus && voiceStatus !== 'ok' && health && (
              <p className={`alert ${canSpeak ? '' : 'warn'}`}>
                <AlertCircle size={16} /> {VOICE_HELP[voiceStatus]}
              </p>
            )}
            {canSpeak && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  unlockVoice();
                  speak('Hola. Así sonarán tus correcciones.');
                }}
              >
                <Volume2 size={15} /> Probar voz
              </button>
            )}
            <div className="toggle">
              <span>
                Cámara
                <small>En el móvil puedes usar la trasera</small>
              </span>
              <div className="segmented">
                <button aria-pressed={facing === 'user'} onClick={() => setFacing('user')}>
                  Frontal
                </button>
                <button
                  aria-pressed={facing === 'environment'}
                  onClick={() => setFacing('environment')}
                >
                  Trasera
                </button>
              </div>
            </div>
            <ul className="tip-list">
              <li>
                <Lightbulb size={15} />
                {view === 'auto'
                  ? 'Colócate de frente, de lado o en diagonal: APPGYM lo detectará.'
                  : exercise.views[view].cameraSetup}
              </li>
              {exercise.code !== 'push_up' && (
                <li>
                  <Lightbulb size={15} /> Al empezar, quédate de pie y quieto 3 s para que APPGYM
                  mida la cámara.
                </li>
              )}
              <li>
                <Lightbulb size={15} /> Las imágenes se analizan en el servidor y no se guardan.
              </li>
            </ul>
            {offline && (
              <p className="alert error">
                <AlertCircle size={16} />
                {state === 'offline'
                  ? 'No hay conexión con el servidor de análisis. Inicia el backend para continuar.'
                  : `El motor de análisis falló al cargar: ${health?.engine.error ?? 'error desconocido'}`}
              </p>
            )}
            <button className="btn btn-primary btn-lg btn-block" onClick={start} disabled={offline}>
              <Camera size={18} /> Empezar · {exercise.name.split(' ')[0]}{' '}
              {view === 'auto' ? '' : `(${VIEW_LABELS[view].toLowerCase()})`}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
