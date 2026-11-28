"""Ejercicios de la tesis: slug web ↔ código de gym3d (gym3d/domain.py)."""
from __future__ import annotations

EXERCISES: dict[str, dict[str, str]] = {
    "sentadilla": {"code": "bodyweight_squat", "name": "Sentadilla"},
    "extension-triceps": {"code": "standing_overhead_tricep_extension", "name": "Extensión de tríceps"},
    "flexiones": {"code": "push_up", "name": "Flexiones de pecho"},
    "press-militar": {"code": "standing_dumbbell_shoulder_press", "name": "Press militar"},
}
SLUG_BY_CODE = {item["code"]: slug for slug, item in EXERCISES.items()}
VIEWS = ("front", "side", "diagonal")
VIEW_OPTIONS = (*VIEWS, "auto")


def code_for(slug: str) -> str:
    if slug not in EXERCISES:
        raise ValueError(f"Ejercicio desconocido: {slug}")
    return EXERCISES[slug]["code"]
