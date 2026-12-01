#!/usr/bin/env bash
# Convierte los videos informativos (Frontend/video/<ejercicio>/{frontal,lateral,diagonal}.mp4)
# a H.264 liviano para el navegador, sin audio, más un fotograma de portada.
# No modifica los originales. Uso:  bash scripts/prepare-reference-videos.sh [--force]
set -euo pipefail

HERE="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="${SOURCE:-$HERE/video}"
OUTPUT="$HERE/public/videos/reference"
HEIGHT="${HEIGHT:-720}"   # videos horizontales 16:9; los más chicos no se agrandan
FORCE="${1:-}"

# slug web | carpeta de origen
EXERCISES=(
  "sentadilla|squat"
  "extension-triceps|triceps"
  "flexiones|push up"
  "press-militar|press"
)
VIEWS=(frontal lateral diagonal)

command -v ffmpeg >/dev/null || { echo "Falta ffmpeg" >&2; exit 1; }

for entry in "${EXERCISES[@]}"; do
  IFS='|' read -r slug folder <<<"$entry"
  mkdir -p "$OUTPUT/$slug"
  for name in "${VIEWS[@]}"; do
    input="$SOURCE/$folder/$name.mp4"
    video="$OUTPUT/$slug/$name.mp4"
    poster="$OUTPUT/$slug/$name.jpg"
    if [[ ! -f "$input" ]]; then echo "AVISO: no existe $input" >&2; continue; fi
    if [[ -f "$video" && "$FORCE" != "--force" ]]; then echo "ok   $video"; continue; fi
    echo "conv $input -> $video"
    ffmpeg -loglevel error -y -i "$input" -an \
      -vf "scale=-2:'min(${HEIGHT},ih)'" -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p \
      -movflags +faststart "$video"
    ffmpeg -loglevel error -y -ss 1 -i "$video" -frames:v 1 -q:v 4 "$poster"
  done
done
du -sh "$OUTPUT"
