/** Códigos de ejercicio del núcleo Python (gym3d.domain.Exercise). */
export type ExerciseCode =
  | 'bodyweight_squat'
  | 'standing_overhead_tricep_extension'
  | 'push_up'
  | 'standing_dumbbell_shoulder_press';

/** Vistas de cámara del dataset (gym3d.domain.CAMERA_VIEWS). */
export type CameraView = 'front' | 'side' | 'diagonal';

export const VIEW_ORDER: CameraView[] = ['front', 'side', 'diagonal'];

export const VIEW_LABELS: Record<CameraView, string> = {
  front: 'Frontal',
  side: 'Lateral',
  diagonal: 'Diagonal',
};

/** Regla biomecánica validada (artifacts/feedback/reglas_v1/rules.json). */
export type ValidatedRule = {
  ruleId: string;
  message: string;
};

export type ExerciseViewConfig = {
  video: string;
  poster: string;
  /** Reglas validadas para esta vista. Vacío = la vista no permite correcciones validadas. */
  rules: ValidatedRule[];
  /** Cómo colocar la cámara para esta vista. */
  cameraSetup: string;
};

export type ExerciseConfig = {
  slug: string;
  code: ExerciseCode;
  name: string;
  category: string;
  level: string;
  muscles: string[];
  cardDescription: string;
  description: string;
  steps: { title: string; description: string }[];
  safety: string[];
  /** Articulaciones que usa el análisis (ángulos y segmentación). */
  joints: string[];
  recommendedView: CameraView;
  /** true solo si las tres vistas se grabaron a la vez; permite conservar el instante al cambiar. */
  synchronized: boolean;
  views: Record<CameraView, ExerciseViewConfig>;
};
