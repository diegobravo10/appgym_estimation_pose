import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile

from ..analysis.jobs import probe_video
from ..catalog import EXERCISES, VIEW_OPTIONS
from ..config import settings
from ..db import User
from ..security import current_user

router = APIRouter(tags=["videos"])
ALLOWED = {".mp4", ".mov", ".m4v", ".webm", ".avi", ".mkv"}


@router.post("/uploads", status_code=202)
def upload(request: Request, exercise: str = Form(...), view: str = Form(...), file: UploadFile = File(...),
           user: User = Depends(current_user)) -> dict:
    """Recibe un video y lo encola. El archivo se borra al terminar el análisis."""
    if exercise not in EXERCISES:
        raise HTTPException(400, "Ejercicio desconocido.")
    if view not in VIEW_OPTIONS:
        raise HTTPException(400, "Vista no válida.")
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in ALLOWED:
        raise HTTPException(415, "Formato no admitido. Sube un video MP4, MOV, WEBM, AVI o MKV.")
    settings.uploads.mkdir(parents=True, exist_ok=True)
    path = settings.uploads / f"{uuid.uuid4().hex}{suffix}"
    limit = settings.max_upload_mb * 1024 * 1024
    written = 0
    with path.open("wb") as out:
        while chunk := file.file.read(1024 * 1024):
            written += len(chunk)
            if written > limit:
                out.close()
                path.unlink(missing_ok=True)
                raise HTTPException(413, f"El video supera {settings.max_upload_mb} MB.")
            out.write(chunk)
    try:
        probe_video(path, settings.max_video_seconds)
    except ValueError as exc:
        path.unlink(missing_ok=True)
        raise HTTPException(422, str(exc)) from exc
    name = Path(file.filename or "video").name[:255]
    job = request.app.state.jobs.submit(user.id, exercise, view, path, name)
    return job.public()


@router.get("/jobs/{job_id}")
def job_status(job_id: str, request: Request, user: User = Depends(current_user)) -> dict:
    job = request.app.state.jobs.get(job_id, user.id)
    if job is None:
        raise HTTPException(404, "Trabajo no encontrado.")
    return job.public()


