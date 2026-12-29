"""Redacción de la retroalimentación: convierte el resultado de gym3d en frases variadas.

No cambia QUÉ se corrige (eso lo deciden el modelo y las reglas validadas de gym3d), solo
CÓMO se dice:
  · cada regla validada tiene varias formas cortas de decirse, que se van rotando;
  · si el mismo error se repite, se dice "otra vez", y si se corrige, se reconoce;
  · las repeticiones bien hechas reciben elogios variados y rachas ("¡tres seguidas bien!");
  · el respaldo de gym3d ("te alejas del entrenador en X") se dice como "cuida X en la bajada".

La voz se envía en partes cortas (número, prefijo, corrección) para que cada parte se pueda
generar una sola vez con Cartesia y reutilizarse (ver routes/tts.py).
"""
from __future__ import annotations

import random

# Primera y segunda mitad del movimiento (igual que gym3d.app.demo.PHASE_HALVES).
PHASE_HALVES = {
    "bodyweight_squat": ("la bajada", "la subida"),
    "standing_overhead_tricep_extension": ("la bajada de la mancuerna", "la extensión"),
    "push_up": ("la bajada", "la subida"),
    "standing_dumbbell_shoulder_press": ("la subida", "la bajada"),
}

# Formas cortas de decir cada regla validada (artifacts/feedback/reglas_v9/rules.json; también las de v8 y v3).
RULE_CUES: dict[str, tuple[str, ...]] = {
    "squat_profundidad": ("Baja más la cadera.", "Más abajo, muslos paralelos al piso.", "Más profundidad en la bajada."),
    "squat_flexion_cadera": ("Lleva la cadera más atrás.", "Flexiona más la cadera.", "Cadera atrás y abajo."),
    "squat_flexion_rodilla": ("Dobla más las rodillas.", "Flexiona más las rodillas al bajar.", "Más rodilla en la bajada."),
    "squat_rango_rodilla": ("Baja más, dobla más las rodillas.", "Más recorrido de rodillas.", "Baja un poco más."),
    "squat_rango_cadera": ("Baja más, cadera atrás y abajo.", "Más recorrido de cadera.", "Lleva la cadera más abajo."),
    "squat_tronco": ("Pecho más erguido.", "No inclines tanto el tronco.", "Mantén el pecho arriba."),
    "squat_rango_profundidad": ("La bajada se queda corta.", "Baja más la cadera.", "Más profundidad, baja más."),
    "pushup_rango": ("Haz el recorrido completo.", "Baja más el pecho.", "Recorrido completo, abajo y arriba."),
    "squat_pies_juntos": ("Separa más los pies.", "Pies al ancho de los hombros.", "Abre un poco los pies."),
    "squat_pies_abiertos": ("Junta un poco los pies.", "Pies al ancho de los hombros, no más.", "Cierra un poco los pies."),
    "squat_pies_alineados": ("Pies a la par, no adelantes uno.", "Alinea los pies, uno junto al otro.",
                             "Los dos pies a la misma altura."),
    "tricep_brazo_vertical": ("Brazos verticales, codos al techo.", "Sube los codos, apuntando al techo.",
                              "Mantén los brazos rectos hacia arriba."),
    "tricep_codos_abiertos": ("Junta los codos.", "No abras los codos.", "Codos cerrados, cerca de la cabeza."),
    "tricep_extension": ("Estira más los codos arriba.", "Termina la extensión, sin bloquear.", "Brazos estirados arriba."),
    "tricep_brazo_estable": ("Fija los codos.", "Que los codos no se muevan.", "Codos quietos, mueve solo el antebrazo."),
    "pushup_profundidad": ("Baja más el pecho.", "Más abajo, pecho cerca del piso.", "Baja un poco más."),
    "pushup_cadera_alta": ("Baja la cadera.", "Cuerpo en línea recta.", "Cadera alineada, no la subas."),
    "pushup_cadera_alta_3d": ("Baja la cadera.", "Cuerpo en línea recta.", "Cadera alineada, no la subas."),
    "pushup_codos_abiertos": ("Codos más pegados al cuerpo.", "Cierra los codos.", "No abras tanto los codos."),
    "press_extension": ("Extiende del todo los brazos.", "Brazos completamente estirados arriba.", "Termina el empuje arriba."),
    "press_altura": ("Sube más las mancuernas.", "Empuja hasta arriba de la cabeza.", "Más alto, por encima de la cabeza."),
    "press_antebrazo": ("Antebrazos verticales.", "Mancuerna sobre el codo.", "Mantén los antebrazos rectos."),
    # Reglas v8 (2026-12-28).
    "squat_pies_escalonados": ("Pies a la par, no adelantes uno.", "Alinea los pies, uno junto al otro.",
                               "Los dos pies a la misma altura."),
    "squat_valgo": ("Rodillas hacia afuera.", "No juntes las rodillas.", "Rodillas en línea con los pies."),
    "squat_talones": ("Talones en el piso.", "No levantes los talones.", "Apoya todo el pie."),
    "pushup_cadera_hundida": ("Aprieta el abdomen.", "No dejes caer la cadera.", "Cuerpo en línea, cadera arriba."),
    "pushup_extension": ("Estira más los brazos arriba.", "Termina la subida, sin bloquear.", "Sube hasta estirar los brazos."),
    "press_bajada_brazo": ("Baja hasta los hombros.", "Más bajada, mancuernas a los hombros.", "Recorrido completo abajo."),
    "press_bajada_codo": ("Dobla más los codos al bajar.", "Baja hasta los hombros.", "Más bajada."),
    "press_simetria": ("Sube los dos brazos a la par.", "Brazos parejos.", "Las dos mancuernas a la misma altura."),
    # Reglas v9 (2026-12-28): una por error, con las medidas de gym3d.feedback.measures.
    "squat_rodillas_afuera": ("No abras tanto las rodillas.", "Rodillas hacia la punta de los pies.",
                              "Rodillas en línea con los pies."),
    "tricep_flexion": ("Baja más la mancuerna.", "Dobla más los codos al bajar.", "Más bajada, detrás de la cabeza."),
    "tricep_desvio_lateral": ("Mancuerna al centro, detrás de la cabeza.", "No dejes ir la mancuerna a un lado.",
                              "Baja recto, sin desviarte."),
    "tricep_tronco": ("Tronco quieto.", "Abdomen firme, no te balancees.", "No muevas la espalda."),
    "press_bajada": ("Baja hasta los hombros.", "Más bajada, mancuernas a los hombros.", "Recorrido completo abajo."),
    "press_lumbar": ("No arquees la espalda.", "Aprieta glúteos y abdomen.", "Tronco recto al empujar."),
}

