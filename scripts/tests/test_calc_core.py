from datetime import datetime, timedelta
import pytest

from scripts.calc_core import (
    BasalEvent,
    BolusEvent,
    CalcParams,
    FoodEntry,
    calculate_bolus,
    calculate_iob,
    evaluate_basal,
    evaluate_meal,
)


def test_calculo_con_redondeo_hacia_abajo():
    params = CalcParams(target_glucose=120.0, isf=60.0, icr=15.0, step_u=1.0)
    res = calculate_bolus(glucose_mg_dl=200.0, carbs_g=60.0, params=params)

    assert res.allowed is True
    assert res.carbs_u == 4.0
    assert pytest.approx(res.correction_u, rel=1e-3) == 1.3333
    assert pytest.approx(res.exact_u, rel=1e-3) == 5.3333
    assert res.rounded_u == 5.0
    assert pytest.approx(res.remainder_u, rel=1e-3) == 0.3333


def test_umbral_70_limite_exacto():
    blocked = calculate_bolus(glucose_mg_dl=69.9, carbs_g=30.0)
    allowed = calculate_bolus(glucose_mg_dl=70.0, carbs_g=30.0)

    assert blocked.allowed is False
    assert allowed.allowed is True


def test_umbral_cetonas_250_limite_exacto():
    below = calculate_bolus(glucose_mg_dl=249.9, carbs_g=0.0)
    at_limit = calculate_bolus(glucose_mg_dl=250.0, carbs_g=0.0)

    assert not any("cetonas" in a.lower() for a in below.alerts)
    assert any("cetonas" in a.lower() for a in at_limit.alerts)


def test_glucosa_bajo_meta_con_carbohidratos_no_resta_correccion():
    params = CalcParams(target_glucose=120.0, isf=60.0, icr=20.0, step_u=1.0)
    res = calculate_bolus(glucose_mg_dl=95.0, carbs_g=40.0, params=params)

    assert res.allowed is True
    assert res.correction_u == 0.0
    assert res.carbs_u == 2.0
    assert res.rounded_u == 2.0


def test_cero_u_con_carbohidratos_dispara_alerta():
    params = CalcParams(target_glucose=120.0, isf=60.0, icr=100.0, step_u=1.0)
    res = calculate_bolus(glucose_mg_dl=100.0, carbs_g=40.0, params=params)

    assert res.allowed is True
    assert res.rounded_u == 0.0
    assert res.zero_with_carbs is True
    assert len(res.alerts) >= 1


def test_tope_bolo_exige_confirmacion_extra():
    params = CalcParams(max_bolus_u=4.0, step_u=1.0, icr=10.0)
    res = calculate_bolus(glucose_mg_dl=180.0, carbs_g=60.0, params=params)

    assert res.allowed is True
    assert res.requires_extra_confirmation is True
    assert any("tope" in a.lower() for a in res.alerts)


@pytest.mark.parametrize("bad_glucose", [0.0, -50.0, float("nan"), float("inf")])
def test_glucemia_invalida_lanza_error(bad_glucose):
    with pytest.raises(ValueError):
        calculate_bolus(glucose_mg_dl=bad_glucose, carbs_g=20.0)


def test_carbohidratos_negativos_lanza_error():
    with pytest.raises(ValueError):
        calculate_bolus(glucose_mg_dl=140.0, carbs_g=-10.0)


def test_iob_decaimiento_e_ignora_anulados():
    now = datetime(2026, 12, 4, 14, 0)
    history = [
        BolusEvent(timestamp=now - timedelta(hours=1), units=4.0, active=True),
        BolusEvent(timestamp=now - timedelta(hours=2), units=64.0, active=False),
        BolusEvent(timestamp=now - timedelta(hours=5), units=3.0, active=True),
    ]
    iob = calculate_iob(now=now, bolus_history=history, duration_hours=4.0)
    assert iob == 3.0

    res = calculate_bolus(glucose_mg_dl=190.0, carbs_g=0.0, now=now, bolus_history=history)
    assert res.iob_u == 3.0
    assert any("insulina activa" in a.lower() for a in res.alerts)


def test_basal_tope_y_brecha_mayor_14h():
    now = datetime(2026, 12, 4, 22, 30)
    history = [BasalEvent(timestamp=now - timedelta(hours=15), units=24.0, active=True)]

    eval_res = evaluate_basal(units=32.0, now=now, basal_history=history)
    assert eval_res.requires_extra_confirmation is True
    assert eval_res.hours_since_last_basal == 15.0
    assert any("tope" in a.lower() for a in eval_res.alerts)
    assert any("14.0 h" in a for a in eval_res.alerts)


def test_comida_usa_valor_bajo_y_compara_meta_cena():
    items = [
        FoodEntry(name="Arroz cocido", carbs_low_g=30.0, carbs_high_g=38.0, verified=False),
        FoodEntry(name="Ensalada", carbs_low_g=15.0, verified=True),
    ]
    meal_res = evaluate_meal(items=items, meal_type="cena")

    assert meal_res.total_carbs_g == 45.0
    assert meal_res.target_g == 40.0
    assert meal_res.exceeds_target is True
    assert meal_res.has_unverified_items is True
    
def test_exacto_en_limite_no_deja_remanente_por_flotantes():
    params = CalcParams(target_glucose=120.0, isf=60.0, icr=15.0, step_u=1.0)
    res = calculate_bolus(glucose_mg_dl=180.0, carbs_g=30.0, params=params)

    assert res.exact_u == 3.0
    assert res.rounded_u == 3.0
    assert res.remainder_u == 0.0
    assert res.zero_with_carbs is False


def test_evento_futuro_no_genera_iob_negativo():
    now = datetime(2026, 12, 4, 15, 45)
    future_bolus = [BolusEvent(timestamp=now + timedelta(minutes=30), units=4.0, active=True)]

    iob = calculate_iob(now=now, bolus_history=future_bolus, duration_hours=4.0)
    assert iob == 0.0


def test_alertas_multiples_se_acumulan():
    params = CalcParams(max_bolus_u=5.0, ketone_threshold=250.0, step_u=1.0, icr=15.0, isf=60.0)
    now = datetime(2026, 12, 4, 15, 45)
    history = [BolusEvent(timestamp=now - timedelta(hours=1), units=2.0, active=True)]

    res = calculate_bolus(
        glucose_mg_dl=280.0,
        carbs_g=60.0,
        now=now,
        bolus_history=history,
        params=params,
    )

    assert res.iob_u > 0
    assert res.requires_extra_confirmation is True
    assert any("cetonas" in a.lower() for a in res.alerts)
    assert any("insulina activa" in a.lower() for a in res.alerts)
    assert any("tope" in a.lower() for a in res.alerts)