import { useCallback, useState } from 'react'

export type StepUnitOption = 0.5 | 1

export interface MealTargetsConfig {
  desayuno: number
  almuerzo: number
  once: number
  cena: number
}

export interface EditableCareParameters {
  icr: number
  isf: number
  targetGlucose: number
  stepU: StepUnitOption
  iobDurationHours: number
  mealTargetsG: MealTargetsConfig
  maxBolusU: number
  maxBasalU: number
  basalGapHours: number
  updatedAt: string | null
}

export interface ReadOnlySafetyGuardrails {
  lowGlucoseBlockMgDl: number
  ketoneThresholdMgDl: number
  plausibleMinMgDl: number
  plausibleMaxMgDl: number
}

export interface CareParametersValidationResult {
  valid: boolean
  errors: string[]
  sanitized: EditableCareParameters
}

export interface CalcCoreParamsPayload {
  target_glucose: number
  isf: number
  icr: number
  step_u: number
  max_bolus_u: number
  max_basal_u: number
  iob_duration_hours: number
  basal_gap_hours: number
  ketone_threshold: number
  low_glucose_block: number
  plausible_min: number
  plausible_max: number
  meal_targets_g: MealTargetsConfig
}

const STORAGE_KEY = 'libelula:care-parameters:v1'

export const READ_ONLY_SAFETY_GUARDRAILS: ReadOnlySafetyGuardrails = {
  lowGlucoseBlockMgDl: 70,
  ketoneThresholdMgDl: 250,
  plausibleMinMgDl: 30,
  plausibleMaxMgDl: 600,
}

export const DEFAULT_CARE_PARAMETERS: EditableCareParameters = {
  icr: 15,
  isf: 60,
  targetGlucose: 120,
  stepU: 1,
  iobDurationHours: 4,
  mealTargetsG: {
    desayuno: 60,
    almuerzo: 60,
    once: 60,
    cena: 40,
  },
  maxBolusU: 8,
  maxBasalU: 30,
  basalGapHours: 14,
  updatedAt: null,
}

function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export function validateCareParameters(
  input: Partial<EditableCareParameters>,
  fallback: EditableCareParameters = DEFAULT_CARE_PARAMETERS,
): CareParametersValidationResult {
  const errors: string[] = []

  const icr = Number(input.icr)
  if (!isFinitePositive(icr) || icr < 1 || icr > 150) {
    errors.push('El ratio ICR debe ser un número mayor a 0 (rango sugerido: 1 a 150 g/U).')
  }

  const isf = Number(input.isf)
  if (!isFinitePositive(isf) || isf < 5 || isf > 400) {
    errors.push('El factor de sensibilidad ISF debe ser mayor a 0 (rango sugerido: 5 a 400 mg/dL/U).')
  }

  const targetGlucose = Number(input.targetGlucose)
  if (
    !isFinitePositive(targetGlucose) ||
    targetGlucose < READ_ONLY_SAFETY_GUARDRAILS.lowGlucoseBlockMgDl ||
    targetGlucose > 250
  ) {
    errors.push(
      `La glucemia objetivo debe ser al menos ${READ_ONLY_SAFETY_GUARDRAILS.lowGlucoseBlockMgDl} mg/dL y hasta 250 mg/dL.`,
    )
  }

  const rawStep = Number(input.stepU)
  const stepU: StepUnitOption = rawStep === 0.5 ? 0.5 : 1
  if (rawStep !== 0.5 && rawStep !== 1) {
    errors.push('El incremento de dosis debe ser 0.5 U o 1 U.')
  }

  const iobDurationHours = Number(input.iobDurationHours)
  if (!isFinitePositive(iobDurationHours) || iobDurationHours < 1 || iobDurationHours > 12) {
    errors.push('La duración de insulina activa (IOB) debe estar entre 1 y 12 horas.')
  }

  const mealInput = input.mealTargetsG ?? fallback.mealTargetsG
  const desayuno = Number(mealInput.desayuno)
  const almuerzo = Number(mealInput.almuerzo)
  const once = Number(mealInput.once)
  const cena = Number(mealInput.cena)

  if (
    !isFiniteNonNegative(desayuno) ||
    !isFiniteNonNegative(almuerzo) ||
    !isFiniteNonNegative(once) ||
    !isFiniteNonNegative(cena) ||
    desayuno > 400 ||
    almuerzo > 400 ||
    once > 400 ||
    cena > 400
  ) {
    errors.push('Las metas de carbohidratos por comida deben ser valores de 0 a 400 g.')
  }

  const maxBolusU = Number(input.maxBolusU)
  if (!isFinitePositive(maxBolusU) || maxBolusU < 0.5 || maxBolusU > 100) {
    errors.push('El tope de bolo para confirmación extra debe estar entre 0.5 y 100 U.')
  }

  const maxBasalU = Number(input.maxBasalU)
  if (!isFinitePositive(maxBasalU) || maxBasalU < 1 || maxBasalU > 200) {
    errors.push('El tope de basal para confirmación extra debe estar entre 1 y 200 U.')
  }

  const basalGapHours = Number(input.basalGapHours)
  if (!isFinitePositive(basalGapHours) || basalGapHours < 4 || basalGapHours > 72) {
    errors.push('El umbral de horas entre basales debe estar entre 4 y 72 horas.')
  }

  const sanitized: EditableCareParameters = {
    icr: isFinitePositive(icr) ? Math.round(icr * 100) / 100 : fallback.icr,
    isf: isFinitePositive(isf) ? Math.round(isf * 100) / 100 : fallback.isf,
    targetGlucose: isFinitePositive(targetGlucose)
      ? Math.round(targetGlucose * 10) / 10
      : fallback.targetGlucose,
    stepU,
    iobDurationHours: isFinitePositive(iobDurationHours)
      ? Math.round(iobDurationHours * 100) / 100
      : fallback.iobDurationHours,
    mealTargetsG: {
      desayuno: isFiniteNonNegative(desayuno) ? Math.round(desayuno * 10) / 10 : fallback.mealTargetsG.desayuno,
      almuerzo: isFiniteNonNegative(almuerzo) ? Math.round(almuerzo * 10) / 10 : fallback.mealTargetsG.almuerzo,
      once: isFiniteNonNegative(once) ? Math.round(once * 10) / 10 : fallback.mealTargetsG.once,
      cena: isFiniteNonNegative(cena) ? Math.round(cena * 10) / 10 : fallback.mealTargetsG.cena,
    },
    maxBolusU: isFinitePositive(maxBolusU) ? Math.round(maxBolusU * 100) / 100 : fallback.maxBolusU,
    maxBasalU: isFinitePositive(maxBasalU) ? Math.round(maxBasalU * 100) / 100 : fallback.maxBasalU,
    basalGapHours: isFinitePositive(basalGapHours)
      ? Math.round(basalGapHours * 100) / 100
      : fallback.basalGapHours,
    updatedAt: input.updatedAt ?? fallback.updatedAt,
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  }
}

