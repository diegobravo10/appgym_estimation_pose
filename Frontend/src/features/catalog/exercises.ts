/*
 * Catálogo de ejercicios de APPGYM.
 *
 * Fuente de verdad mientras no exista GET /api/v1/exercises (Etapa 4 del plan):
 *  - Ejercicios: gym3d.domain.Exercise (4 ejercicios del dataset multivista).
 *  - Reglas por vista: artifacts/feedback/reglas_v9/rules.json (54 reglas, 2026-12-28: una por ejercicio, vista y
 *    error, validadas contra el error confirmado; gym3d scripts/retro_conjunta_v9.py). Fuentes de cada criterio y
 *    comprobación de este catálogo: docs/REGLAS_BIOMECANICAS.html de gym3d.
 *  - Videos: informativos en Frontend/video/, convertidos con scripts/prepare-reference-videos.sh.
 *
 * Para agregar un ejercicio: añadir una entrada aquí y sus tres videos. No se necesita
 * código específico por ejercicio.
 */
import type { CameraView, ExerciseConfig, ExerciseViewConfig, ValidatedRule } from './types';

function view(slug: string, name: CameraView, rules: ValidatedRule[], cameraSetup: string) {
  const file = { front: 'frontal', side: 'lateral', diagonal: 'diagonal' }[name];
  return {
    video: `/videos/reference/${slug}/${file}.mp4`,
    poster: `/videos/reference/${slug}/${file}.jpg`,
    rules,
    cameraSetup,
  } satisfies ExerciseViewConfig;
}

const FRONT_SETUP =
  'Coloca la cámara frente a ti, a la altura de la cadera, a unos 2,5–3 m. Deben verse la cabeza y los pies.';
const SIDE_SETUP =
  'Coloca la cámara a tu costado, perpendicular a tu cuerpo, a la altura de la cadera y a unos 2,5–3 m.';
const DIAGONAL_SETUP =
  'Coloca la cámara a unos 45° entre el frente y el costado, a la altura de la cadera y a unos 2,5–3 m.';
const FLOOR_SIDE_SETUP =
  'Coloca la cámara a tu costado, a unos 50–100 cm del suelo y a unos 2–2,5 m, para ver el cuerpo completo de la cabeza a los pies.';

