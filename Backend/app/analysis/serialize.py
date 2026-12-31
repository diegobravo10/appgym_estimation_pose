"""Convierte el estado de LiveSession en JSON para la web (sin NaN y con tildes)."""
from __future__ import annotations

import math
import re
from typing import Any

from ..catalog import SLUG_BY_CODE

# gym3d escribe sin tildes porque OpenCV no las dibuja; la web sí puede mostrarlas.
_ACCENTS = {
    "camara": "cámara", "Camara": "Cámara", "Quedate": "Quédate", "Estas": "Estás", "acercate": "acércate",
    "alejate": "aléjate", "bajala": "bájala", "subela": "súbela", "Calibracion": "Calibración",
    "calibracion": "calibración", "correccion": "corrección", "repeticion": "repetición",
    "repeticiones": "repeticiones", "automaticamente": "automáticamente", "valido": "válido",
    "Ojo": "Atención",
}
_WORD = re.compile(r"[A-Za-z]+")
VIEW_NAMES = {"front": "frontal", "side": "lateral", "diagonal": "diagonal"}
# Ángulo que se muestra en pantalla (como DISPLAY_SIGNAL de gym3d.app.live).
DISPLAY = {"bodyweight_squat": ("knee_angle_2d", "Rodilla"),
           "standing_overhead_tricep_extension": ("elbow_angle_2d", "Codo"),
           "push_up": ("elbow_angle_2d", "Codo"),
           "standing_dumbbell_shoulder_press": ("elbow_angle_2d", "Codo")}


def es(text: str | None) -> str | None:
    if not text:
        return text
    text = _WORD.sub(lambda m: _ACCENTS.get(m.group(0), m.group(0)), text)
    for code, name in VIEW_NAMES.items():
        text = re.sub(rf"\bvista {code}\b", f"vista {name}", text)
        text = re.sub(rf"\bno {code}\b", f"no {name}", text)
    return text


def clean(value: Any) -> Any:
    """NaN/inf → None, recursivo; descarta claves privadas (prefijo _)."""
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    if isinstance(value, dict):
        return {k: clean(v) for k, v in value.items() if not str(k).startswith("_")}
    if isinstance(value, (list, tuple)):
        return [clean(v) for v in value]
    if hasattr(value, "item"):            # escalares de numpy
        return clean(value.item())
    return value


VERDICTS = {"correcta": "ok", "incorrecta": "review", "sin_veredicto": "uncertain"}


def repetition(result: dict) -> dict:
    trainer = result.get("trainer")
    return clean({
        "number": result.get("number"), "start_s": result.get("start_s"), "end_s": result.get("end_s"),
        "duration_s": result.get("duration_s"), "view": result.get("view"),
        # ok = bien, review = por corregir, uncertain = el modelo no está seguro (GYM3D_MARGEN_VEREDICTO)
        "verdict": VERDICTS.get(result["verdict"], "review"),
        "by_rule": result.get("by_rule", False),
        "spoken": result.get("spoken"),
        "messages": [{"rule_id": m["rule_id"], "message": m["message"], "severity": m.get("severity")}
                     for m in result.get("messages", [])],
        "trainer": None if not trainer else {
            "signal": trainer["signal"], "pearson_r": trainer["pearson_r"],
            "peak_phase_pct": trainer["peak_phase_pct"], "pct_out_of_band": trainer["pct_out_of_band"]},
        # Solo para "datos técnicos": la decisión combina clasificador y reglas.
        "technical": {"p_bad": result.get("p_bad"), "p_classifier": result.get("p_classifier"),
                      "p_shape": result.get("p_shape"), "measures": result.get("measures") or {}},
    })


def _display_angle(session: Any) -> dict | None:
    if not session.rows:
        return None
    feature, label = DISPLAY[session.exercise]
    row = session.rows[-1]
    values = [row.get(f"{side}_{feature}") for side in ("left", "right")] + [row.get(feature)]
    values = [v for v in values if isinstance(v, (int, float)) and math.isfinite(v)]
    return {"label": label, "value": round(sum(values) / len(values), 1)} if values else None


def landmarks(session: Any) -> list[list[float]] | None:
    pose = session.last_pose
    if pose is None or not pose.landmarks:
        return None
    from gym3d.pose.mediapipe_pose import LANDMARK_NAMES
    return [[round(pose.landmarks[n].x, 4), round(pose.landmarks[n].y, 4), round(pose.landmarks[n].visibility, 2)]
            for n in LANDMARK_NAMES]


def setup_info(session: Any) -> dict | None:
    if session.setup is None:
        return None
    from gym3d.app.camera_setup import STILL_FRAMES
    return {"active": session.setting_up, "status": es(session.setup.status),
            "progress": round(min(len(session.setup.samples) / STILL_FRAMES, 1.0), 2),
            "warnings": [es(w) for w in session.setup.warnings]}


def state(session: Any, seq: int, wave: dict | None = None) -> dict:
    return clean({
        "type": "state", "seq": seq,
        "pose": bool(session.last_pose is not None and session.last_pose.valid),
        "landmarks": landmarks(session),
        "view": session.view if session.view_known else None,
        "auto_view": session.auto_view,
        "view_warning": VIEW_NAMES.get(session.view_warning, session.view_warning) if session.view_warning else None,
        "setup": setup_info(session),
        "notice": es(session.notice) or None,
        "angle": _display_angle(session),
        "wave": wave,       # punto de la gráfica en vivo (analysis/wave.py)
        "reps": len(session.results),
        "timings": {k: round(v, 1) for k, v in session.timings.items()},
    })


def series_advice(session: Any) -> dict | None:
    """Indicación de la serie entera (gym3d.feedback.series): error principal y segunda posibilidad, sin puntajes."""
    advice = session.series_advice() if hasattr(session, "series_advice") else None
    if not advice:
        return None
    return {k: {"rule_id": m["rule_id"], "message": m["message"]} if (m := advice.get(k)) else None for k in ("main", "second")}


def summary(session: Any, duration_s: float) -> dict:
    """Mismo resumen que run_live, más lo que la web necesita para el historial."""
    results = [repetition(r) for r in session.results]
    return {
        "exercise": SLUG_BY_CODE.get(session.exercise, session.exercise),
        "detected_view": session.view if session.auto_view and session.view_known else None,
        "duration_s": round(duration_s, 2),
        "repetitions": len(results),
        "correct": sum(r["verdict"] == "ok" for r in results),
        "uncertain": sum(r["verdict"] == "uncertain" for r in results),
        "camera_setup": clean(session.setup.to_dict()) if session.setup else None,
        "setup_warnings": [es(w) for w in session.setup.warnings] if session.setup else [],
        "view_warning": VIEW_NAMES.get(session.view_warning, session.view_warning) if session.view_warning else None,
        "advice": series_advice(session),
        "results": results,
    }
