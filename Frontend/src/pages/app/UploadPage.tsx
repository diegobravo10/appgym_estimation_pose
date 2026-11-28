import { AlertCircle, FileVideo, Loader2, ScanLine, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ServerStatus from '../../components/ServerStatus';
import { useHealth } from '../../features/analysis/useHealth';
import { exercises, getExercise } from '../../features/catalog/exercises';
import { ExercisePicker, ViewPicker } from '../../features/catalog/Pickers';
import { apiFetch } from '../../services/api/client';
import type { Job, ViewChoice } from '../../services/api/types';
import { uploadVideo } from '../../services/api/upload';

const MAX_MB = 200;
const ACCEPT = '.mp4,.mov,.m4v,.webm,.avi,.mkv,video/*';

const JOB_TEXT: Record<Job['status'], string> = {
  queued: 'En cola…',
  loading: 'Cargando modelos de análisis…',
  processing: 'Analizando repeticiones…',
  done: 'Listo',
  error: 'Error',
};

export default function UploadPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { health, state } = useHealth();
  const [slug, setSlug] = useState(
    getExercise(params.get('ejercicio') ?? '')?.slug ?? exercises[0].slug,
  );
  const exercise = getExercise(slug)!;
  const [view, setView] = useState<ViewChoice>(exercise.recommendedView);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<number | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Consulta el avance cada segundo hasta que termina.
  useEffect(() => {
    if (!job || job.status === 'done' || job.status === 'error') return;
    const timer = window.setTimeout(
      () =>
        apiFetch<Job>(`/jobs/${job.id}`)
          .then(setJob)
          .catch((caught) => setError(caught.message)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [job]);

  useEffect(() => {
    if (job?.status === 'done' && job.evaluation_id)
      navigate(`/app/historial/${job.evaluation_id}`);
  }, [job, navigate]);

  const pick = (candidate: File | undefined) => {
    setError('');
    if (!candidate) return;
    if (
      !candidate.type.startsWith('video/') &&
      !/\.(mp4|mov|m4v|webm|avi|mkv)$/i.test(candidate.name)
    )
      return setError('Ese archivo no es un video.');
    if (candidate.size > MAX_MB * 1024 * 1024) return setError(`El video supera ${MAX_MB} MB.`);
    setFile(candidate);
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    pick(event.dataTransfer.files[0]);
  };

  const send = async () => {
    if (!file) return;
    setError('');
    setSent(0);
    const form = new FormData();
    form.append('exercise', slug);
    form.append('view', view);
    form.append('file', file);
    try {
      setJob(await uploadVideo(form, setSent));
    } catch (caught) {
      setError((caught as Error).message);
      setSent(null);
    }
  };

  const choose = (next: string) => {
    setSlug(next);
    setView(getExercise(next)!.recommendedView);
  };

  const busy = sent !== null && job?.status !== 'error';
  const failedJob = job?.status === 'error';

  return (
    <div className="page-enter">
      <header className="app-header">
        <div>
          <h1>Subir un video</h1>
          <p>
            APPGYM lo analiza con el mismo procedimiento que el modo en vivo. El archivo se borra al
            terminar.
          </p>
        </div>
        <ServerStatus state={state} />
      </header>

      <div className="setup-grid">
        <div className="stack">
          <section>
            <h2 className="step-title">
              <i>1</i> Ejercicio del video
            </h2>
            <ExercisePicker value={slug} onChange={choose} />
          </section>
          <section>
            <h2 className="step-title">
              <i>2</i> ¿Desde dónde se grabó?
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
              <i>3</i> Video
            </h2>
            {!file ? (
              <label
                className={`dropzone ${over ? 'over' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={drop}
              >
                <span className="empty-icon">
                  <Upload size={26} />
                </span>
                <b>Arrastra tu video o haz clic</b>
                <small>MP4, MOV o WEBM · hasta {MAX_MB} MB y 3 minutos</small>
                <input
                  ref={input}
                  type="file"
                  accept={ACCEPT}
                  hidden
                  onChange={(event) => pick(event.target.files?.[0])}
                />
              </label>
            ) : (
              <div className="card file-preview">
                <video src={preview} muted playsInline preload="metadata" />
                <div>
                  <b>
                    <FileVideo size={15} /> {file.name}
                  </b>
                  <span>{(file.size / 1024 / 1024).toFixed(1)} MB</span>
                  {!busy && (
                    <p>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setFile(null)}
                        style={{ marginTop: 10 }}
                      >
                        <X size={14} /> Cambiar
                      </button>
                    </p>
                  )}
                </div>
              </div>
            )}

            {busy && (
              <div className="job">
                <div className="job-head">
                  {job ? <ScanLine size={22} /> : <Loader2 size={22} className="spin" />}
                  <div>
                    <b>{job ? JOB_TEXT[job.status] : 'Subiendo video…'}</b>
                    <span>
                      {job
                        ? `${job.repetitions} repeticiones detectadas`
                        : `${Math.round((sent ?? 0) * 100)} % enviado`}
                    </span>
                  </div>
                </div>
                <div className="progress">
                  <span
                    style={{ width: `${Math.round(100 * (job ? job.progress : (sent ?? 0)))}%` }}
                  />
                </div>
              </div>
            )}

            {(error || failedJob) && (
              <p className="alert error">
                <AlertCircle size={16} /> {error || job?.error}
              </p>
            )}

            {!busy && (
              <button className="btn btn-primary btn-lg btn-block" disabled={!file} onClick={send}>
                <ScanLine size={18} /> Analizar video
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
