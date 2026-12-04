from dataclasses import dataclass, field
import math
from typing import List, Optional


@dataclass
class CalcParams:
    target_glucose: float = 120.0
    isf: float = 60.0
    icr: float = 15.0
    step_u: float = 1.0
    max_bolus_u: float = 8.0
    ketone_threshold: float = 250.0
    low_glucose_block: float = 70.0
    plausible_min: float = 30.0
    plausible_max: float = 600.0


@dataclass
class BolusResult:
    allowed: bool
    blocked_reason: Optional[str]
    exact_u: float
    rounded_u: float
    remainder_u: float
    carbs_u: float
    correction_u: float
    zero_with_carbs: bool
    requires_extra_confirmation: bool
    alerts: List[str] = field(default_factory=list)


def round_down_to_step(value: float, step: float) -> float:
    if value <= 0 or step <= 0:
        return 0.0
    steps = math.floor((value + 1e-12) / step)
    return round(steps * step, 4)


def calculate_bolus(
    glucose_mg_dl: float,
    carbs_g: float = 0.0,
    iob_u: float = 0.0,
    params: Optional[CalcParams] = None,
) -> BolusResult:
    cfg = params or CalcParams()
    alerts: List[str] = []
    requires_extra_confirmation = False

    if glucose_mg_dl < cfg.plausible_min or glucose_mg_dl > cfg.plausible_max:
        alerts.append(
            f"Glicemia ({glucose_mg_dl} mg/dL) fuera de rango plausible ({cfg.plausible_min}-{cfg.plausible_max} mg/dL); revisa la medición."
        )

    if glucose_mg_dl >= cfg.ketone_threshold:
        alerts.append(
            f"Glicemia >= {cfg.ketone_threshold} mg/dL: considera medir cetonas."
        )

    if iob_u > 0:
        alerts.append(
            f"Insulina activa detectada ({iob_u} U); considera su efecto antes de corregir."
        )

    if carbs_g < 0:
        raise ValueError("Los carbohidratos no pueden ser negativos.")

    if glucose_mg_dl < cfg.low_glucose_block:
        return BolusResult(
            allowed=False,
            blocked_reason=f"Glicemia bajo {cfg.low_glucose_block} mg/dL: no se calcula bolo.",
            exact_u=0.0,
            rounded_u=0.0,
            remainder_u=0.0,
            carbs_u=0.0,
            correction_u=0.0,
            zero_with_carbs=False,
            requires_extra_confirmation=False,
            alerts=alerts,
        )

    carbs_u = max(0.0, carbs_g / cfg.icr) if cfg.icr > 0 else 0.0
    raw_correction = (glucose_mg_dl - cfg.target_glucose) / cfg.isf if cfg.isf > 0 else 0.0
    correction_u = max(0.0, raw_correction)

    exact_u = round(max(0.0, carbs_u + correction_u), 4)
    rounded_u = round_down_to_step(exact_u, cfg.step_u)
    remainder_u = round(max(0.0, exact_u - rounded_u), 4)

    zero_with_carbs = carbs_g > 0 and rounded_u == 0.0
    if zero_with_carbs:
        alerts.append(
            "La fórmula da 0 U a inyectar con carbohidratos registrados; revisa antes de decidir."
        )

    if rounded_u > cfg.max_bolus_u:
        requires_extra_confirmation = True
        alerts.append(
            f"La dosis a inyectar ({rounded_u} U) supera el tope configurado ({cfg.max_bolus_u} U); exige confirmación explícita."
        )

    return BolusResult(
        allowed=True,
        blocked_reason=None,
        exact_u=exact_u,
        rounded_u=rounded_u,
        remainder_u=remainder_u,
        carbs_u=round(carbs_u, 4),
        correction_u=round(correction_u, 4),
        zero_with_carbs=zero_with_carbs,
        requires_extra_confirmation=requires_extra_confirmation,
        alerts=alerts,
    )