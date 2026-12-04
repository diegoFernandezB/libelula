from dataclasses import dataclass, field
from datetime import datetime
import math
from typing import Dict, List, Optional


DEFAULT_MEAL_TARGETS: Dict[str, float] = {
    "desayuno": 60.0,
    "almuerzo": 60.0,
    "once": 60.0,
    "cena": 40.0,
}


@dataclass
class CalcParams:
    target_glucose: float = 120.0
    isf: float = 60.0
    icr: float = 15.0
    step_u: float = 1.0
    max_bolus_u: float = 8.0
    max_basal_u: float = 30.0
    iob_duration_hours: float = 4.0
    basal_gap_hours: float = 14.0
    ketone_threshold: float = 250.0
    low_glucose_block: float = 70.0
    plausible_min: float = 30.0
    plausible_max: float = 600.0
    meal_targets_g: Dict[str, float] = field(
        default_factory=lambda: dict(DEFAULT_MEAL_TARGETS)
    )


@dataclass
class BolusEvent:
    timestamp: datetime
    units: float
    active: bool = True


@dataclass
class BasalEvent:
    timestamp: datetime
    units: float
    active: bool = True


@dataclass
class FoodEntry:
    name: str
    carbs_low_g: float
    carbs_high_g: Optional[float] = None
    verified: bool = False


@dataclass
class MealEvaluation:
    meal_type: Optional[str]
    total_carbs_g: float
    target_g: Optional[float]
    exceeds_target: bool
    has_unverified_items: bool
    alerts: List[str] = field(default_factory=list)


@dataclass
class BasalEvaluation:
    units: float
    requires_extra_confirmation: bool
    hours_since_last_basal: Optional[float]
    alerts: List[str] = field(default_factory=list)


@dataclass
class BolusResult:
    allowed: bool
    blocked_reason: Optional[str]
    exact_u: float
    rounded_u: float
    remainder_u: float
    carbs_u: float
    correction_u: float
    iob_u: float
    zero_with_carbs: bool
    requires_extra_confirmation: bool
    alerts: List[str] = field(default_factory=list)


def round_down_to_step(value: float, step: float) -> float:
    if value <= 0 or step <= 0:
        return 0.0
    steps = math.floor((value + 1e-12) / step)
    return round(steps * step, 4)


def calculate_iob(
    now: datetime,
    bolus_history: List[BolusEvent],
    duration_hours: float = 4.0,
) -> float:
    if duration_hours <= 0:
        raise ValueError("La duración de insulina activa debe ser mayor a 0.")

    total_iob = 0.0
    for event in bolus_history:
        if not event.active or event.units <= 0:
            continue
        elapsed_hours = (now - event.timestamp).total_seconds() / 3600.0
        if 0 <= elapsed_hours < duration_hours:
            remaining_fraction = 1.0 - (elapsed_hours / duration_hours)
            total_iob += event.units * remaining_fraction

    return round(total_iob, 4)


def evaluate_basal(
    units: float,
    now: datetime,
    basal_history: Optional[List[BasalEvent]] = None,
    params: Optional[CalcParams] = None,
) -> BasalEvaluation:
    if not math.isfinite(units) or units <= 0:
        raise ValueError("La dosis basal debe ser mayor a 0.")

    cfg = params or CalcParams()
    alerts: List[str] = []
    requires_extra_confirmation = False

    if units > cfg.max_basal_u:
        requires_extra_confirmation = True
        alerts.append(
            f"La basal ({units} U) supera el tope configurado ({cfg.max_basal_u} U); exige confirmación explícita."
        )

    hours_since_last: Optional[float] = None
    if basal_history:
        valid_events = [
            e for e in basal_history if e.active and e.units > 0 and e.timestamp <= now
        ]
        if valid_events:
            last_event = max(valid_events, key=lambda e: e.timestamp)
            hours_since_last = round(
                (now - last_event.timestamp).total_seconds() / 3600.0, 2
            )
            if hours_since_last > cfg.basal_gap_hours:
                alerts.append(
                    f"Han pasado {hours_since_last} h desde la última basal (umbral: {cfg.basal_gap_hours} h)."
                )

    return BasalEvaluation(
        units=units,
        requires_extra_confirmation=requires_extra_confirmation,
        hours_since_last_basal=hours_since_last,
        alerts=alerts,
    )


