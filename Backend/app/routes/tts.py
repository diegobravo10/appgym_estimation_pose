"""Voz natural con Cartesia. La clave queda en el servidor; el navegador recibe solo el MP3.

Las frases se repiten mucho (números, elogios, las mismas correcciones), así que se guardan en
storage/tts/ (y en memoria): cada frase distinta se pide a Cartesia una sola vez, incluso entre
reinicios. Cambiar la voz o el modelo genera archivos nuevos.
"""
from __future__ import annotations

import hashlib
import logging
from collections import OrderedDict

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field

from ..config import settings
from ..db import User
from ..security import current_user

router = APIRouter(tags=["voz"])
log = logging.getLogger("appgym.tts")
CARTESIA_URL = "https://api.cartesia.ai/tts/bytes"
CARTESIA_VERSION = "2025-04-16"
CACHE_SIZE = 300
_cache: OrderedDict[str, bytes] = OrderedDict()
_client = httpx.Client(timeout=15)


def tts_enabled() -> bool:
    return bool(settings.cartesia_api_key and settings.cartesia_voice_id)


class SpeechIn(BaseModel):
    text: str = Field(min_length=1, max_length=300)


@router.post("/tts", response_class=Response)
def synthesize(data: SpeechIn, _user: User = Depends(current_user)) -> Response:
    if not tts_enabled():
        raise HTTPException(503, "La voz de Cartesia no está configurada.")
    text = " ".join(data.text.split())
    return Response(_audio(text), media_type="audio/mpeg", headers={"Cache-Control": "private, max-age=86400"})


def _audio(text: str) -> bytes:
    key = hashlib.sha1(f"{settings.cartesia_model}|{settings.cartesia_voice_id}|{text}".encode()).hexdigest()
    if (audio := _cache.get(key)) is not None:
        _cache.move_to_end(key)
        return audio
    path = settings.storage / "tts" / f"{key}.mp3"
    if path.exists():
        audio = path.read_bytes()
    else:
        try:
            r = _client.post(
                CARTESIA_URL,
                headers={"X-API-Key": settings.cartesia_api_key, "Cartesia-Version": CARTESIA_VERSION},
                json={"model_id": settings.cartesia_model, "transcript": text, "language": "es",
                      "voice": {"mode": "id", "id": settings.cartesia_voice_id},
                      "output_format": {"container": "mp3", "sample_rate": 44100, "bit_rate": 128000}},
            )
        except httpx.HTTPError as exc:
            log.warning("Cartesia no respondió: %s", exc)
            raise HTTPException(502, "No se pudo generar la voz.") from exc
        if r.status_code != 200:
            log.warning("Cartesia %s: %s", r.status_code, r.text[:200])
            raise HTTPException(502, "No se pudo generar la voz.")
        audio = r.content
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(audio)
    _cache[key] = audio
    if len(_cache) > CACHE_SIZE:
        _cache.popitem(last=False)
    return audio
