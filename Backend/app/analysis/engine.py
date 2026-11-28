"""Adaptador sobre gym3d.app.live: el MISMO análisis que `gym3d live`, sin modificar gym3d.

Carga una sola vez (y comparte entre sesiones):
  · modelo de profundidad en GPU (Depth Anything V2 FP16/392), protegido con un candado;
  · modelos de producción, reglas validadas y referencias del entrenador por ejercicio y vista;
  · clasificador de vista (para la opción "automática").
Cada sesión (en vivo o video) tiene su propio estimador de pose MediaPipe, porque guarda estado.
"""
from __future__ import annotations

import logging
import os
import sys
import threading
import time
import warnings
from typing import Any

from ..config import Settings

log = logging.getLogger("appgym.engine")
SETUP_SECONDS_LIVE = 10     # run_live usa 15; en la web se guía con cuenta regresiva y voz
SETUP_SECONDS_VIDEO = 3     # igual que run_live con --video


class LockedDepth:
    """Un solo modelo de profundidad en GPU para todas las sesiones, una inferencia a la vez."""

    def __init__(self, estimator: Any) -> None:
        self.estimator, self.lock = estimator, threading.Lock()
        self.name = getattr(estimator, "name", "depth")

    def predict(self, frame_bgr: Any, intrinsics: object | None = None) -> Any:
        with self.lock:
            return self.estimator.predict(frame_bgr, intrinsics)


class Engine:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.state = "idle"          # idle | loading | ready | error
        self.error: str | None = None
        self.load_seconds: float | None = None
        self._lock = threading.Lock()
        self._depth: LockedDepth | None = None
        self._assets: dict[tuple[str, str], Any] = {}
        self._view_bundle: Any = None

    # ------------------------------------------------------------ carga
    def _import_gym3d(self) -> None:
        src = str(self.settings.gym3d_root / "src")
        if src not in sys.path:
            sys.path.insert(0, src)
        os.environ.setdefault("GLOG_minloglevel", "2")
        os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
        warnings.filterwarnings("ignore", category=RuntimeWarning)

    def ensure_ready(self) -> None:
        """Carga los modelos si hace falta (bloqueante; llamar desde un hilo)."""
        if self.state == "ready":
            return
        with self._lock:
            if self.state == "ready":
                return
            self.state, self.error = "loading", None
            t0 = time.perf_counter()
            try:
                self._import_gym3d()
                import numpy as np
                from gym3d.depth import create_depth_estimator
                depth = create_depth_estimator(self.settings.depth_model, self.settings.device)
                depth.predict(np.zeros((360, 640, 3), dtype=np.uint8), None)   # calentamiento
                self._depth = LockedDepth(depth)
                if self.settings.view_model.exists():
                    import joblib
                    self._view_bundle = joblib.load(self.settings.view_model)
            except Exception as exc:  # se informa en /health; no se simula nada
                self.state, self.error = "error", f"{type(exc).__name__}: {exc}"
                log.exception("No se pudo cargar el motor de análisis")
                raise
            self.load_seconds = time.perf_counter() - t0
            self.state = "ready"
            log.info("Motor listo en %.1f s", self.load_seconds)

    def preload(self) -> None:
        threading.Thread(target=self._safe_preload, daemon=True, name="carga-modelos").start()

    def _safe_preload(self) -> None:
        try:
            self.ensure_ready()
        except Exception:
            pass

    def assets(self, exercise: str, view: str) -> Any:
        from gym3d.app.live import load_assets
        key = (exercise, view)
        if key not in self._assets:
            s = self.settings
            self._assets[key] = load_assets(exercise, view, s.models_dir, s.rules_json, s.professional_json,
                                            s.calibration_json)
        return self._assets[key]

    @property
    def auto_view_available(self) -> bool:
        return self._view_bundle is not None or self.settings.view_model.exists()

    # ------------------------------------------------------------ sesiones
    def new_session(self, exercise: str, view: str, setup_seconds: int) -> Any:
        """Réplica de ``new_session`` dentro de gym3d.app.live.run_live (sin calibración por reps)."""
        self.ensure_ready()
        from gym3d.app.camera_setup import CameraSetup
        from gym3d.app.live import ANALYSIS_FPS, LiveSession
        auto = view == "auto"
        if auto and self._view_bundle is None:
            raise RuntimeError("La detección automática de vista no está disponible (falta vista.joblib).")
        views = ("front", "diagonal", "side") if auto else (view,)
        assets_by_view = {v: self.assets(exercise, v) for v in views}
        start_view = "front" if auto else view
        session = LiveSession(exercise, start_view, assets_by_view[start_view], self._depth)
        if auto:
            from gym3d.biomechanics.view import ViewDetector
            session.view_detector = ViewDetector(self._view_bundle, exercise)
            session.assets_by_view = assets_by_view
        # Medición neutra de la cámara (de pie); no aplica a flexiones, que empiezan en el piso.
        if exercise != "push_up":
            session.setup = CameraSetup(exercise, start_view)
            session.setup_limit_frames = int(ANALYSIS_FPS * (setup_seconds + (3 if auto else 0)))
        return session

    def pose_estimator(self) -> Any:
        from gym3d.config import PoseConfig
        from gym3d.pose import MediaPipePoseEstimator
        return MediaPipePoseEstimator(PoseConfig())

    def status(self) -> dict:
        gpu = None
        if self.state == "ready":
            try:
                import torch
                gpu = torch.cuda.get_device_name(0) if torch.cuda.is_available() else None
            except Exception:
                gpu = None
        return {"state": self.state, "error": self.error, "gpu": gpu, "depth_model": self.settings.depth_model,
                "load_seconds": self.load_seconds, "auto_view": self.auto_view_available,
                "models": self.settings.models_dir.name, "rules": self.settings.rules_json.parent.name}
