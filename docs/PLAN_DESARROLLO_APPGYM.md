# Plan de desarrollo de la plataforma web APPGYM

> Documento generado a partir de una revisión del código existente (25-11-2026).
> Fuente de requisitos: `docs/REQUISITOS.txt`.
> Este plan **no** reemplaza la documentación científica de `gimnasio-asistente-mp/docs/`; la referencia y la consume.

---

## 1. Estado actual del proyecto

Se revisaron tres ubicaciones relevantes:

| Ubicación | Qué es | Estado |
|---|---|---|
| `TESIS/gimnasio-asistente-mp/` | Núcleo científico en Python (paquete `gym3d`, CLI `gym3d`) | **Activo**. 5 129 líneas, 26 archivos de pruebas (suite pasa). |
| `~/Documentos/archvios prueba/frontend2/` | Interfaz web **APPGYM** más reciente (React 19 + TS + Vite) | Funcional pero **desalineada**: usa ejercicios ya retirados (sentadilla con barra, curl de bíceps, peso muerto) y análisis 100 % en el navegador. |
| `~/Documentos/frontend-web/` | Prototipo anterior ("formfit-analyzer", Tailwind) | Obsoleto; superado por `frontend2`. |
| `TESIS/Frontend/` | Carpeta destino de la nueva plataforma | Contenía solo `promt.txt`. |

En el repositorio raíz `TESIS` hay cambios sin confirmar (código C++ anterior y `asistente-gimnasio-nuevo/` eliminados del árbol de trabajo). **No se tocaron.**

### 1.1 Núcleo Python (`gym3d`)

| Módulo | Contenido | Estado para la web |
|---|---|---|
| `capture/video.py` | Lectura de video con remuestreo de FPS | ✅ Reutilizable (videos subidos) |
| `pose/mediapipe_pose.py` | MediaPipe Pose **legacy** (`mp.solutions.pose`, complejidad 1, visibilidad ≥ 0,6) | ✅ Reutilizable |
| `biomechanics/features.py` | Ángulos y razones 2D/3D por ejercicio (`extract_features_2d`) | ✅ Reutilizable por frame |
| `biomechanics/smoothing.py`, `quality.py`, `camera_motion.py` | Suavizado de mediana, calidad de detección, movimiento de cámara | ✅ Reutilizable |
| `biomechanics/depth_features.py` | Profundidad relativa entre articulaciones (`DepthFeatureTracker`) | ✅ Reutilizable (experimental) |
| `depth/` | Depth Anything V2 Metric Indoor Small (FP16/392, 46 FPS en RTX 4070) y Metric3D v2 | ✅ Reutilizable; modelo debe quedar residente en GPU |
| `segmentation/repetitions.py` | Segmentación de repeticiones y fases (inicio/ida/extremo/retorno) | ⚠️ **Solo offline**: requiere la secuencia completa. Falta versión incremental para tiempo real |
| `biomechanics/technique.py` | Métricas descriptivas por repetición (sin umbrales fijos) | ✅ Reutilizable |
| `feedback/rules.py` + `artifacts/feedback/reglas_v1/rules.json` | **19 reglas validadas** con umbrales calibrados en repeticiones *good* | ✅ Reutilizable — base de las correcciones al usuario |
| `references/professional.py` + `artifacts/professional/entrenador_01/` | Curvas de referencia del entrenador, DTW, Pearson, banda normal | ✅ Reutilizable (comparación con referencia) |
| `ml/experiments.py` + `artifacts/models/produccion_*/` | 4 clasificadores *good/bad* (ensamble de árboles), uno por ejercicio | ⚠️ Existen los `.joblib`, pero **no hay función de inferencia** sobre un video nuevo; `app/demo.py` reentrena en cada llamada |
| `app/demo.py` | Flujo end-to-end "Analizar video" (clasificador + reglas + entrenador + video anotado) | ⚠️ Útil como guía, no como servicio |
| `realtime.py` | Solo **benchmark** paralelo pose + profundidad | ❌ No existe orquestador en vivo |
| `pipeline/batch.py` | Procesamiento reanudable por manifiesto → `frames.jsonl`, `repetitions.json`, `metadata.json` | ✅ Reutilizable para videos subidos (con un adaptador por video) |
| Clasificador de ejercicio / de perspectiva | — | ❌ **No existe** |
| Síntesis de voz | — (en Python no hay) | En `frontend2`: Web Speech API + servidor TTS Cartesia/ElevenLabs |
| API web | — | ❌ No existe; FastAPI, SQLAlchemy, argon2, PyJWT y pyarrow **ya están instalados** en `tesis_env` |

### 1.2 Alcance real de ejercicios (fuente: `gym3d/domain.py`)

