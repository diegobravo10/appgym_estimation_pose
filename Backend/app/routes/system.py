from fastapi import APIRouter, Request

from .tts import tts_enabled

router = APIRouter(tags=["sistema"])


@router.get("/health")
def health(request: Request) -> dict:
    """Estado del servidor y del motor de análisis (la web lo muestra tal cual)."""
    return {"status": "ok", "engine": request.app.state.engine.status(), "voice": "cartesia" if tts_enabled() else "browser"}