# Señal de gym3d (SIGNAL_LABELS) → parte del cuerpo, para el respaldo.
BODY_PART = {
    "ángulo del codo": "los codos", "verticalidad del brazo": "la posición de los brazos",
    "apertura de codos": "la apertura de los codos", "tronco": "el tronco", "tronco (profundidad)": "el tronco",
    "codos (profundidad)": "los codos", "rodilla": "las rodillas", "cadera": "la cadera",
    "profundidad de cadera": "la profundidad de la sentadilla", "altura de muñecas": "la altura de las manos",
    "antebrazo": "los antebrazos", "muñecas (profundidad)": "las muñecas", "cadera (profundidad)": "la cadera",
    "línea del cuerpo": "la línea del cuerpo", "altura de la cadera": "la cadera", "altura del pecho": "el pecho",
}
# Partes que puede señalar el respaldo en cada ejercicio (COMPARISON_SIGNALS de gym3d).
EXERCISE_PARTS = {
    "bodyweight_squat": ("las rodillas", "la cadera", "el tronco", "la profundidad de la sentadilla"),
    "standing_overhead_tricep_extension": ("los codos", "la posición de los brazos", "la apertura de los codos", "el tronco"),
    "standing_dumbbell_shoulder_press": ("la altura de las manos", "los codos", "los antebrazos", "el tronco",
                                         "las muñecas", "la cadera"),
    "push_up": ("los codos", "la cadera", "el pecho", "la línea del cuerpo"),
}
# Comprobaciones fijas de gym3d.app.live que no están en rules.json (p. ej. STANCE_RULE_ID).
EXTRA_RULES = {"bodyweight_squat": ("squat_pies_alineados", "squat_pies_juntos", "squat_pies_abiertos")}
FALLBACK_CUES = ("Cuida {part} en {phase}.", "Controla {part} durante {phase}.", "Atento a {part} en {phase}.")
FALLBACK_TEXT = "Cuida {part} durante {phase}."
GENERIC = "Revisa la técnica."

PRAISE = ("¡Bien!", "¡Muy bien!", "¡Eso es!", "Buena repetición.", "¡Perfecto!", "Así, sigue.")
FIXED = ("¡Ahora sí, corregido!", "¡Mucho mejor!", "¡Eso, así se hace!")
STREAKS = {3: "¡Tres seguidas bien!", 5: "¡Cinco seguidas, excelente!", 10: "¡Diez seguidas, impecable!"}
REPEAT = ("Otra vez:", "De nuevo:", "Todavía:")
SEVERE = 1.0          # severidad (distancia al umbral / anchura normal) para enfatizar
EMPHASIS = ("Ojo:", "Atención:")