const squatProfundidad = {
  ruleId: 'squat_profundidad',
  message: 'Baja más la cadera, hasta que los muslos queden al menos paralelos al piso.',
};
const squatTronco = { ruleId: 'squat_tronco', message: 'Mantén el pecho más erguido.' };
const squatTalones = {
  ruleId: 'squat_talones',
  message: 'Mantén los talones apoyados en el piso.',
};
const squatValgo = {
  ruleId: 'squat_valgo',
  message: 'Empuja las rodillas hacia afuera, alineadas con la punta de los pies.',
};
const squatRodillasAfuera = {
  ruleId: 'squat_rodillas_afuera',
  message: 'No abras de más las rodillas; que sigan la dirección de la punta de los pies.',
};
const squatPiesJuntos = {
  ruleId: 'squat_pies_juntos',
  message: 'Separa los pies al ancho de los hombros.',
};
const squatPiesAbiertos = {
  ruleId: 'squat_pies_abiertos',
  message: 'Junta un poco los pies, al ancho de los hombros.',
};
const squatPiesEscalonados = {
  ruleId: 'squat_pies_escalonados',
  message: 'Coloca los pies a la misma altura, uno al lado del otro.',
};
const pushupProfundidad = {
  ruleId: 'pushup_profundidad',
  message: 'Baja más el pecho, hasta acercarlo al piso.',
};
const pushupCodosAbiertos = {
  ruleId: 'pushup_codos_abiertos',
  message: 'Acerca más los codos al cuerpo.',
};
const pushupCaderaAlta = {
  ruleId: 'pushup_cadera_alta',
  message: 'Baja la cadera; mantén el cuerpo en línea recta.',
};
const pushupCaderaHundida = {
  ruleId: 'pushup_cadera_hundida',
  message: 'Aprieta el abdomen; no dejes caer la cadera.',
};
const pushupExtension = {
  ruleId: 'pushup_extension',
  message: 'Estira los brazos al subir, sin bloquear los codos.',
};
const tricepCodosAbiertos = {
  ruleId: 'tricep_codos_abiertos',
  message: 'Junta los codos; no los abras hacia los lados.',
};
const tricepDesvioLateral = {
  ruleId: 'tricep_desvio_lateral',
  message: 'Mantén la mancuerna centrada detrás de la cabeza; no la dejes ir a un lado.',
};
const tricepBrazoEstable = {
  ruleId: 'tricep_brazo_estable',
  message: 'Fija los codos; que no se muevan durante el ejercicio.',
};
const tricepBrazoVertical = {
  ruleId: 'tricep_brazo_vertical',
  message: 'Sube los codos: el brazo debe apuntar hacia arriba.',
};
const tricepExtension = {
  ruleId: 'tricep_extension',
  message: 'Estira los codos arriba, sin bloquearlos.',
};
const tricepFlexion = {
  ruleId: 'tricep_flexion',
  message: 'Baja más la mancuerna por detrás de la cabeza, hasta doblar los codos a 90 grados.',
};
const tricepTronco = {
  ruleId: 'tricep_tronco',
  message: 'Mantén el tronco quieto y el abdomen firme.',
};
const pressExtension = {
  ruleId: 'press_extension',
  message: 'Extiende completamente los brazos arriba.',
};
const pressAltura = {
  ruleId: 'press_altura',
  message: 'Sube las mancuernas hasta arriba de la cabeza.',
};
const pressBajada = {
  ruleId: 'press_bajada',
  message: 'Baja las mancuernas hasta la altura de los hombros.',
};
const pressAntebrazo = {
  ruleId: 'press_antebrazo',
  message: 'Mantén los antebrazos verticales, la mancuerna sobre el codo.',
};
const pressSimetria = { ruleId: 'press_simetria', message: 'Sube ambos brazos a la par.' };
const pressLumbar = {
  ruleId: 'press_lumbar',
  message: 'No arquees la espalda; aprieta glúteos y abdomen.',
};
// Comprobación fija de gym3d.app.live (STANCE_RULE_ID), no de rules.json.
const squatPiesAlineados = {
  ruleId: 'squat_pies_alineados',
  message: 'Coloca los pies a la par, a la misma altura; no adelantes un pie.',
};

