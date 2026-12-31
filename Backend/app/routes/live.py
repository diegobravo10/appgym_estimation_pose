"""WebSocket /ws/live: el navegador envía imágenes de su cámara; el servidor ejecuta gym3d.

Protocolo
  cliente → {"type":"start","exercise":"sentadilla","view":"side"|"front"|"diagonal"|"auto"}
  cliente → binario: 8 bytes float64 LE (ms desde el inicio de la sesión) + JPEG
            (como máximo un frame en vuelo: el siguiente se envía al recibir "state")
  cliente → {"type":"stop"} | {"type":"remeasure"}
  servidor → {"type":"status","state":"loading"} · {"type":"ready"} · {"type":"state",...}
             {"type":"ideal",...} (onda ideal de la vista; se repite si la vista automática cambia)
             {"type":"rep",...} · {"type":"summary","evaluation_id":...} · {"type":"error","message":...}
"""
from __future__ import annotations

import asyncio
import json
import logging
import struct
from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..analysis import serialize
from ..analysis.coach import Coach, phrases
from ..analysis.engine import SETUP_SECONDS_LIVE
from ..analysis.store import save_evaluation
from ..analysis.wave import WaveFeed
from ..catalog import EXERCISES, VIEW_OPTIONS, code_for
from ..security import websocket_user

router = APIRouter()
log = logging.getLogger("appgym.live")
MAX_FRAME_BYTES = 2 * 1024 * 1024
MIN_INTERVAL_S = 1 / 15 - 0.004     # igual que run_live: análisis a 15 FPS


class Live:
    def __init__(self, engine, exercise: str, view: str) -> None:  # noqa: ANN001
        self.engine, self.exercise, self.view = engine, exercise, view
        self.pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="vivo")
        self.session = None
        self.pose = None
        self.last_t = -1.0
        self.t = 0.0
        self.coach = Coach(code_for(exercise))
        self.wave = WaveFeed(engine.settings.wave_json, code_for(exercise))

    def open(self) -> None:
        self.session = self.engine.new_session(code_for(self.exercise), self.view, SETUP_SECONDS_LIVE)
        self.pose = self.engine.pose_estimator()

    def analyze(self, data: bytes) -> list[dict] | None:
        import cv2
        import numpy as np
        timestamp = struct.unpack("<d", data[:8])[0] / 1000
        if timestamp - self.last_t < MIN_INTERVAL_S:
            return None
        image = cv2.imdecode(np.frombuffer(data[8:], dtype=np.uint8), cv2.IMREAD_COLOR)
        if image is None:
            return None
        self.last_t = self.t = timestamp
        return self.session.analyze(image, timestamp, self.pose)

    def phrases(self) -> list[str]:
        assets = self.session.assets_by_view.values() if self.session.auto_view else [self.session.assets]
        rules = list(dict.fromkeys(r["rule_id"] for a in assets for r in a.rules))
        return phrases(self.session.exercise, rules, self.session.setup is not None)

    def remeasure(self) -> None:
        from gym3d.app.camera_setup import CameraSetup
        if self.session.setup is not None:
            self.session.setup, self.session.setup_frames = CameraSetup(self.session.exercise, self.session.view), 0

    def close(self) -> None:
        if self.pose is not None:
            self.pose.close()
        executor = self.session._executor_or_none() if self.session else None
        if executor is not None:
            executor.shutdown(wait=False)
        self.pool.shutdown(wait=False)


@router.websocket("/ws/live")
async def live(websocket: WebSocket) -> None:
    user = websocket_user(websocket)
    await websocket.accept()
    if user is None:
        await websocket.send_json({"type": "error", "message": "Inicia sesión para usar el análisis en vivo."})
        await websocket.close(code=4401)
        return
    engine = websocket.app.state.engine
    loop = asyncio.get_running_loop()
    runner: Live | None = None
    saved = False

    async def finish() -> str | None:
        nonlocal saved
        if runner is None or runner.session is None or saved or not runner.session.results:
            return None
        saved = True
        summary = await loop.run_in_executor(runner.pool, serialize.summary, runner.session, runner.t)
        return await loop.run_in_executor(None, save_evaluation, user.id, runner.exercise, runner.view, "live", summary)

    try:
        start = json.loads(await websocket.receive_text())
        exercise, view = start.get("exercise"), start.get("view")
        if start.get("type") != "start" or exercise not in EXERCISES or view not in VIEW_OPTIONS:
            await websocket.send_json({"type": "error", "message": "Ejercicio o vista no válidos."})
            await websocket.close(code=4400)
            return
        if engine.state != "ready":
            await websocket.send_json({"type": "status", "state": "loading"})
        runner = Live(engine, exercise, view)
        try:
            await loop.run_in_executor(runner.pool, runner.open)
        except Exception as exc:
            await websocket.send_json({"type": "error", "message": f"El motor de análisis no está disponible: {exc}"})
            await websocket.close(code=1011)
            return
        await websocket.send_json({"type": "ready", "setup": runner.session.setup is not None,
                                   "phrases": runner.phrases()})
        seq = 0
        while True:
            message = await websocket.receive()
            if message["type"] == "websocket.disconnect":
                break
            if (data := message.get("bytes")) is not None:
                seq += 1
                if len(data) <= 8 or len(data) > MAX_FRAME_BYTES:
                    await websocket.send_json({"type": "state", "seq": seq, "skipped": True})
                    continue
                finished = await loop.run_in_executor(runner.pool, runner.analyze, data)
                if finished is None:
                    await websocket.send_json({"type": "state", "seq": seq, "skipped": True})
                    continue
                for result in finished:
                    if result.get("verdict") in ("correcta", "incorrecta", "sin_veredicto"):
                        runner.coach.feedback(result)
                        await websocket.send_json({"type": "rep", **serialize.repetition(result)})
                ideal, point = runner.wave.update(runner.session)
                if ideal is not None:
                    await websocket.send_json(ideal)
                await websocket.send_json(serialize.state(runner.session, seq, point))
            elif (text := message.get("text")) is not None:
                command = json.loads(text).get("type")
                if command == "stop":
                    evaluation_id = await finish()
                    await websocket.send_json({"type": "summary", "evaluation_id": evaluation_id,
                                               "repetitions": len(runner.session.results)})
                    await websocket.close()
                    break
                if command == "remeasure":
                    await loop.run_in_executor(runner.pool, runner.remeasure)
    except WebSocketDisconnect:
        pass
    except Exception:
        log.exception("Error en la sesión en vivo")
        try:
            await websocket.send_json({"type": "error", "message": "Se produjo un error en el análisis."})
            await websocket.close(code=1011)
        except Exception:
            pass
    finally:
        # Si se corta la conexión, las repeticiones ya analizadas no se pierden.
        try:
            await finish()
        except Exception:
            log.exception("No se pudo guardar la sesión en vivo")
        if runner is not None:
            await loop.run_in_executor(None, runner.close)