export function toCalcCoreParams(
  params: EditableCareParameters,
  guardrails: ReadOnlySafetyGuardrails = READ_ONLY_SAFETY_GUARDRAILS,
): CalcCoreParamsPayload {
  return {
    target_glucose: params.targetGlucose,
    isf: params.isf,
    icr: params.icr,
    step_u: params.stepU,
    max_bolus_u: params.maxBolusU,
    max_basal_u: params.maxBasalU,
    iob_duration_hours: params.iobDurationHours,
    basal_gap_hours: params.basalGapHours,
    ketone_threshold: guardrails.ketoneThresholdMgDl,
    low_glucose_block: guardrails.lowGlucoseBlockMgDl,
    plausible_min: guardrails.plausibleMinMgDl,
    plausible_max: guardrails.plausibleMaxMgDl,
    meal_targets_g: { ...params.mealTargetsG },
  }
}

function loadStoredParameters(): {
  value: EditableCareParameters
  storageWarning: string | null
} {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { value: DEFAULT_CARE_PARAMETERS, storageWarning: null }
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return { value: DEFAULT_CARE_PARAMETERS, storageWarning: null }
    }
    const parsed = JSON.parse(raw) as Partial<EditableCareParameters>
    const result = validateCareParameters(parsed, DEFAULT_CARE_PARAMETERS)
    return {
      value: {
        ...result.sanitized,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      },
      storageWarning: null,
    }
  } catch {
    return {
      value: DEFAULT_CARE_PARAMETERS,
      storageWarning:
        'No se pudieron leer los parámetros guardados en este dispositivo; se usan los valores base.',
    }
  }
}

function persistParametersToStorage(nextValue: EditableCareParameters): string | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextValue))
    return null
  } catch {
    return 'No se pudieron guardar los parámetros en el almacenamiento local del dispositivo.'
  }
}

export function useCareParameters() {
  const [initialState] = useState(() => loadStoredParameters())
  const [parameters, setParameters] = useState<EditableCareParameters>(initialState.value)
  const [storageWarning, setStorageWarning] = useState<string | null>(initialState.storageWarning)

  const saveParameters = useCallback(
    (nextInput: Partial<EditableCareParameters>): CareParametersValidationResult => {
      const check = validateCareParameters(nextInput, parameters)
      if (!check.valid) {
        return check
      }

      const stamped: EditableCareParameters = {
        ...check.sanitized,
        updatedAt: new Date().toISOString(),
      }
      setParameters(stamped)
      setStorageWarning(persistParametersToStorage(stamped))

      return {
        valid: true,
        errors: [],
        sanitized: stamped,
      }
    },
    [parameters],
  )

  const resetParameters = useCallback(() => {
    const resetValue: EditableCareParameters = {
      ...DEFAULT_CARE_PARAMETERS,
      mealTargetsG: { ...DEFAULT_CARE_PARAMETERS.mealTargetsG },
      updatedAt: new Date().toISOString(),
    }
    setParameters(resetValue)
    setStorageWarning(persistParametersToStorage(resetValue))
    return resetValue
  }, [])

  return {
    parameters,
    guardrails: READ_ONLY_SAFETY_GUARDRAILS,
    calcCoreParams: toCalcCoreParams(parameters, READ_ONLY_SAFETY_GUARDRAILS),
    storageWarning,
    saveParameters,
    resetParameters,
    validateCareParameters,
  }
}