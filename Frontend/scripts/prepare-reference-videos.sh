#!/usr/bin/env bash
# Convierte los videos del entrenador (dataset/video_entrenador) a H.264 para el navegador.
# Los originales HEVC (.MOV) no se reproducen en Chrome/Firefox de escritorio.
# No modifica los originales. Uso:  bash scripts/prepare-reference-videos.sh [--force]
set -euo pipefail

HERE="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="${SOURCE:-$HERE/../../gimnasio-asistente-mp/dataset/video_entrenador}"
OUTPUT="$HERE/public/videos/reference"
HEIGHT="${HEIGHT:-960}"   # videos verticales: 960 px de alto es suficiente para la ficha
FORCE="${1:-}"

# slug web | carpeta del entrenador | archivo frontal | lateral | diagonal
EXERCISES=(
  "sentadilla|squat|squat_frente.MOV|squat_lateral.MOV|squat_diagonal.MOV"
  "extension-triceps|tricep|tricep_frontal.MOV|tricep_lateral.MOV|tricep_diagonal.MOV"
  "flexiones|push-up|push_up_frontal.mp4|push_up_lateral.mp4|push_up_diagonal.mp4"
  "press-militar|shoulder|shoulder_frente.MOV|shoulder_lateral.MOV|shoulder_diagonal.MOV"
)
VIEWS=(frontal lateral diagonal)

command -v ffmpeg >/dev/null || { echo "Falta ffmpeg" >&2; exit 1; }

for entry in "${EXERCISES[@]}"; do
  IFS='|' read -r slug folder f_front f_side f_diag <<<"$entry"
  files=("$f_front" "$f_side" "$f_diag")
  mkdir -p "$OUTPUT/$slug"
  for i in 0 1 2; do
    input="$SOURCE/$folder/${files[$i]}"
    video="$OUTPUT/$slug/${VIEWS[$i]}.mp4"
    poster="$OUTPUT/$slug/${VIEWS[$i]}.jpg"
    if [[ ! -f "$input" ]]; then echo "AVISO: no existe $input" >&2; continue; fi
    if [[ -f "$video" && "$FORCE" != "--force" ]]; then echo "ok   $video"; continue; fi
    echo "conv $input -> $video"
    # ffmpeg aplica la rotación de los metadatos automáticamente.
    ffmpeg -loglevel error -y -i "$input" -an \
      -vf "scale=-2:${HEIGHT}" -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p \
      -movflags +faststart "$video"
    ffmpeg -loglevel error -y -ss 1 -i "$video" -frames:v 1 -q:v 4 "$poster"
  done
done
du -sh "$OUTPUT"
