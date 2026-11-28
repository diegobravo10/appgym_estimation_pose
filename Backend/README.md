# APPGYM · Backend (FastAPI)

API web de APPGYM sobre el núcleo científico `gym3d` (`../../gimnasio-asistente-mp`).
**No modifica gym3d**: lo importa y usa `gym3d.app.live.LiveSession`, el mismo análisis que
`gym3d live`, tanto para la cámara en vivo como para los videos subidos.

## Ejecutar

```bash
cd Backend
/home/diego/tesis_env/bin/uvicorn app.main:app --port 8000      # API + WebSocket
cd ../Frontend && npm run dev                                   # http://localhost:5173
```

Al arrancar carga en segundo plano Depth Anything V2 (FP16/392) en la GPU (~5 s);
`GET /api/v1/health` informa el estado (`loading` → `ready`). Vite reenvía `/api` y `/ws` al puerto 8000.

## Qué hace

| Ruta | Descripción |
|---|---|
| `GET /api/v1/health` | Estado del servidor y del motor (GPU, modelos, vista automática) |
| `POST /api/v1/auth/register` · `/auth/login` · `/auth/logout` | Cuenta; sesión en cookie HttpOnly (JWT, 7 días) |
| `GET/PATCH/DELETE /api/v1/me` | Perfil; eliminar borra también las evaluaciones |
| `GET /api/v1/evaluations` · `/evaluations/stats` · `/evaluations/{id}` · `DELETE` | Historial y resultados |
| `POST /api/v1/uploads` → `GET /api/v1/jobs/{id}` | Video subido (≤ 200 MB, ≤ 180 s), análisis en cola de un trabajador; el archivo se borra al terminar |
| `POST /api/v1/tts` | Voz natural con Cartesia (MP3); la clave queda en el servidor y las frases se guardan en caché |
| `WS /ws/live` | Análisis en vivo: el navegador envía JPEG a 15 FPS (máx. 1 en vuelo); el servidor responde esqueleto, estado de la cámara y cada repetición evaluada |

El análisis por repetición es exactamente el de `gym3d.app.live`: medición neutra de la cámara (3 s de pie),
vista automática opcional (`vista.joblib`), modelo de producción + modelo de forma, reglas validadas
(`reglas_v1`) y comparación con el entrenador. La web muestra "Bien ejecutada / Por corregir" y las correcciones;
las probabilidades solo aparecen en "Datos técnicos".

## Datos

- `storage/appgym.db` (SQLite; `APPGYM_DATABASE_URL` para PostgreSQL), `storage/secret.key` (firma de sesiones).
- Solo se guardan resultados por repetición. Las imágenes en vivo no se guardan; los videos se borran tras analizarse.

Voz: crea `Backend/.env` (ignorado por git) con `CARTESIA_API_KEY=...` y `CARTESIA_VOICE_ID=...`
(opcional `CARTESIA_MODEL`, por defecto `sonic-3`). Sin clave, la web usa la voz del navegador.

Variables: `APPGYM_GYM3D_ROOT`, `APPGYM_STORAGE`, `APPGYM_DEVICE` (`cuda`), `APPGYM_SECRET_KEY`,
`APPGYM_COOKIE_SECURE=1` (HTTPS), `APPGYM_PRELOAD=0`.

## Pruebas

```bash
/home/diego/tesis_env/bin/python -m pytest -q tests
```

## Probar desde el celular

```bash
cd ~/Documentos/TESIS/appgym && ./exponer.sh        # PORT=8001 ./exponer.sh si el 8000 está ocupado
```

Compila el frontend, lo sirve desde el backend (un solo puerto) y abre un túnel rápido de Cloudflare
con una URL `https://….trycloudflare.com` (la cámara del celular exige https). La URL cambia en cada
ejecución. El análisis corre en la GPU de esta máquina.

## Retroalimentación

`app/analysis/coach.py` redacta lo que se dice: variantes por regla validada, "otra vez" si el error se
repite, reconocimiento al corregirlo, elogios y rachas. No cambia qué se corrige (lo decide gym3d).
Las frases se envían en partes ("3.", "¡Bien!") que se generan con Cartesia antes de empezar
y se guardan en `storage/tts/`, así que suenan sin esperar a la red.
