"""Configuración del backend. Todo se puede cambiar con variables de entorno APPGYM_*."""
from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent

# Credenciales locales (Backend/.env, ignorado por git). Las variables del entorno tienen prioridad.
try:
    from dotenv import load_dotenv
    load_dotenv(BACKEND_DIR / ".env", override=False)
except ImportError:  # pragma: no cover
    pass


def _path(name: str, default: Path) -> Path:
    return Path(os.environ[name]).expanduser().resolve() if name in os.environ else default


@dataclass(frozen=True)
class Settings:
    gym3d_root: Path = field(default_factory=lambda: _path("APPGYM_GYM3D_ROOT", BACKEND_DIR.parent.parent / "gimnasio-asistente-mp"))
    storage: Path = field(default_factory=lambda: _path("APPGYM_STORAGE", BACKEND_DIR / "storage"))
    database_url: str = field(default_factory=lambda: os.environ.get("APPGYM_DATABASE_URL", ""))
    device: str = field(default_factory=lambda: os.environ.get("APPGYM_DEVICE", "cuda"))
    depth_model: str = "depth_anything_v2_metric_indoor_small_fp16_392"
    cookie_secure: bool = field(default_factory=lambda: os.environ.get("APPGYM_COOKIE_SECURE", "0") == "1")
    session_days: int = 7
    max_upload_mb: int = 95   # Cloudflare (plan gratuito) corta en 100 MB
    max_video_seconds: int = 180
    # Voz (Cartesia). Sin clave, la web usa la voz del navegador.
    cartesia_api_key: str = field(default_factory=lambda: os.environ.get("CARTESIA_API_KEY", ""))
    cartesia_voice_id: str = field(default_factory=lambda: os.environ.get("CARTESIA_VOICE_ID", ""))
    cartesia_model: str = field(default_factory=lambda: os.environ.get("CARTESIA_MODEL", "sonic-3"))
    # Carga los modelos al arrancar (False en las pruebas).
    preload_engine: bool = field(default_factory=lambda: os.environ.get("APPGYM_PRELOAD", "1") == "1")

    @property
    def artifacts(self) -> Path:
        return self.gym3d_root / "artifacts"

    @property
    def models_dir(self) -> Path:
        # v8 en flexiones y press, v5 en sentadilla, v9 en tríceps (artifacts/models/produccion_app/production_models.json)
        # Sentadilla suma además los modelos de secuencia v10 (gym3d docs/EXACTITUD_V10.md; GYM3D_SECUENCIA=0 los apaga)
        # Menos press: <ejercicio>_errores.joblib, la indicación de la serie (mismo documento, sección 12; GYM3D_INDICACION_SERIE=0 la apaga)
        return self.artifacts / "models" / "produccion_app"

    @property
    def rules_json(self) -> Path:
        # v9 (2026-12-28): una regla por error y vista, con umbral según el clasificador (gym3d scripts/retro_conjunta_v9.py).
        # GYM3D_REGLAS=v8 o v3 vuelve a las anteriores.
        return self.artifacts / "feedback" / f"reglas_{os.environ.get('GYM3D_REGLAS', 'v9')}" / "rules.json"

    @property
    def professional_json(self) -> Path:
        return self.artifacts / "professional" / "entrenador_01" / "professional_references.json"

    @property
    def wave_json(self) -> Path:
        # Onda ideal de la gráfica en vivo (gym3d scripts/onda_ideal.py)
        return self.artifacts / "professional" / "onda_ideal" / "onda_ideal.json"

    @property
    def calibration_json(self) -> Path:
        return self.artifacts / "calibration" / "calibration_reference.json"

    @property
    def view_model(self) -> Path:
        return self.artifacts / "models" / "vista.joblib"

    @property
    def uploads(self) -> Path:
        return self.storage / "uploads"

    @property
    def db_url(self) -> str:
        return self.database_url or f"sqlite:///{self.storage / 'appgym.db'}"

    def secret_key(self) -> str:
        """Clave de firma de sesiones: variable de entorno o archivo local generado una vez."""
        if key := os.environ.get("APPGYM_SECRET_KEY"):
            return key
        path = self.storage / "secret.key"
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(secrets.token_urlsafe(48), encoding="utf-8")
            path.chmod(0o600)
        return path.read_text(encoding="utf-8").strip()


settings = Settings()
