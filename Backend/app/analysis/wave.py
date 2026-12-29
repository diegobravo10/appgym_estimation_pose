"""Gráfica en vivo: la onda ideal de los entrenadores y la que dibuja la persona con su movimiento.

La señal y el arranque de cada onda los calcula gym3d (gym3d.references.wave); aquí solo se decide qué enviar.
Los datos salen de gym3d scripts/onda_ideal.py. Si el archivo no existe, la app funciona sin gráfica.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any


class WaveFeed:
    def __init__(self, path: Path, exercise: str) -> None:
        waves = json.loads(path.read_text(encoding="utf-8"))["waves"] if path.is_file() else {}
        self.waves = {key.split("|")[1]: wave for key, wave in waves.items() if key.split("|")[0] == exercise}
        self.exercise, self.live, self.view, self.last_t = exercise, None, None, -1.0

    def update(self, session: Any) -> tuple[dict | None, dict | None]:
        """(mensaje "ideal" si la vista se conoce o cambió, punto actual para el mensaje "state")."""
        if not self.waves or not session.view_known or session.view not in self.waves:
            return None, None
        ideal = None
        if session.view != self.view:
            from gym3d.references.wave import LiveWave
            self.view, wave = session.view, self.waves[session.view]
            if self.live is None:
                self.live = LiveWave(self.exercise, wave)
            else:
                self.live.set_wave(wave)
            ideal = {"type": "ideal", "view": self.view,
                     **{k: wave[k] for k in ("label", "starts_high", "ideal", "low", "high", "duration_s")}}
        if not session.rows or session.rows[-1]["timestamp_s"] <= self.last_t:
            return ideal, None
        row = session.rows[-1]
        self.last_t = row["timestamp_s"]
        point = self.live.update(row, self.last_t)
        # Mientras se mide la cámara o se espera la plancha solo se aprende la altura inicial: aún no hay ejercicio.
        if session.setting_up or (self.exercise == "push_up" and not session.plank_ready):
            return ideal, None
        return ideal, {k: round(v, 3) if isinstance(v, float) and math.isfinite(v) else None for k, v in point.items()}