export const exercises: ExerciseConfig[] = [
  {
    slug: 'sentadilla',
    code: 'bodyweight_squat',
    name: 'Sentadilla',
    category: 'Piernas',
    level: 'Principiante',
    muscles: ['Cuádriceps', 'Glúteos', 'Isquiotibiales', 'Core'],
    cardDescription:
      'Sentadilla sin peso. Aprende a coordinar cadera, rodillas y tobillos con el tronco estable.',
    description:
      'La sentadilla con el peso corporal es un ejercicio compuesto del tren inferior. Una buena ejecución combina flexión de cadera y de rodillas, con los talones apoyados y el tronco estable, hasta que los muslos queden al menos paralelos al piso.',
    steps: [
      {
        title: 'Posición inicial',
        description:
          'Pies al ancho de los hombros, puntas ligeramente hacia afuera, mirada al frente.',
      },
      {
        title: 'Descenso',
        description:
          'Lleva la cadera hacia atrás y abajo mientras doblas las rodillas, sin levantar los talones.',
      },
      {
        title: 'Profundidad',
        description:
          'Baja hasta que los muslos queden al menos paralelos al piso, con las rodillas alineadas con los pies.',
      },
      {
        title: 'Ascenso',
        description:
          'Empuja el piso con todo el pie y extiende cadera y rodillas a la vez hasta quedar de pie.',
      },
    ],
    safety: [
      'Detente si sientes dolor en rodillas o espalda.',
      'Mantén los talones apoyados durante todo el movimiento.',
      'Trabaja en un rango que puedas controlar sin perder la postura del tronco.',
    ],
    joints: ['Hombros', 'Caderas', 'Rodillas', 'Tobillos'],
    // Vista con mayor exactitud con personas no vistas (dataset v5, 40 personas): frontal 0.79, lateral 0.61.
    recommendedView: 'front',
    synchronized: false,
    views: {
      front: view(
        'sentadilla',
        'front',
        [
          squatProfundidad,
          squatTronco,
          squatTalones,
          squatValgo,
          squatRodillasAfuera,
          squatPiesJuntos,
          squatPiesAbiertos,
          squatPiesEscalonados,
        ],
        FRONT_SETUP,
      ),
      side: view(
        'sentadilla',
        'side',
        [squatProfundidad, squatTronco, squatTalones, squatPiesJuntos, squatPiesAlineados],
        SIDE_SETUP,
      ),
      diagonal: view(
        'sentadilla',
        'diagonal',
        [
          squatProfundidad,
          squatTronco,
          squatTalones,
          squatValgo,
          squatPiesJuntos,
          squatPiesAbiertos,
          squatPiesEscalonados,
        ],
        DIAGONAL_SETUP,
      ),
    },
  },
  {
    slug: 'extension-triceps',
    code: 'standing_overhead_tricep_extension',
    name: 'Extensión de tríceps sobre la cabeza',
    category: 'Brazos',
    level: 'Principiante',
    muscles: ['Tríceps', 'Hombros', 'Core'],
    cardDescription:
      'De pie, con mancuerna. Mantén los brazos verticales y los codos fijos mientras extiendes.',
    description:
      'La extensión de tríceps de pie sobre la cabeza trabaja el tríceps en posición de estiramiento. Los brazos permanecen verticales y cerca de la cabeza; solo se mueven los antebrazos, flexionando y extendiendo los codos.',
    steps: [
      {
        title: 'Posición inicial',
        description:
          'De pie, sujeta la mancuerna con ambas manos y elévala por encima de la cabeza con los brazos extendidos.',
      },
      {
        title: 'Bajada',
        description:
          'Flexiona los codos y baja la mancuerna por detrás de la cabeza, con los codos apuntando al techo.',
      },
      {
        title: 'Extensión',
        description:
          'Extiende los codos hasta estirar los brazos, sin bloquearlos y sin mover la parte superior del brazo.',
      },
    ],
    safety: [
      'Usa un peso que puedas controlar sin arquear la espalda baja.',
      'Mantén el abdomen activo para no compensar con el tronco.',
      'Sujeta la mancuerna con firmeza: pasa por encima de la cabeza.',
    ],
    joints: ['Hombros', 'Codos', 'Muñecas', 'Caderas'],
    recommendedView: 'front',
    synchronized: false,
    views: {
      front: view(
        'extension-triceps',
        'front',
        [
          tricepCodosAbiertos,
          tricepDesvioLateral,
          tricepBrazoEstable,
          tricepExtension,
          tricepFlexion,
        ],
        FRONT_SETUP,
      ),
      side: view(
        'extension-triceps',
        'side',
        [tricepBrazoVertical, tricepExtension, tricepFlexion, tricepTronco],
        SIDE_SETUP,
      ),
      diagonal: view(
        'extension-triceps',
        'diagonal',
        [tricepBrazoVertical, tricepExtension, tricepFlexion],
        DIAGONAL_SETUP,
      ),
    },
  },
  {
    slug: 'flexiones',
    code: 'push_up',
    name: 'Flexiones de pecho',
    category: 'Pecho',
    level: 'Principiante',
    muscles: ['Pectoral', 'Tríceps', 'Hombros', 'Core'],
    cardDescription:
      'Lagartijas con el cuerpo en línea recta. Controla la profundidad, la cadera y los codos.',
    description:
      'Las flexiones de pecho trabajan pectoral, tríceps y hombros mientras el core mantiene el cuerpo en una línea recta desde la cabeza hasta los talones. El pecho baja hasta cerca del piso con los codos cerca del cuerpo.',
    steps: [
      {
        title: 'Posición inicial',
        description:
          'Manos apoyadas un poco más abiertas que los hombros, brazos extendidos y cuerpo en línea recta.',
      },
      {
        title: 'Bajada',
        description:
          'Flexiona los codos y baja el pecho hacia el piso sin dejar caer ni levantar la cadera.',
      },
      {
        title: 'Empuje',
        description: 'Empuja el piso hasta extender los brazos, manteniendo la línea del cuerpo.',
      },
    ],
    safety: [
      'Si no puedes mantener la línea del cuerpo, apoya las rodillas.',
      'Evita abrir los codos a 90° del tronco.',
      'Detente si sientes molestias en hombros o muñecas.',
    ],
    joints: ['Hombros', 'Codos', 'Muñecas', 'Caderas', 'Tobillos'],
    // Modelo v8 (63 personas, personas no vistas): diagonal 0.78, lateral 0.77, frontal 0.68.
    recommendedView: 'diagonal',
    synchronized: false,
    views: {
      front: view(
        'flexiones',
        'front',
        [pushupProfundidad, pushupCaderaAlta, pushupExtension],
        FRONT_SETUP,
      ),
      side: view(
        'flexiones',
        'side',
        [
          pushupProfundidad,
          pushupCodosAbiertos,
          pushupCaderaAlta,
          pushupCaderaHundida,
          pushupExtension,
        ],
        FLOOR_SIDE_SETUP,
      ),
      diagonal: view(
        'flexiones',
        'diagonal',
        [pushupProfundidad, pushupCaderaAlta, pushupExtension],
        DIAGONAL_SETUP,
      ),
    },
  },
  {
    slug: 'press-militar',
    code: 'standing_dumbbell_shoulder_press',
    name: 'Press militar de pie con mancuernas',
    category: 'Hombros',
    level: 'Principiante',
    muscles: ['Deltoides', 'Tríceps', 'Trapecio', 'Core'],
    cardDescription:
      'De pie, una mancuerna en cada mano. Empuja hasta extender los brazos con los antebrazos verticales.',
    description:
      'El press militar de pie con mancuernas desarrolla los hombros y el tríceps. Las mancuernas suben desde la altura de los hombros hasta por encima de la cabeza, con los antebrazos verticales y el tronco estable.',
    steps: [
      {
        title: 'Posición inicial',
        description:
          'De pie, mancuernas a la altura de los hombros, palmas al frente y antebrazos verticales.',
      },
      {
        title: 'Empuje',
        description:
          'Empuja las mancuernas hacia arriba hasta extender por completo los brazos sobre la cabeza.',
      },
      {
        title: 'Bajada',
        description:
          'Baja de forma controlada hasta la altura de los hombros, manteniendo la mancuerna sobre el codo y los codos un poco hacia adelante (unos 45°), no abiertos en cruz.',
      },
    ],
    safety: [
      'No arquees la espalda baja para subir el peso.',
      'Cuidado al bajar: no abras los codos en línea con los hombros (brazos en cruz); llévalos unos 45° hacia adelante.',
      'Mantén las rodillas ligeramente flexionadas y el abdomen activo.',
      'Reduce la carga si no puedes extender por completo los brazos.',
    ],
    joints: ['Hombros', 'Codos', 'Muñecas', 'Caderas'],
    // Modelo v8 (63 personas, personas no vistas): frontal 0.78, diagonal 0.73, lateral 0.62.
    recommendedView: 'front',
    synchronized: false,
    views: {
      front: view(
        'press-militar',
        'front',
        [pressExtension, pressAltura, pressBajada, pressAntebrazo, pressSimetria],
        FRONT_SETUP,
      ),
      side: view('press-militar', 'side', [pressAltura, pressBajada, pressLumbar], SIDE_SETUP),
      diagonal: view(
        'press-militar',
        'diagonal',
        [pressExtension, pressAltura, pressBajada, pressLumbar],
        DIAGONAL_SETUP,
      ),
    },
  },
];

export function getExercise(slug: string | undefined): ExerciseConfig | undefined {
  return exercises.find((exercise) => exercise.slug === slug);
}

/** Reglas únicas de un ejercicio (para "Errores que APPGYM puede detectar"). */
export function detectableErrors(exercise: ExerciseConfig) {
  const byRule = new Map<string, { message: string; views: CameraView[] }>();
  for (const [name, config] of Object.entries(exercise.views) as [CameraView, ExerciseViewConfig][])
    for (const rule of config.rules) {
      const entry = byRule.get(rule.ruleId) ?? { message: rule.message, views: [] };
      entry.views.push(name);
      byRule.set(rule.ruleId, entry);
    }
  return [...byRule.entries()].map(([ruleId, entry]) => ({ ruleId, ...entry }));
}

/** Imagen representativa (fotograma de la vista recomendada del entrenador). */
export function posterOf(exercise: ExerciseConfig) {
  return exercise.views[exercise.recommendedView].poster;
}