def evaluate_meal(
    items: List[FoodEntry],
    meal_type: Optional[str] = None,
    params: Optional[CalcParams] = None,
) -> MealEvaluation:
    cfg = params or CalcParams()
    alerts: List[str] = []
    total_carbs = 0.0
    has_unverified = False

    for item in items:
        if not math.isfinite(item.carbs_low_g) or item.carbs_low_g < 0:
            raise ValueError(f"Carbohidratos inválidos en alimento: {item.name}")
        if item.carbs_high_g is not None and item.carbs_high_g < item.carbs_low_g:
            raise ValueError(f"Rango invertido en alimento: {item.name}")
        total_carbs += item.carbs_low_g
        if not item.verified:
            has_unverified = True

    total_carbs = round(total_carbs, 4)
    if has_unverified:
        alerts.append(
            "Incluye alimentos no verificados; se usa el valor bajo del rango estimado."
        )

    normalized_meal = meal_type.strip().lower() if meal_type else None
    target_g = cfg.meal_targets_g.get(normalized_meal) if normalized_meal else None
    exceeds_target = False

    if target_g is not None and total_carbs > target_g:
        exceeds_target = True
        alerts.append(
            f"Total de HdeC ({total_carbs} g) supera la meta configurada para {normalized_meal} ({target_g} g)."
        )

    return MealEvaluation(
        meal_type=normalized_meal,
        total_carbs_g=total_carbs,
        target_g=target_g,
        exceeds_target=exceeds_target,
        has_unverified_items=has_unverified,
        alerts=alerts,
    )


def _validate_inputs(
    glucose_mg_dl: float, carbs_g: float, iob_u: float, cfg: CalcParams
) -> None:
    if not math.isfinite(glucose_mg_dl) or glucose_mg_dl <= 0:
        raise ValueError("La glicemia debe ser un número positivo finito.")
    if not math.isfinite(carbs_g) or carbs_g < 0:
        raise ValueError("Los carbohidratos no pueden ser negativos ni no finitos.")
    if not math.isfinite(iob_u) or iob_u < 0:
        raise ValueError("La insulina activa (IOB) no puede ser negativa.")
    if cfg.isf <= 0 or cfg.icr <= 0 or cfg.step_u <= 0 or cfg.max_bolus_u < 0:
        raise ValueError("Los parámetros de cálculo deben tener valores válidos.")


def calculate_bolus(
    glucose_mg_dl: float,
    carbs_g: float = 0.0,
    iob_u: Optional[float] = None,
    now: Optional[datetime] = None,
    bolus_history: Optional[List[BolusEvent]] = None,
    params: Optional[CalcParams] = None,
) -> BolusResult:
    cfg = params or CalcParams()
    resolved_iob = (
        iob_u
        if iob_u is not None
        else (
            calculate_iob(now, bolus_history, cfg.iob_duration_hours)
            if (now is not None and bolus_history)
            else 0.0
        )
    )
    _validate_inputs(glucose_mg_dl, carbs_g, resolved_iob, cfg)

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

    if resolved_iob > 0:
        alerts.append(
            f"Insulina activa detectada ({resolved_iob} U); considera su efecto antes de corregir."
        )

    if glucose_mg_dl < cfg.low_glucose_block:
        return BolusResult(
            allowed=False,
            blocked_reason=f"Glicemia bajo {cfg.low_glucose_block} mg/dL: no se calcula bolo.",
            exact_u=0.0,
            rounded_u=0.0,
            remainder_u=0.0,
            carbs_u=0.0,
            correction_u=0.0,
            iob_u=resolved_iob,
            zero_with_carbs=False,
            requires_extra_confirmation=False,
            alerts=alerts,
        )

    carbs_u = max(0.0, carbs_g / cfg.icr)
    correction_u = max(0.0, (glucose_mg_dl - cfg.target_glucose) / cfg.isf)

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
        iob_u=resolved_iob,
        zero_with_carbs=zero_with_carbs,
        requires_extra_confirmation=requires_extra_confirmation,
        alerts=alerts,
    )