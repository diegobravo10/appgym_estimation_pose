"""Guarda una sesión analizada como Evaluation."""
from __future__ import annotations

from ..catalog import code_for
from ..db import Evaluation, SessionLocal


def save_evaluation(user_id: str, slug: str, view: str, mode: str, summary: dict,
                    source_name: str | None = None) -> str:
    with SessionLocal() as db:
        item = Evaluation(
            user_id=user_id, exercise=code_for(slug), view=view, detected_view=summary.get("detected_view"),
            mode=mode, source_name=source_name, duration_s=summary["duration_s"],
            repetitions=summary["repetitions"], correct=summary["correct"], results=summary["results"],
            summary={**{k: summary[k] for k in ("camera_setup", "setup_warnings", "view_warning")},
                     "uncertain": summary.get("uncertain", 0), "advice": summary.get("advice")},
        )
        db.add(item)
        db.commit()
        return item.id
