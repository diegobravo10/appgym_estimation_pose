from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..catalog import EXERCISES, SLUG_BY_CODE
from ..db import Evaluation, User, get_db
from ..security import current_user

router = APIRouter(prefix="/evaluations", tags=["evaluaciones"])


class EvaluationItem(BaseModel):
    id: str
    exercise: str
    view: str
    detected_view: str | None
    mode: str
    source_name: str | None
    duration_s: float
    repetitions: int
    correct: int
    uncertain: int = 0          # sin veredicto (guardado en summary; las evaluaciones viejas no lo tienen)
    created_at: datetime


class EvaluationDetail(EvaluationItem):
    summary: dict
    results: list


def _item(e: Evaluation, detail: bool = False) -> dict:
    data = {"id": e.id, "exercise": SLUG_BY_CODE.get(e.exercise, e.exercise), "view": e.view,
            "detected_view": e.detected_view, "mode": e.mode, "source_name": e.source_name,
            "duration_s": e.duration_s, "repetitions": e.repetitions, "correct": e.correct,
            "uncertain": int((e.summary or {}).get("uncertain", 0)), "created_at": e.created_at}
    if detail:
        data.update(summary=e.summary or {}, results=e.results or [])
    return data


@router.get("", response_model=list[EvaluationItem])
def list_evaluations(exercise: str | None = Query(None), limit: int = Query(100, ge=1, le=500),
                     user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[dict]:
    query = select(Evaluation).where(Evaluation.user_id == user.id)
    if exercise:
        if exercise not in EXERCISES:
            raise HTTPException(400, "Ejercicio desconocido.")
        query = query.where(Evaluation.exercise == EXERCISES[exercise]["code"])
    rows = db.scalars(query.order_by(Evaluation.created_at.desc()).limit(limit))
    return [_item(e) for e in rows]


@router.get("/stats")
def stats(user: User = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    """Totales por ejercicio para el panel."""
    rows = db.execute(
        select(Evaluation.exercise, func.count(), func.sum(Evaluation.repetitions), func.sum(Evaluation.correct),
               func.max(Evaluation.created_at))
        .where(Evaluation.user_id == user.id).group_by(Evaluation.exercise)
    ).all()
    uncertain: dict[str, int] = {}
    for code, summary in db.execute(select(Evaluation.exercise, Evaluation.summary)
                                    .where(Evaluation.user_id == user.id)).all():
        uncertain[code] = uncertain.get(code, 0) + int((summary or {}).get("uncertain", 0))
    per = {SLUG_BY_CODE.get(code, code): {"sessions": n, "repetitions": int(reps or 0), "correct": int(ok or 0),
                                         "uncertain": uncertain.get(code, 0), "last": last}
           for code, n, reps, ok, last in rows}
    return {"sessions": sum(v["sessions"] for v in per.values()),
            "repetitions": sum(v["repetitions"] for v in per.values()),
            "correct": sum(v["correct"] for v in per.values()),
            "uncertain": sum(v["uncertain"] for v in per.values()), "by_exercise": per}


def _own(evaluation_id: str, user: User, db: Session) -> Evaluation:
    item = db.get(Evaluation, evaluation_id)
    if item is None or item.user_id != user.id:
        raise HTTPException(404, "Evaluación no encontrada.")
    return item


@router.get("/{evaluation_id}", response_model=EvaluationDetail)
def get_evaluation(evaluation_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    return _item(_own(evaluation_id, user, db), detail=True)


@router.delete("/{evaluation_id}", status_code=204)
def delete_evaluation(evaluation_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)) -> Response:
    db.delete(_own(evaluation_id, user, db))
    db.commit()
    return Response(status_code=204)
