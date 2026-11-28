#!/usr/bin/env bash
# Expone APPGYM en internet con un túnel rápido de Cloudflare (URL https temporal, sin cuenta)
# para probar desde el celular. Uso:  ./exponer.sh          (Ctrl+C para cerrar todo)
#
# El análisis necesita la GPU de esta máquina: el túnel apunta aquí, al backend en el puerto 8000,
# que también sirve el frontend compilado (un solo puerto, cámara por https y WebSocket wss).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
PY="${APPGYM_PYTHON:-/home/diego/tesis_env/bin/python}"
CLOUDFLARED="$(command -v cloudflared || echo "$HOME/.local/bin/cloudflared")"
PORT="${PORT:-8000}"
# Si el puerto está ocupado (por ejemplo, por otro backend abierto), se usa el siguiente libre.
while ss -ltn "sport = :$PORT" | grep -q LISTEN; do
  echo "  El puerto $PORT está ocupado; pruebo con $((PORT + 1))."
  PORT=$((PORT + 1))
done

echo "1/3 Compilando el frontend…"
(cd "$ROOT/Frontend" && npm run build --silent >/dev/null)

echo "2/3 Iniciando el backend en el puerto $PORT…"
(cd "$ROOT/Backend" && exec "$PY" -m uvicorn app.main:app --host 127.0.0.1 --port "$PORT" --log-level warning) &
BACKEND=$!
trap 'kill $BACKEND ${TUNNEL:-} 2>/dev/null || true' EXIT INT TERM
TUNNEL=""
until curl -fs "http://127.0.0.1:$PORT/api/v1/health" >/dev/null; do
  if ! kill -0 "$BACKEND" 2>/dev/null; then echo "El backend no pudo iniciar (mira el error de arriba)."; exit 1; fi
  sleep 1
done

echo "3/3 Abriendo el túnel de Cloudflare…"
LOG="$(mktemp)"
"$CLOUDFLARED" tunnel --no-autoupdate --url "http://127.0.0.1:$PORT" >"$LOG" 2>&1 &
TUNNEL=$!
until URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" | head -1) && [ -n "$URL" ]; do sleep 1; done
echo
echo "  APPGYM disponible en:  $URL"
echo "  Ábrelo en el celular, crea una cuenta y entra a Analizar en vivo."
echo "  Ctrl+C para cerrar."
wait $TUNNEL
