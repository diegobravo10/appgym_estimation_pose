import math

from app.analysis import serialize
from app.analysis.store import save_evaluation


def test_health_reports_engine_state(client):
    body = client.get("/api/v1/health").json()
    assert body["status"] == "ok" and body["engine"]["state"] == "idle"


def test_register_requires_consent_and_long_password(client):
    base = {"name": "A", "email": "x@example.com", "password": "contrasena-larga"}
    assert client.post("/api/v1/auth/register", json=base).status_code == 400
    short = {**base, "password": "corta", "consents": {"body_data": True}}
    assert client.post("/api/v1/auth/register", json=short).status_code == 422


def test_session_cookie_flow(client, user):
    assert user["name"] == "Ana Pérez"
    assert client.get("/api/v1/me").json()["email"] == user["email"]
    assert client.post("/api/v1/auth/logout").status_code == 204
    assert client.get("/api/v1/me").status_code == 401
    bad = client.post("/api/v1/auth/login", json={"email": user["email"], "password": "otra-cosa-xx"})
    assert bad.status_code == 401
    ok = client.post("/api/v1/auth/login", json={"email": user["email"].upper(), "password": "contrasena-larga"})
    assert ok.status_code == 200 and client.get("/api/v1/me").status_code == 200


def test_duplicate_email(client, user):
    r = client.post("/api/v1/auth/register", json={"name": "B", "email": user["email"], "password": "contrasena-larga",
                                                   "consents": {"body_data": True}})
    assert r.status_code == 409


def test_evaluations_are_private_and_deletable(client, user):
    summary = {"duration_s": 12.5, "repetitions": 2, "correct": 1, "detected_view": None, "camera_setup": None,
               "setup_warnings": [], "view_warning": None,
               "results": [{"number": 1, "verdict": "ok", "messages": []},
                           {"number": 2, "verdict": "review", "messages": [{"rule_id": "r", "message": "m"}]}]}
    evaluation_id = save_evaluation(user["id"], "sentadilla", "side", "live", summary)
    items = client.get("/api/v1/evaluations").json()
    assert [i["id"] for i in items] == [evaluation_id] and items[0]["exercise"] == "sentadilla"
    assert client.get("/api/v1/evaluations?exercise=flexiones").json() == []
    stats = client.get("/api/v1/evaluations/stats").json()
    assert stats["repetitions"] == 2 and stats["by_exercise"]["sentadilla"]["correct"] == 1
    detail = client.get(f"/api/v1/evaluations/{evaluation_id}").json()
    assert len(detail["results"]) == 2
    # Otra cuenta no la ve.
    client.post("/api/v1/auth/logout")
    client.post("/api/v1/auth/register", json={"name": "C", "email": "otro@example.com", "password": "contrasena-larga",
                                               "consents": {"body_data": True}})
    assert client.get(f"/api/v1/evaluations/{evaluation_id}").status_code == 404
    client.post("/api/v1/auth/login", json={"email": user["email"], "password": "contrasena-larga"})
    assert client.delete(f"/api/v1/evaluations/{evaluation_id}").status_code == 204
    assert client.get("/api/v1/evaluations").json() == []


def test_upload_validation(client, user):
    files = {"file": ("notas.txt", b"hola", "text/plain")}
    r = client.post("/api/v1/uploads", data={"exercise": "sentadilla", "view": "side"}, files=files)
    assert r.status_code == 415
    files = {"file": ("video.mp4", b"no es un video", "video/mp4")}
    r = client.post("/api/v1/uploads", data={"exercise": "sentadilla", "view": "side"}, files=files)
    assert r.status_code == 422
    r = client.post("/api/v1/uploads", data={"exercise": "curl", "view": "side"}, files=files)
    assert r.status_code == 400


def test_delete_account(client, user):
    assert client.delete("/api/v1/me").status_code == 204
    assert client.post("/api/v1/auth/login", json={"email": user["email"], "password": "contrasena-larga"}).status_code == 401


def test_live_requires_session(client):
    with client.websocket_connect("/ws/live") as ws:
        assert ws.receive_json()["type"] == "error"


def test_serialize_accents_and_nan():
    assert serialize.es("Camara muy alta: bajala") == "Cámara muy alta: bájala"
    assert serialize.es("La camara parece vista side, no front") == "La cámara parece vista lateral, no frontal"
    assert serialize.clean({"a": math.nan, "_x": 1, "b": [1.0, math.inf]}) == {"a": None, "b": [1.0, None]}


