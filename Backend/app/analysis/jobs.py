"""Análisis de videos subidos: cola de un solo trabajador (una GPU) con progreso consultable.

Recorre el video como `gym3d live --video`: un frame de análisis cada round(fps/15) frames,
con la marca de tiempo del contenedor. El archivo subido se borra al terminar.
"""
from __future__ import annotations

import logging
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path

from ..catalog import code_for
from . import serialize
from .coach import Coach
from .engine import SETUP_SECONDS_VIDEO, Engine
from .store import save_evaluation

log = logging.getLogger("appgym.jobs")


@dataclass
class Job:
    id: str
    user_id: str
    exercise: str
    view: str
    filename: str
    status: str = "queued"          # queued | loading | processing | done | error
    progress: float = 0.0
    repetitions: int = 0
    evaluation_id: str | None = None
    error: str | None = None
    created: float = field(default_factory=time.time)

    def public(self) -> dict:
        return {"id": self.id, "status": self.status, "progress": round(self.progress, 3),
                "repetitions": self.repetitions, "evaluation_id": self.evaluation_id, "error": self.error,
                "exercise": self.exercise, "view": self.view, "filename": self.filename}


class JobQueue:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine
        self.jobs: dict[str, Job] = {}
        self._pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="video")
        self._lock = threading.Lock()

    def submit(self, user_id: str, exercise: str, view: str, path: Path, filename: str) -> Job:
        job = Job(uuid.uuid4().hex, user_id, exercise, view, filename)
        with self._lock:
            # Se olvidan los trabajos terminados de hace más de 1 h.
            old = [k for k, j in self.jobs.items() if j.status in ("done", "error") and time.time() - j.created > 3600]
            for key in old:
                self.jobs.pop(key)
            self.jobs[job.id] = job
        self._pool.submit(self._run, job, path)
        return job

    def get(self, job_id: str, user_id: str) -> Job | None:
        job = self.jobs.get(job_id)
        return job if job is not None and job.user_id == user_id else None

    def _run(self, job: Job, path: Path) -> None:
        try:
            job.status = "loading"
            self.engine.ensure_ready()
            job.status = "processing"
            summary = self.analyze(job, path)
            job.repetitions = summary["repetitions"]
            job.evaluation_id = save_evaluation(job.user_id, job.exercise, job.view, "video", summary, job.filename)
            job.progress, job.status = 1.0, "done"
        except Exception as exc:
            log.exception("Falló el análisis del video %s", job.id)
            job.status = "error"
            job.error = str(exc) if isinstance(exc, (ValueError, RuntimeError)) else "No se pudo analizar el video."
        finally:
            path.unlink(missing_ok=True)

    def analyze(self, job: Job, path: Path) -> dict:
        import cv2
        from gym3d.app.live import ANALYSIS_FPS
        capture = cv2.VideoCapture(str(path))
        if not capture.isOpened():
            raise ValueError("El archivo no es un video legible.")
        fps = capture.get(cv2.CAP_PROP_FPS) or 30.0
        total = int(capture.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
        step = max(1, round(fps / ANALYSIS_FPS))
        session = self.engine.new_session(code_for(job.exercise), job.view, SETUP_SECONDS_VIDEO)
        index, timestamp = 0, 0.0
        try:
            with self.engine.pose_estimator() as pose:
                while True:
                    ok, frame = capture.read()
                    if not ok:
                        break
                    if index % step == 0:
                        timestamp = capture.get(cv2.CAP_PROP_POS_MSEC) / 1000 or index / fps
                        session.analyze(frame, timestamp, pose)
                        job.repetitions = len(session.results)
                        job.progress = min(index / total, 0.99)
                    index += 1
        finally:
            capture.release()
            executor = session._executor_or_none()
            if executor is not None:
                executor.shutdown(wait=False)
        coach = Coach(session.exercise)
        for result in session.results:
            coach.rewrite(result)
        return serialize.summary(session, timestamp)


def probe_video(path: Path, max_seconds: int) -> float:
    """Valida que sea un video legible y no demasiado largo; devuelve la duración."""
    import cv2
    capture = cv2.VideoCapture(str(path))
    try:
        if not capture.isOpened():
            raise ValueError("El archivo no es un video legible.")
        fps = capture.get(cv2.CAP_PROP_FPS) or 0
        frames = capture.get(cv2.CAP_PROP_FRAME_COUNT) or 0
        ok, _ = capture.read()
        if not ok or fps <= 0:
            raise ValueError("No se pudo leer el video. Prueba con MP4 (H.264) o MOV.")
        duration = frames / fps
        if duration > max_seconds:
            raise ValueError(f"El video dura {duration:.0f} s; el máximo es {max_seconds} s.")
        return duration
    finally:
        capture.release()