| Slug web | Código `Exercise` | Carpeta dataset | Videos del entrenador |
|---|---|---|---|
| `sentadilla` | `bodyweight_squat` | `squat` | frontal, lateral, diagonal (HEVC 1080p, vertical) |
| `extension-triceps` | `standing_overhead_tricep_extension` | `tricep` | frontal, lateral, diagonal |
| `flexiones` | `push_up` | `push_up` | frontal, lateral, diagonal (H.264 576p) |
| `press-militar` | `standing_dumbbell_shoulder_press` | `shoulder` | frontal, lateral, diagonal |

Los tres videos de cada ejercicio tienen **duraciones distintas**: fueron grabados por separado, **no están sincronizados**. El reproductor no puede conservar el instante al cambiar de vista (queda preparado mediante un indicador `synchronized` por ejercicio).

### 1.3 Cobertura de reglas validadas por vista

Esta tabla define, con datos, qué perspectivas pueden **evaluarse** (no solo visualizarse):

| Ejercicio | Frontal | Lateral | Diagonal |
|---|---|---|---|
| Sentadilla | 2 reglas | 2 reglas | 1 regla |
| Extensión de tríceps | 4 reglas | **0** | 2 reglas |
| Flexiones | **0** | 3 reglas | **0** |
| Press militar | 3 reglas | **0** | 2 reglas |

Consecuencia: la plataforma debe indicar "vista recomendada" y advertir cuando una combinación ejercicio/vista no tiene reglas validadas, en lugar de inventar correcciones.

### 1.4 Rendimiento de los clasificadores (macro-F1 por video, validación por participante)

Entre 0,40 (press militar lateral) y 0,85 (press militar frontal). **No son suficientemente fiables para mostrar un veredicto "correcta/incorrecta" al usuario final.** Propuesta: mostrar la probabilidad únicamente en el panel técnico, y al usuario solo las reglas validadas y la comparación descriptiva con el entrenador, hasta que la tesis defina un criterio de aceptación.

### 1.5 Interfaz APPGYM existente (`frontend2`)

Reutilizable:

- Identidad visual completa en `src/styles/global.css` (1 584 líneas, variables CSS en `:root`, Manrope, botones redondeados, secciones claras/oscuras, responsive a 900 y 620 px, `prefers-reduced-motion`).
- Valores reales de la paleta: `--navy #0b1320`, `--yellow #f5c518`, `--background #f5f7fa`, `--border #e5e7eb`, `--text-muted #6b7280`, `--red #d83a3a`. Se conservan estos (el prompt indica que los colores dados son referenciales).
- Componentes: `Navbar`, `Footer`, `Logo`, `ExerciseCard`, `ExerciseVideo` (selector de 3 vistas), `VideoPlaceholder`, `ExerciseTechnique`, `ExerciseErrors`, `ExerciseTips`, `MuscleTags`.
- Captura: `PoseCamera/usePoseCamera.ts` (permisos, errores, cámara frontal/trasera, liberación al ocultar la pestaña), `services/mediapipePose.ts` (MediaPipe Tasks Vision en navegador).
- Voz: `services/voz.ts` (Web Speech API con desbloqueo en móviles), `server/tts-server.mjs` (proxy TTS).

No reutilizable / a retirar del flujo:

- `src/analysis/` (contadores y reglas heurísticas en TS para curl, peso muerto y sentadilla con barra): ejercicios fuera de alcance y umbrales no validados. Se conserva en el proyecto original como legado.
- Imágenes y videos de curl y peso muerto.
- `frontend2/.env` contiene **claves de API reales** (Cartesia/ElevenLabs): no copiarlas a la nueva carpeta; conviene rotarlas si el repositorio se compartió.

### 1.6 Problemas de arquitectura detectados

1. **Paridad de pose navegador ↔ Python**: el navegador usa `PoseLandmarker` (Tasks) y Python usa `solutions.pose` (legacy). Los umbrales de las reglas se calibraron con la salida de Python. Hay que medir la diferencia antes de usar landmarks del navegador para evaluar.
2. **Segmentación solo offline**: el tiempo real necesita una versión incremental con la misma lógica.
3. **Sin inferencia de producción**: hay que escribir un `predict` que construya la misma matriz de características (incluido DTW contra referencias) que se usó al entrenar.
4. **Dependencias `latest`** en `package.json` de `frontend2`: builds no reproducibles.
5. **Catálogo codificado en un archivo de 385 líneas** con slugs ligados a nombres de archivo de video: debe pasar a una configuración por ejercicio.

---

## 2. Funcionalidades implementadas y pendientes