def test_tts_requires_session_and_validates(client, user):
    assert client.post("/api/v1/tts", json={"text": "hola"}).status_code == 503
    assert client.post("/api/v1/tts", json={"text": ""}).status_code == 422
    client.post("/api/v1/auth/logout")
    assert client.post("/api/v1/tts", json={"text": "hola"}).status_code == 401


def test_serialize_uncertain_verdict_and_count():
    base = {"number": 1, "start_s": 0.0, "end_s": 1.0, "duration_s": 1.0, "messages": [], "p_bad": 0.5}
    assert serialize.repetition({**base, "verdict": "sin_veredicto"})["verdict"] == "uncertain"
    assert serialize.repetition({**base, "verdict": "correcta"})["verdict"] == "ok"
    assert serialize.repetition({**base, "verdict": "incorrecta"})["verdict"] == "review"


def test_uncertain_saved_in_list_and_stats(client, user):
    summary = {"duration_s": 5.0, "repetitions": 3, "correct": 1, "uncertain": 1, "results": [],
               "camera_setup": None, "setup_warnings": [], "view_warning": None, "detected_view": None}
    save_evaluation(user["id"], "flexiones", "front", "live", summary)
    items = client.get("/api/v1/evaluations").json()
    assert items[0]["uncertain"] == 1
    assert client.get("/api/v1/evaluations/stats").json()["uncertain"] == 1


def test_wave_follows_each_repetition(tmp_path):
    """Una onda ideal por repetición, nada mientras se mide la cámara y aviso si la vista cambia."""
    import json
    import math
    import sys
    from types import SimpleNamespace

    from app.analysis.wave import WaveFeed
    from app.config import Settings
    sys.path.insert(0, str(Settings().gym3d_root / "src"))
    dip = [1 - 0.25 * (1 - math.cos(2 * math.pi * i / 100)) for i in range(101)]
    wave = {"label": "Altura de la cadera", "starts_high": True, "ideal": dip, "low": dip, "high": dip,
            "duration_s": 2.4, "duration_range_s": [1.5, 3.5]}
    path = tmp_path / "onda.json"
    path.write_text(json.dumps({"waves": {f"bodyweight_squat|{v}": wave for v in ("front", "side")}}))
    feed = WaveFeed(path, "bodyweight_squat")
    session = SimpleNamespace(view_known=True, view="front", rows=[], setting_up=True, plank_ready=False)
    points, ideals = [], []
    for i in range(15 * 13):                                     # 3 s quieto y 5 repeticiones de 2 s a 15 FPS
        t = i / 15
        session.setting_up = t < 3
        height = 400 * (1 if t < 3 else 1 - 0.25 * (1 - math.cos(math.pi * (t - 3))))
        session.rows = [{"timestamp_s": t, "hip_height_px": height}]
        session.view = "front" if t < 8 else "side"
        ideal, point = feed.update(session)
        ideals += [ideal["view"]] if ideal else []
        points.append(point)
    assert all(p is None for p in points[:45])
    starts = sorted({p["start"] for p in points if p and p["start"] is not None})
    assert len(starts) == 5
    assert all(abs(s - (3 + 2 * k)) < 0.35 for k, s in enumerate(starts))
    assert abs(points[-1]["duration"] - 2.0) < 0.25              # toma el ritmo de la persona
    assert ideals == ["front", "side"]
    assert WaveFeed(tmp_path / "no_existe.json", "bodyweight_squat").update(session) == (None, None)


def test_series_advice_in_summary_and_detail(client, user):
    from types import SimpleNamespace

    from app.analysis import serialize
    advice = {"main": {"error": "talones", "rule_id": "squat_talones", "message": "Mantén los talones apoyados en el piso.", "p": 0.7}, "second": None}
    session = SimpleNamespace(exercise="bodyweight_squat", results=[], auto_view=False, setup=None, view_warning=None, series_advice=lambda: advice)
    summary = serialize.summary(session, 5.0)
    assert summary["advice"] == {"main": {"rule_id": "squat_talones", "message": advice["main"]["message"]}, "second": None}   # sin puntajes
    from app.analysis.store import save_evaluation
    saved = save_evaluation(user["id"], "sentadilla", "side", "live", summary)
    assert client.get(f"/api/v1/evaluations/{saved}").json()["summary"]["advice"]["main"]["rule_id"] == "squat_talones"
    session.series_advice = lambda: None
    assert serialize.summary(session, 5.0)["advice"] is None
