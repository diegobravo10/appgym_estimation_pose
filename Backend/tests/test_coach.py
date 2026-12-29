from app.analysis.coach import RULE_CUES, Coach, phrases


def rep(n, verdict, rule=None, severity=0.2, trainer=None):
    messages = [{"rule_id": rule, "message": "x", "severity": severity}] if rule else []
    return {"number": n, "verdict": verdict, "messages": messages, "trainer": trainer}


def test_praise_streak_and_fix():
    coach = Coach("bodyweight_squat", seed=1)
    spoken = []
    for r in [rep(1, "incorrecta", "squat_profundidad"), rep(2, "incorrecta", "squat_profundidad"),
              rep(3, "correcta"), rep(4, "correcta"), rep(5, "correcta")]:
        coach.feedback(r)
        spoken.append(r["spoken"])
    assert spoken[0][0] == "1." and spoken[0][-1] in ("Baja más la cadera.", "Más abajo, muslos paralelos al piso.",
                                                     "Más profundidad en la bajada.")
    assert spoken[1][1] in ("Otra vez:", "De nuevo:", "Todavía:")
    assert spoken[1][-1] != spoken[0][-1]                       # rota la forma de decirlo
    assert spoken[2][1] in ("¡Ahora sí, corregido!", "¡Mucho mejor!", "¡Eso, así se hace!")
    assert spoken[4][1] == "¡Tres seguidas bien!"


def test_fallback_never_mentions_trainer():
    coach = Coach("push_up", seed=2)
    r = rep(1, "incorrecta", "respaldo_entrenador", trainer={"signal": "línea del cuerpo", "peak_phase_pct": 70.0})
    r["messages"][0]["message"] = "Revisa la subida: en línea del cuerpo te alejas del entrenador."
    coach.feedback(r)
    assert r["messages"][0]["message"] == "Cuida la línea del cuerpo durante la subida."
    assert "entrenador" not in " ".join(r["spoken"])


def test_every_spoken_part_is_preloaded():
    exercise, rules = "bodyweight_squat", ["squat_profundidad", "squat_flexion_cadera"]
    known = set(phrases(exercise, rules, setup=True))
    coach = Coach(exercise, seed=3)
    for n in range(1, 13):
        r = rep(n, "incorrecta" if n % 3 else "correcta", rules[n % 2], severity=1.5 if n == 4 else 0.1)
        coach.feedback(r)
        assert set(r["spoken"]) <= known, r["spoken"]
    fb = rep(13, "incorrecta", "respaldo_entrenador", trainer={"signal": "tronco", "peak_phase_pct": 10.0})
    coach.feedback(fb)
    assert set(fb["spoken"]) <= known


def test_spanish_contractions():
    coach = Coach("bodyweight_squat", seed=0)
    for n in range(1, 4):
        r = rep(n, "incorrecta", "respaldo_entrenador", trainer={"signal": "tronco", "peak_phase_pct": 80.0})
        coach.feedback(r)
        assert " a el " not in r["spoken"][-1]


def test_uncertain_verdict_neither_praises_nor_breaks_streak():
    coach = Coach("push_up", seed=4)
    spoken = []
    for r in [rep(1, "correcta"), rep(2, "sin_veredicto"), rep(3, "sin_veredicto", "pushup_cadera_alta_3d"),
              rep(4, "correcta")]:
        coach.feedback(r)
        spoken.append(r["spoken"])
    assert spoken[1] == ["2."]                                   # sin felicitar ni corregir
    assert spoken[2][1] in ("Baja la cadera.", "Cuerpo en línea recta.", "Cadera alineada, no la subas.")
    assert coach.streak == 2                                     # la racha sigue: 1 y 4 correctas


def test_every_installed_rule_has_spoken_phrases():
    import json

    from app.config import Settings

    rules = json.loads(Settings().rules_json.read_text(encoding="utf-8"))["rules"]
    assert rules and {r["rule_id"] for r in rules} <= set(RULE_CUES)