| Funcionalidad | Estado |
|---|---|
| Página principal con identidad APPGYM | ✅ (en `frontend2`) — actualizar ejercicios y secciones |
| Catálogo y ficha de ejercicio | ✅ parcial — ejercicios incorrectos |
| Reproductor de 3 vistas | ✅ parcial — falta velocidad, reiniciar, posters, videos reales |
| Cámara en navegador + esqueleto | ✅ (`frontend2`) |
| Voz | ✅ básica (sin prioridades ni deduplicación) |
| Autenticación, área privada, base de datos | ❌ |
| API Python (REST / WebSocket) | ❌ |
| Análisis de videos subidos | ❌ en web (✅ en CLI) |
| Análisis en tiempo real conectado a Python | ❌ |
| Validación de condiciones (visibilidad, encuadre) | ⚠️ módulos de calidad en Python; falta exponerlos |
| Reconocimiento de ejercicio y perspectiva | ❌ (sin clasificador entrenado) |
| Resumen, historial, progreso | ❌ |
| Panel técnico | ❌ |

---

## 3. Arquitectura propuesta

```
┌──────────────────────── Navegador (React + TS) ────────────────────────┐
│  UI pública / privada · reproductor · historial · panel técnico          │
│  Captura de cámara ─► MediaPipe Tasks (overlay local, FPS de pantalla)   │
│        │ landmarks (JSON compacto, FPS de procesamiento)                  │
│        │ + frame JPEG reducido cada N frames (opcional, profundidad)      │
│  Motor de retroalimentación (prioridades, voz, cooldown)                  │
└────────┬───────────────────────────────┬────────────────────────────────┘
         │ REST (JSON)                   │ WebSocket /ws/live
┌────────▼───────────────────────────────▼────────────────────────────────┐
│                       Backend FastAPI (TESIS/Backend)                    │
│  auth · usuarios · catálogo · sesiones · subidas · trabajos · export      │
│  LiveSession: features 2D → calidad → segmentación incremental → reglas  │
│  Worker de video (proceso aparte, 1 GPU): pipeline batch de gym3d         │
│  Modelos residentes en memoria (pose, profundidad, clasificadores)        │
└────────┬───────────────────────────────┬────────────────────────────────┘
         │ SQLAlchemy                    │ archivos
   SQLite (dev) / PostgreSQL       storage/: frames.parquet, videos temporales,
   usuarios, sesiones, reps        exportaciones anonimizadas
         │
   gym3d (paquete instalado en modo editable; NO se modifica salvo adaptadores)
```

Principios:

- **El núcleo científico no se reescribe.** El backend importa `gym3d` y añade adaptadores finos (`gym3d.service.*` o dentro de `Backend/app/analysis/`).
- **Una sola implementación de análisis** (Python) para video subido y tiempo real. El navegador solo dibuja y habla.
- **Contratos versionados**: cada resultado guarda `algorithm_version` (run_id del pipeline, versión de reglas, versión de modelos).
- **Degradación explícita**: si un módulo no está disponible (profundidad, clasificador), la respuesta lo indica (`"status": "unavailable"`) y la UI lo muestra; nunca se simula.

### 3.1 Estrategia de comunicación con Python

| Necesidad | Tecnología | Justificación |
|---|---|---|
| CRUD, auth, catálogo, historial | REST JSON | Convencional, cacheable |
| Subida de video | `multipart/form-data` + trabajo asíncrono | Procesamiento largo (segundos a minutos) |
| Progreso de procesamiento | Sondeo REST cada 1–2 s (fase 1) → SSE (fase 2) | Simple y robusto |
| Evaluación en vivo | **WebSocket** con landmarks | ~1,5 KB por mensaje vs. ~40 KB por JPEG; latencia baja |
| Profundidad en vivo (experimental) | JPEG reducido (lado corto 392) cada `depth_every` frames por el mismo WebSocket | Depth Anything ya está optimizado a 392 |
| WebRTC | **No en la primera versión** | Solo tiene sentido si la pose debe calcularse en el servidor con video continuo; se deja como alternativa documentada |

Modo de pose configurable: `pose_source = "browser" | "server"`.
`browser` (por defecto): menor latencia. `server`: paridad exacta con la tesis (envía JPEG en lugar de landmarks). La decisión final depende de la prueba de paridad (Etapa 5).

Control de flujo en vivo:

- Cada mensaje lleva `seq` y `t_capture_ms`. El cliente mantiene **como máximo 1 mensaje en vuelo**; si llega un frame nuevo antes del `ack`, sustituye al pendiente (siempre se envía el más reciente).
- El servidor descarta mensajes con `now - t_capture > max_age_ms` (por defecto 250 ms).
- FPS de visualización (cámara, ~30) separado de FPS de procesamiento (configurable, por defecto 15).
- Reconexión automática con retroceso exponencial; la sesión conserva el estado durante 30 s.
- Latencia medida de extremo a extremo (`t_ack - t_capture`) y mostrada en el panel técnico.

### 3.2 Contrato WebSocket `/ws/live` (borrador)

Cliente → servidor:

```json
{ "type": "start", "exercise": "bodyweight_squat", "view": "side", "target_reps": 10, "pose_source": "browser" }
{ "type": "frame", "seq": 412, "t_capture_ms": 13870.2, "width": 720, "height": 1280,
  "landmarks": [[x, y, z, visibility, presence], "...33 filas"] }
{ "type": "pause" } | { "type": "resume" } | { "type": "stop" }
```

Servidor → cliente:

```json
{ "type": "ack", "seq": 412, "server_ms": 6.1 }
{ "type": "state", "seq": 412,
  "quality": { "person": true, "framing": "ok", "missing_joints": [], "confidence": 0.91, "evaluable": true },
  "view_check": { "status": "unavailable" },
  "exercise_check": { "status": "unavailable" },
  "angles": { "left_knee_angle_2d": 97.4 },
  "phase": "descent", "rep_count": 3 }
{ "type": "rep", "index": 3, "start_s": 11.2, "end_s": 13.9, "messages": [{ "rule_id": "squat_profundidad", "severity": 0.42 }] }
{ "type": "feedback", "priority": "warning", "code": "joints_not_visible", "text": "Aléjate un poco: no se ven tus tobillos." }
{ "type": "summary", "session_id": "..." }
```

---

## 4. Estructura de carpetas

```
TESIS/
├── Frontend/                      # React + TS + Vite (basado en frontend2)
│   ├── PLAN_DESARROLLO_APPGYM.md
│   ├── promt.txt
│   ├── public/
│   │   ├── videos/hero-fitness.mp4
│   │   ├── videos/reference/<slug>/<view>.mp4 + <view>.jpg   # generados con scripts/prepare-reference-videos.sh
│   │   └── models/pose_landmarker_full.task
│   ├── scripts/
│   └── src/
│       ├── app/                  # router, layouts, guardas de ruta
│       ├── pages/public/         # Inicio, Ejercicios, Cómo funciona, Info, Login, Registro
│       ├── pages/private/        # Panel, Analizar, Cargar video, Historial, Progreso, Perfil, Config
│       ├── pages/lab/            # Panel técnico (rol researcher)
│       ├── features/
│       │   ├── catalog/          # configuración de ejercicios + componentes
│       │   ├── auth/
│       │   ├── live/             # cámara, overlay, socket, preparación
│       │   ├── upload/
│       │   ├── results/
│       │   └── feedback/         # motor de mensajes + voz
│       ├── components/ui/        # Button, Card, Badge, EmptyState, StatusPill, Tabs…
│       ├── services/api/         # cliente REST + tipos del contrato
│       └── styles/               # tokens.css, base.css, components.css
├── Backend/                       # FastAPI
│   ├── app/
│   │   ├── main.py
│   │   ├── core/                 # config, seguridad, dependencias
│   │   ├── db/                   # modelos SQLAlchemy, sesión, migraciones (Alembic)
│   │   ├── api/                  # routers: auth, users, exercises, sessions, uploads, jobs, lab, export
│   │   ├── live/                 # LiveSession, segmentación incremental, control de flujo
│   │   ├── analysis/             # adaptadores sobre gym3d (batch, reglas, referencias, inferencia)
│   │   ├── recognition/          # interfaz ExerciseRecognizer / ViewRecognizer (sin implementación simulada)
│   │   └── workers/              # cola de trabajos de video
│   ├── storage/                  # (ignorado por git)
│   └── tests/
└── gimnasio-asistente-mp/         # núcleo científico (sin cambios funcionales)
```

---

## 5. Tecnologías recomendadas

| Capa | Elección | Motivo |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, React Router 7 (ya usados) | Continuidad con APPGYM |
| Estilos | CSS con variables (ya usado), sin Tailwind | Evita reescribir 1 584 líneas de estilos |
| Iconos | lucide-react (ya usado) | Consistencia |
| Gráficas | Recharts (resultados/historial); canvas propio para el overlay | Integración React; overlay a 30 FPS sin re-render |
| Pose en navegador | `@mediapipe/tasks-vision`, modelo **full** (no lite) | Acercar la paridad con `model_complexity=1` |
| Backend | FastAPI + Uvicorn (instalados) | Async, WebSocket nativo, OpenAPI automático |
| ORM / BD | SQLAlchemy 2 (instalado) + Alembic; SQLite en desarrollo, PostgreSQL en despliegue | |
| Contraseñas | argon2-cffi (instalado) | Recomendación OWASP |
| Sesión | PyJWT (instalado): token de acceso corto + refresh en cookie `HttpOnly; Secure; SameSite=Lax` | Evita guardar tokens en `localStorage` |
| Datos por frame | Parquet (pyarrow instalado) | Columnar, compacto, se lee directo en pandas para la tesis |
| Voz | Web Speech API (sin dependencias); TTS remoto opcional ya existente | Revisado en `frontend2` |
| Pruebas | pytest (backend), Vitest + Testing Library (frontend), Playwright (E2E) | |

---

## 6. Diseño de la base de datos

