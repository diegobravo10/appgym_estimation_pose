# APPGYM

Plataforma web para evaluar la técnica de ejercicios con visión artificial (proyecto de tesis).
Analiza en vivo con la cámara o a partir de un video, cuenta repeticiones y da correcciones
en pantalla y por voz.

## Estructura

```
appgym/
├── Backend/      FastAPI: cuentas, historial, análisis en vivo (WebSocket) y de videos, voz
│   ├── app/          código (analysis/ adapta gym3d; routes/ expone la API)
│   └── tests/        pytest
├── Frontend/     React 19 + TypeScript + Vite
│   ├── src/          app/ (rutas), pages/, features/ (catálogo, análisis, resultados), styles/
│   ├── public/       videos del entrenador en 3 vistas
│   └── scripts/      conversión de los videos del entrenador
├── docs/         plan de desarrollo y requisitos
└── exponer.sh    publica la app con Cloudflare para probarla desde el celular
```

El análisis biomecánico **no está aquí**: el backend importa el paquete `gym3d` del repositorio
[`oficial-pose-estimation-gym`](https://github.com/diegobravo10/oficial-pose-estimation-gym),
que debe estar clonado junto a este (o indicado con `APPGYM_GYM3D_ROOT`):

```
TESIS/
├── gimnasio-asistente-mp/   ← gym3d, con sus modelos en artifacts/
└── appgym/                  ← este repositorio
```

## Ejecutar

```bash
cd Frontend && npm install && cd ..
cp Backend/.env.example Backend/.env      # opcional: clave de Cartesia para la voz
./exponer.sh                              # compila, levanta el backend y abre el túnel
```

En desarrollo, en dos terminales:

```bash
cd Backend && /home/diego/tesis_env/bin/uvicorn app.main:app --port 8000
cd Frontend && npm run dev                # http://localhost:5173
```

Pruebas: `cd Backend && python -m pytest -q tests` · `cd Frontend && npm run build`.

Más detalle: [Backend/README.md](Backend/README.md) · [docs/PLAN_DESARROLLO_APPGYM.md](docs/PLAN_DESARROLLO_APPGYM.md).