START_SETUP = "Quédate quieto tres segundos, de cuerpo completo."
START_GO = "¡Comienza!"
START_FLOOR = "Colócate en posición y comienza."


def _part_phase(exercise: str, trainer: dict | None) -> tuple[str, str] | None:
    if not trainer or trainer.get("signal") not in BODY_PART:
        return None
    first, second = PHASE_HALVES.get(exercise, ("la primera mitad", "la segunda mitad"))
    pct = trainer.get("peak_phase_pct")
    phase = first if pct is None or pct != pct or pct < 50 else second
    return BODY_PART[trainer["signal"]], phase


def _fill(template: str, part: str, phase: str) -> str:
    return template.format(part=part, phase=phase).replace(" a el ", " al ").replace(" de el ", " del ")


def _number(n: int) -> str:
    return f"{n}."


class Coach:
    def __init__(self, exercise: str, seed: int | None = None) -> None:
        self.exercise = exercise
        self.rng = random.Random(seed)
        self.turn: dict[str, int] = {}
        self.streak = 0
        self.last_rule: str | None = None

    def _pick(self, key: str, options: tuple[str, ...]) -> str:
        """Rota las opciones empezando en un punto al azar: nunca repite la misma dos veces seguidas."""
        if key not in self.turn:
            self.turn[key] = self.rng.randrange(len(options))
        self.turn[key] = (self.turn[key] + 1) % len(options)
        return options[self.turn[key]]

    def rewrite(self, result: dict) -> None:
        """Texto en pantalla: el respaldo de gym3d pasa a "Cuida X durante Y" (sin mencionar al entrenador)."""
        for message in result.get("messages", []):
            if message["rule_id"] == "respaldo_entrenador":
                pp = _part_phase(self.exercise, result.get("trainer"))
                message["message"] = _fill(FALLBACK_TEXT, *pp) if pp else GENERIC

    def feedback(self, result: dict) -> None:
        """Añade ``result["spoken"]``: partes de la frase que se dirá al terminar la repetición."""
        self.rewrite(result)
        parts = [_number(result["number"])]
        main = result["messages"][0] if result.get("messages") else None
        if result["verdict"] == "sin_veredicto":
            # El modelo no está seguro: no se felicita ni se corrige; solo se repite la indicación si una regla
            # dio un detalle a cuidar. La racha no se suma ni se corta.
            if main and main["rule_id"] in RULE_CUES:
                parts.append(self._pick(main["rule_id"], RULE_CUES[main["rule_id"]]))
            result["spoken"] = parts
            return
        if result["verdict"] == "correcta":
            self.streak += 1
            if self.last_rule is not None:
                parts.append(self._pick("fixed", FIXED))
            elif self.streak in STREAKS:
                parts.append(STREAKS[self.streak])
            else:
                parts.append(self._pick("praise", PRAISE))
            self.last_rule = None
        else:
            self.streak = 0
            rule = main["rule_id"] if main else "generico"
            if rule in RULE_CUES:
                cue = self._pick(rule, RULE_CUES[rule])
            elif rule == "respaldo_entrenador" and (pp := _part_phase(self.exercise, result.get("trainer"))):
                cue = _fill(self._pick("respaldo", FALLBACK_CUES), *pp)
                rule = f"respaldo|{pp[0]}"
            else:
                cue = GENERIC
            if rule == self.last_rule:
                parts.append(self._pick("repeat", REPEAT))
            elif main and (main.get("severity") or 0) >= SEVERE and rule in RULE_CUES:
                parts.append(self._pick("emphasis", EMPHASIS))
            parts.append(cue)
            self.last_rule = rule
        result["spoken"] = parts


def phrases(exercise: str, rule_ids: list[str], setup: bool, max_number: int = 20) -> list[str]:
    """Todas las frases que puede decir una sesión, para generarlas antes de empezar."""
    out = [START_SETUP if setup else START_FLOOR, START_GO]
    out += [_number(n) for n in range(1, max_number + 1)]
    out += [*PRAISE, *FIXED, *STREAKS.values(), *REPEAT, *EMPHASIS, GENERIC]
    for rule in (*rule_ids, *EXTRA_RULES.get(exercise, ())):
        out += RULE_CUES.get(rule, ())
    first, second = PHASE_HALVES.get(exercise, ("", ""))
    for part in EXERCISE_PARTS.get(exercise, ()):
        for template in FALLBACK_CUES:
            out += [_fill(template, part, phase) for phase in (first, second)]
    return list(dict.fromkeys(out))