Regla general: **la base de datos guarda lo que la plataforma consulta a diario** (usuarios, sesiones, repeticiones, errores). **Los datos por frame van a archivos Parquet** referenciados desde la sesión.

```
users(id PK, name, email UNIQUE, password_hash, role ENUM(user, researcher, admin),
      created_at, email_verified_at, deleted_at)
user_preferences(user_id PK/FK, voice_enabled, voice_volume, voice_rate, default_view,
      processing_fps, language, updated_at)
consents(id PK, user_id FK, kind ENUM(body_data, research_use, store_videos),
      granted BOOL, version, granted_at, revoked_at)
password_reset_tokens(id PK, user_id FK, token_hash, expires_at, used_at)
refresh_tokens(id PK, user_id FK, token_hash, expires_at, revoked_at, user_agent)

algorithm_versions(id PK, pipeline_run_id, rules_version, models_version,
      pose_source, depth_model, config_json, created_at)

evaluation_sessions(id PK, user_id FK, exercise, view, mode ENUM(live, upload),
      started_at, duration_s, target_reps, rep_count, reps_without_findings,
      reps_with_findings, reps_not_evaluable, quality_summary JSON,
      algorithm_version_id FK, frames_path, video_path NULL, status, created_at)
repetitions(id PK, session_id FK, index, start_s, end_s, duration_s, phases JSON,
      angle_stats JSON {feature: {min, max, mean, range}}, depth_stats JSON,
      reference_comparison JSON {signal: {pearson_r, dtw, pct_out_of_band}},
      classifier JSON NULL {p_bad, model_version}   -- solo visible en panel técnico
      evaluable BOOL, data_quality JSON, review_required BOOL)
repetition_findings(id PK, repetition_id FK, rule_id, value, threshold, severity, message)
processing_jobs(id PK, user_id FK, session_id FK NULL, status, progress, error, created_at, finished_at)
```

Archivos (`Backend/storage/`):

| Ruta | Contenido | Retención |
|---|---|---|
| `sessions/<id>/frames.parquet` | landmarks, visibilidad, ángulos, profundidad, estado de detección, tiempo de proceso por frame | Mientras exista la sesión |
| `uploads/<job>/original.<ext>` | Video subido | **Se borra al terminar** salvo consentimiento `store_videos` |
| `sessions/<id>/annotated.mp4` | Video procesado con esqueleto | Igual que el original |
| `exports/<id>.zip` | CSV/JSON/Parquet anonimizado | 24 h |

Las métricas de "repetición correcta" se llaman en la UI **"sin hallazgos de las reglas validadas"**, no "correctas", para no afirmar más de lo que el algoritmo sostiene.

---

## 7. Endpoints necesarios

Todos bajo `/api/v1`. Los marcados 🔒 requieren sesión; 🧪 requieren rol `researcher`.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Estado del servidor, GPU, modelos cargados |
| GET | `/capabilities` | Módulos disponibles (profundidad, clasificadores, reconocimiento) y versiones |
| POST | `/auth/register` | Registro (+ consentimiento de datos corporales) |
| POST | `/auth/login` · `/auth/logout` · `/auth/refresh` | Sesión |
| POST | `/auth/password/forgot` · `/auth/password/reset` | Recuperación |
| GET/PATCH/DELETE | `/me` 🔒 | Perfil; DELETE elimina cuenta y datos |
| GET/PUT | `/me/preferences` 🔒 · `/me/consents` 🔒 | Preferencias y consentimientos |
| GET | `/exercises` · `/exercises/{slug}` | Catálogo (incluye vistas con reglas validadas) |
| POST | `/uploads` 🔒 | Sube video (valida tipo, tamaño ≤ 200 MB, duración ≤ 120 s) → `job_id` |
| GET | `/jobs/{id}` 🔒 | Estado y progreso |
| GET | `/sessions` 🔒 | Historial con filtros `exercise`, `view`, `from`, `to` |
| GET/DELETE | `/sessions/{id}` 🔒 | Resumen / eliminación |
| GET | `/sessions/{id}/repetitions` 🔒 | Detalle por repetición |
| GET | `/sessions/{id}/series?features=...` 🔒 | Curvas por frame (lee Parquet) |
| GET | `/sessions/{id}/video` 🔒 | Video procesado (si se conservó) |
| GET | `/progress?exercise=&view=` 🔒 | Evolución (solo sesiones compatibles) |
| GET | `/exports/sessions.csv` 🔒 | Exportación personal |
| WS | `/ws/live` 🔒 | Evaluación en vivo |
| GET | `/lab/sessions/{id}/frames` 🧪 | Datos técnicos completos |
| GET | `/lab/sessions/{id}/classifier` 🧪 | Probabilidades del clasificador |
| GET | `/lab/benchmarks` 🧪 | FPS, latencia, inferencia |
| POST | `/lab/exports/research` 🧪 | Exportación anonimizada (solo usuarios con `research_use`) |

