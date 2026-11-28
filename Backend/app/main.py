"""APPGYM · API web sobre el núcleo científico gym3d.

    cd Backend && /home/diego/tesis_env/bin/uvicorn app.main:app --port 8000
"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

from .analysis.engine import Engine
from .analysis.jobs import JobQueue
from .config import BACKEND_DIR, settings
from .db import init_db
from .routes import auth, evaluations, live, system, tts, uploads

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ANN201
    init_db()
    app.state.engine = Engine(settings)
    app.state.jobs = JobQueue(app.state.engine)
    if settings.preload_engine:
        app.state.engine.preload()
    yield


app = FastAPI(title="APPGYM API", version="0.1.0", lifespan=lifespan)
for module in (system, auth, evaluations, uploads, tts):
    app.include_router(module.router, prefix="/api/v1")
app.include_router(live.router)


# Frontend compilado (cd Frontend && npm run build): así todo sale por un solo puerto,
# que es lo que se expone con Cloudflare Tunnel para probar desde el celular.
FRONTEND_DIST = BACKEND_DIR.parent / "Frontend" / "dist"


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str) -> FileResponse:
    if path.startswith(("api/", "ws/")) or not (FRONTEND_DIST / "index.html").exists():
        raise HTTPException(404, "No encontrado.")
    file = (FRONTEND_DIST / path).resolve()
    if path and file.is_file() and FRONTEND_DIST.resolve() in file.parents:
        return FileResponse(file)
    return FileResponse(FRONTEND_DIST / "index.html", headers={"Cache-Control": "no-cache"})
