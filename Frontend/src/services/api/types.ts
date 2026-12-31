/** Contrato con el backend FastAPI (Backend/app). */
import type { CameraView } from '../../features/catalog/types';

export type ViewChoice = CameraView | 'auto';

export type Health = {
  status: 'ok';
  engine: {
    state: 'idle' | 'loading' | 'ready' | 'error';
    error: string | null;
    gpu: string | null;
    depth_model: string;
    auto_view: boolean;
    models: string;
    rules: string;
  };
  voice: 'cartesia' | 'browser';
};

export type RepMessage = { rule_id: string; message: string; severity: number | null };

export type Repetition = {
  number: number;
  start_s: number;
  end_s: number;
  duration_s: number | null;
  view: CameraView;
  /** uncertain = el modelo no está seguro: no se dice bien ni mal, solo las indicaciones. */
  verdict: 'ok' | 'review' | 'uncertain';
  by_rule: boolean;
  /** Partes de la frase que se dice por voz (solo en vivo). */
  spoken?: string[] | null;
  messages: RepMessage[];
  trainer: {
    signal: string;
    pearson_r: number | null;
    peak_phase_pct: number | null;
    pct_out_of_band: number | null;
  } | null;
  technical: { p_bad: number | null; p_classifier: number | null; p_shape: number | null };
};

export type EvaluationItem = {
  id: string;
  exercise: string;
  view: ViewChoice;
  detected_view: CameraView | null;
  mode: 'live' | 'video';
  source_name: string | null;
  duration_s: number;
  repetitions: number;
  correct: number;
  /** Repeticiones sin veredicto (0 en evaluaciones anteriores al cambio). */
  uncertain?: number;
  created_at: string;
};

/** Indicación de la serie entera: error principal y otra posibilidad. */
export type SeriesAdvice = {
  main: { rule_id: string; message: string };
  second: { rule_id: string; message: string } | null;
};

export type EvaluationDetail = EvaluationItem & {
  summary: {
    setup_warnings?: string[];
    view_warning?: string | null;
    /** null = serie sin error claro; no existe en evaluaciones anteriores al cambio. */
    advice?: SeriesAdvice | null;
  };
  results: Repetition[];
};

export type Stats = {
  sessions: number;
  repetitions: number;
  correct: number;
  uncertain?: number;
  by_exercise: Record<
    string,
    { sessions: number; repetitions: number; correct: number; uncertain?: number; last: string }
  >;
};

export type Job = {
  id: string;
  status: 'queued' | 'loading' | 'processing' | 'done' | 'error';
  progress: number;
  repetitions: number;
  evaluation_id: string | null;
  error: string | null;
};