---

## 8. Componentes visuales reutilizables

| Componente | Origen | Uso |
|---|---|---|
| `Logo`, `Navbar`, `Footer` | frontend2 | Área pública |
| `AppShell` + `Sidebar` / `BottomNav` | nuevo | Área privada (lateral en escritorio, barra inferior en móvil) |
| `Button` (`.button`, `-outline`, `-small`, `-dark`) | frontend2 (CSS) | Global |
| `ExerciseCard` | frontend2 (adaptado a configuración) | Catálogo, panel, relacionados |
| `ReferencePlayer` | evolución de `ExerciseVideo` | Ficha de ejercicio, preparación |
| `ViewSelector` | frontend2 (`.view-selector`) | Reproductor, configuración de análisis |
| `ExerciseTechnique`, `ExerciseErrors`, `ExerciseTips`, `MuscleTags` | frontend2 | Ficha |
| `StatusPill` (ok / aviso / error / no disponible) | nuevo | Conexión, calidad, reglas |
| `EmptyState` | nuevo | Panel e historial sin datos |
| `PoseOverlay` (canvas) | de `PoseCamera` | Cámara en vivo, video procesado |
| `FeedbackBanner` + `VoiceController` | nuevo (usa `voz.ts`) | Vivo |
| `MetricTile`, `AngleChart`, `RepTimeline` | nuevo | Resultados, historial, panel técnico |

Estados de evaluación con color semántico únicamente: verde `#179653` (ya usado), naranja (aviso), rojo `#d83a3a` (ya usado), gris (no evaluable).

---

## 9. Plan de desarrollo por etapas

Cada tarea marcada `[x]` quedó hecha en esta primera iteración (ver §12).

### Etapa 1 · Revisión y planificación
- [x] Revisar núcleo Python, frontends existentes y artefactos
- [x] Identificar ejercicios reales, reglas validadas y videos del entrenador
- [x] Definir arquitectura, BD, endpoints y contrato WebSocket (este documento)
- [ ] Revisar y aprobar el plan con el tutor de tesis

**Aceptación:** documento aprobado; decisiones abiertas de §11 respondidas.

### Etapa 2 · Actualización de la interfaz
- [x] Crear `Frontend/` a partir de `frontend2` sin `node_modules`, `dist`, `.env` ni análisis heredado
- [x] Fijar versiones de dependencias
- [x] Centralizar tokens de diseño en `styles/tokens.css`
- [x] Router con área pública y esqueleto de área privada (rutas protegidas por un guard)
- [x] Página principal actualizada (4 ejercicios reales, alcances y limitaciones, aviso de que no sustituye a un entrenador)
- [ ] Páginas "Cómo funciona" e "Información de la herramienta" completas
- [ ] `AppShell` privado con navegación lateral / inferior
- [ ] Revisión responsive en 360, 768, 1024 y 1440 px, vertical y horizontal

**Aceptación:** `npm run build` sin errores; Lighthouse accesibilidad ≥ 90; sin colores fuera de los tokens.

### Etapa 3 · Autenticación y base de datos
- [ ] Proyecto `Backend/` (FastAPI) con `/health` y `/capabilities`
- [ ] Modelos SQLAlchemy + migración inicial Alembic
- [ ] Registro, login, logout, refresh, recuperación de contraseña
- [ ] Consentimientos (datos corporales obligatorio; investigación y videos opcionales)
- [ ] Guard de rutas privadas en frontend conectado a `/me`
- [ ] Panel principal con estados vacíos reales

**Aceptación:** un usuario no puede leer sesiones de otro (prueba automatizada); contraseñas con argon2; cookies `HttpOnly`.

### Etapa 4 · Catálogo de ejercicios
- [x] Configuración declarativa por ejercicio (`features/catalog/exercises.ts`), sin código específico por ejercicio
- [x] Vistas con reglas validadas reflejadas en la configuración
- [x] Script de conversión de videos del entrenador a H.264 web + posters
- [x] Reproductor de 3 vistas: reproducir/pausar, reiniciar, velocidad, pantalla completa, sincronía opcional
- [x] Ficha individual: descripción, músculos, pasos, errores, seguridad, articulaciones analizadas, posicionamiento de cámara
- [ ] Imágenes ilustrativas propias para los 4 ejercicios (las de frontend2 son de otros ejercicios)
- [ ] Servir el catálogo desde `/exercises` (el frontend ya consume una sola fuente de configuración)
- [ ] Overlay opcional de esqueleto sobre los videos de referencia (usar `frames.jsonl` de `dataset_processed/entrenador`)

**Aceptación:** agregar un quinto ejercicio solo requiere una entrada de configuración y sus videos.

