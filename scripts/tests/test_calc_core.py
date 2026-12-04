import pytest
from scripts.calc_core import CalcParams, calculate_bolus


def test_calculo_con_redondeo_hacia_abajo():
    params = CalcParams(target_glucose=120.0, isf=60.0, icr=15.0, step_u=1.0)
    res = calculate_bolus(glucose_mg_dl=200.0, carbs_g=60.0, params=params)

    assert res.allowed is True
    assert res.carbs_u == 4.0
    assert pytest.approx(res.correction_u, rel=1e-3) == 1.3333
    assert pytest.approx(res.exact_u, rel=1e-3) == 5.3333
    assert res.rounded_u == 5.0
    assert pytest.approx(res.remainder_u, rel=1e-3) == 0.3333


def test_bloqueo_bajo_70_mg_dl():
    res = calculate_bolus(glucose_mg_dl=65.0, carbs_g=40.0)

    assert res.allowed is False
    assert res.rounded_u == 0.0
    assert res.blocked_reason is not None


def test_cero_u_con_carbohidratos_dispara_alerta():
    params = CalcParams(target_glucose=120.0, isf=60.0, icr=100.0, step_u=1.0)
    res = calculate_bolus(glucose_mg_dl=100.0, carbs_g=40.0, params=params)

    assert res.allowed is True
    assert res.rounded_u == 0.0
    assert res.zero_with_carbs is True
    assert len(res.alerts) >= 1


def test_cetonas_y_tope_exigen_confirmacion_extra():
    params = CalcParams(max_bolus_u=6.0, ketone_threshold=250.0)
    res = calculate_bolus(glucose_mg_dl=320.0, carbs_g=90.0, params=params)

    assert res.allowed is True
    assert res.requires_extra_confirmation is True
    assert any("cetonas" in a.lower() for a in res.alerts)
    assert any("tope" in a.lower() for a in res.alerts)


def test_carbohidratos_negativos_lanza_error():
    with pytest.raises(ValueError):
        calculate_bolus(glucose_mg_dl=140.0, carbs_g=-10.0)