### Etapa 5 · Integración con Python
- [ ] Adaptador `analyze_video(path, exercise, view) -> SessionResult` sobre `pipeline/batch._process_video` + `_finalize_video`
- [ ] Aplicación de reglas validadas (`rules.json`) por repetición
- [ ] Comparación con referencia del entrenador (`references/professional.compare_curve`)
- [ ] Inferencia del clasificador de producción (nuevo `predict` que reconstruya columnas + DTW) — solo panel técnico
- [ ] **Prueba de paridad** landmarks/ángulos: MediaPipe Tasks (JS, full) vs `solutions.pose` (Python) sobre los 12 videos del entrenador
- [ ] Esquemas Pydantic del contrato y generación de tipos TS desde OpenAPI

**Aceptación:** los resultados del adaptador coinciden con los de `gym3d process` para el mismo video y `run_id`.

### Etapa 6 · Análisis de videos
- [ ] Subida con arrastrar/soltar, vista previa, validación de formato/tamaño/duración en cliente y servidor
- [ ] Trabajo asíncrono en un proceso aparte (una cola, un modelo residente)
- [ ] Barra de progreso real (frames procesados / totales)
- [ ] Reproductor de resultado con overlay, línea temporal de repeticiones y marcadores de hallazgos
- [ ] Vista comparada original / procesado
- [ ] Borrado del video original al terminar (salvo consentimiento)

**Aceptación:** un video de 30 s se procesa sin bloquear la API; los marcadores coinciden con `repetitions.json`.

### Etapa 7 · Análisis en tiempo real
- [ ] Reutilizar `usePoseCamera` y añadir selección de dispositivo (`enumerateDevices`) y cambio de cámara en caliente
- [ ] Cliente WebSocket con 1 mensaje en vuelo, reconexión y medición de latencia
- [ ] `LiveSession` en backend: features 2D, calidad, suavizado
- [ ] **Segmentación incremental** con los mismos perfiles de `segmentation/repetitions.py` (validar contra la versión offline)
- [ ] Controles iniciar/pausar/reiniciar/finalizar, cronómetro, estado de conexión
- [ ] Interfaz móvil: video a pantalla casi completa, controles grandes

**Aceptación:** latencia p95 < 150 ms en red local; el conteo en vivo coincide ±1 con el conteo offline del mismo video.

### Etapa 8 · Validaciones y retroalimentación
- [ ] Etapa de preparación: persona presente, articulaciones necesarias visibles, encuadre, distancia (tamaño del torso), confianza
- [ ] Suspender reglas cuyas articulaciones no son visibles (mostrar "no evaluable", no un error)
- [ ] Interfaces `ExerciseRecognizer` y `ViewRecognizer` que devuelven `unavailable` hasta tener clasificadores entrenados con el dataset (las vistas ya están etiquetadas: 598 videos, front/side/diagonal)
- [ ] Motor de retroalimentación: prioridades (seguridad > visibilidad > vista/ejercicio > técnica > conteo), cooldown por código, cancelación de mensajes obsoletos, sin contradicciones
- [ ] Voz on/off, volumen, velocidad

**Aceptación:** una articulación ocluida nunca produce un mensaje de técnica; dos mensajes iguales no se repiten antes del cooldown.

### Etapa 9 · Resultados e historial
- [ ] Página de resumen (live y upload comparten componente)
- [ ] Gráficas: ángulo por repetición vs. banda del entrenador, duración por repetición, distribución de hallazgos
- [ ] Detalle por repetición
- [ ] Historial con filtros y comparación solo entre sesiones con mismo ejercicio, vista y versión de algoritmo
- [ ] Exportación CSV personal

**Aceptación:** ningún porcentaje ni puntuación que no provenga de un algoritmo validado.

### Etapa 10 · Experimentación y optimización
- [ ] Panel técnico (rol `researcher`) con landmarks, ángulos, mapas de profundidad, DTW, confianza, clasificador
- [ ] Parámetros experimentales (FPS de proceso, `depth_every`, modelo de profundidad) sin afectar al usuario final
- [ ] Métricas de FPS, latencia, tiempo de inferencia
- [ ] Exportación anonimizada para investigación
- [ ] Pruebas en móviles Android/iOS y en PC con cámara externa

### Etapa 11 · Pruebas y documentación
- [ ] Pytest backend (auth, aislamiento por usuario, adaptadores), Vitest frontend, Playwright E2E
- [ ] Prueba de rendimiento del WebSocket
- [ ] README con instalación, configuración, ejecución y pruebas
- [ ] Documentación de endpoints (OpenAPI) y arquitectura

---

## 10. Dependencias entre funcionalidades

```
Etapa 2 (UI base) ─┬─► Etapa 4 (catálogo) ─────────────────────────┐
                   └─► Etapa 3 (auth + BD) ─┬─► Etapa 6 (videos) ──┼─► Etapa 9 (resultados/historial)
Etapa 5 (adaptadores Python) ──────────────┤                       │
     └─ prueba de paridad ─────────────────┴─► Etapa 7 (vivo) ─► Etapa 8 (validaciones/voz)
Clasificadores de ejercicio/vista (tesis) ───────────────────────► Etapa 8 (se conectan sin cambiar la UI)
Etapa 6 + 7 ─► Etapa 10 (panel técnico)
```

- El análisis de videos (6) debe ir **antes** que el tiempo real (7): reutiliza el pipeline existente sin cambios y valida el contrato de resultados.
- La segmentación incremental (7) bloquea el conteo en vivo.
- La prueba de paridad (5) decide `pose_source` por defecto.

---

## 11. Riesgos técnicos y decisiones abiertas

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Diferencias entre MediaPipe JS y Python | Reglas calibradas en Python fallan con landmarks del navegador | Prueba de paridad; modo `pose_source=server`; recalibrar umbrales si hace falta |
| Segmentación offline no trasladable | Conteo en vivo incorrecto | Versión incremental probada contra la offline con los mismos videos |
| Clasificadores con F1 0,40–0,85 | Veredictos engañosos | Solo panel técnico; usuario ve reglas validadas |
| Vistas sin reglas validadas (p. ej. flexiones frontal) | Usuario sin correcciones | UI marca la vista como "solo conteo y ángulos" y recomienda otra |
| GPU única compartida entre vivo y videos | Latencia en vivo | Prioridad al vivo; cola de videos con concurrencia 1 |
| Cámara en móvil requiere HTTPS | No funciona en la red local | Certificado local (mkcert) o túnel HTTPS en desarrollo |
| Videos del entrenador en HEVC | No se reproducen en Chrome/Firefox de escritorio | Conversión a H.264 (script incluido) |
| Claves TTS en `frontend2/.env` | Exposición de credenciales | No copiarlas; rotarlas |
| Datos corporales sensibles | Legal/ético | Consentimiento explícito, borrado de videos, anonimización |

Decisiones que necesitan respuesta:

1. ¿Despliegue final en un servidor con GPU propio, o solo en la laptop de desarrollo (RTX 4070)?
2. ¿Se mostrará al usuario final alguna salida del clasificador, o solo reglas + comparación con el entrenador (recomendado)?
3. ¿Correo real para recuperación de contraseña (SMTP) o solo flujo local en la defensa?
4. ¿Se conservará `frontend2` como legado o puede archivarse?

---

## 12. Avance realizado en esta iteración

- `Frontend/` creado a partir de `frontend2` (identidad APPGYM intacta), dependencias fijadas, sin credenciales.
- Tokens de diseño separados en `src/styles/tokens.css`.
- Catálogo declarativo de los **4 ejercicios reales** con vistas validadas, articulaciones analizadas y posicionamiento de cámara.
- Videos del entrenador convertidos a H.264 web (`scripts/prepare-reference-videos.sh`) con posters.
- `ReferencePlayer`: 3 vistas, reproducir/pausar, reiniciar, velocidad 0,5×–1,5×, pantalla completa, conservación del instante si `synchronized`.
- Router con área pública y rutas privadas protegidas (redirigen a "Iniciar sesión", que indica que la autenticación llega en la Etapa 3).
- Análisis heredado del navegador **no** incluido (sigue en `frontend2`).

Próximo paso recomendado: **Etapa 3 + 5 en paralelo** — crear `Backend/` con `/health`, `/capabilities`, `/exercises` y el adaptador `analyze_video`, y ejecutar la prueba de paridad de pose.

---

## 13. Segunda iteración (26-11-2026)

Cambio de estrategia respecto a §3.1: `gym3d` ya incluye `app/live.py` (`LiveSession`), un orquestador en vivo
completo. Por eso la pose se calcula **en el servidor** (`pose_source = "server"`): el navegador envía JPEG y
el resultado es idéntico al de `gym3d live`. Se elimina el riesgo de paridad navegador/Python y MediaPipe deja
de ejecutarse en el navegador.

- [x] `Backend/` FastAPI: health, cuenta (argon2 + cookie JWT), evaluaciones, subida de video con cola y progreso, WebSocket `/ws/live`. 9 pruebas.
- [x] Prueba de punta a punta con GPU: video de 60 s → 16 repeticiones; WebSocket con vista automática → 13 repeticiones, latencia p50 48 ms.
- [x] Frontend rediseñado: CSS nuevo (tokens/base/public/app), área privada con barra lateral y navegación inferior en móvil, panel, análisis en vivo con esqueleto y voz, subida de video, historial, detalle por repetición y perfil.
- [x] Eliminado lo que ya no se usa: MediaPipe del navegador (~20 MB), CSS heredado de frontend2, página provisional.
- [ ] Pendiente: recuperación de contraseña (SMTP), panel técnico por rol, exportación CSV, progreso con gráficas.
