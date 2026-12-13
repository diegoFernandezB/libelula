export type MicroDialogueTopic = 'alcohol' | 'exercise' | 'out_of_routine_meal'

export interface ThresholdRule {
  minValue: number | null
  maxValue: number | null
  unit: string | null
  configured: boolean
}

export interface MicroDialogueCopySpec {
  topic: MicroDialogueTopic
  title: string
  prompt: string
  quickChips: string[]
  onlyLogLabel: string
  disclaimerText: string
  threshold: ThresholdRule
}

export interface ThreePillarsSpec {
  pillars: {
    id: string
    title: string
    description: string
    configured: boolean
  }[]
}

export interface ExerciseCopilotRulesSpec {
  enabled: boolean
  preExerciseWindowMinutes: number | null
  minSafeGlucoseMgDl: number | null
  maxSafeGlucoseMgDl: number | null
  guidanceText: string
  honestMissingDataText: string
}

export interface ClinicalRulesConfig {
  version: string
  reviewedByTeam: boolean
  microDialogues: Record<MicroDialogueTopic, MicroDialogueCopySpec>
  threePillars: ThreePillarsSpec
  exerciseCopilot: ExerciseCopilotRulesSpec
}

export const CLINICAL_RULES: ClinicalRulesConfig = {
  version: 'draft-pending-clinical-review',
  reviewedByTeam: false,
  microDialogues: {
    alcohol: {
      topic: 'alcohol',
      title: '',
      prompt: '',
      quickChips: [],
      onlyLogLabel: 'Solo registrar',
      disclaimerText: '',
      threshold: {
        minValue: null,
        maxValue: null,
        unit: null,
        configured: false,
      },
    },
    exercise: {
      topic: 'exercise',
      title: '',
      prompt: '',
      quickChips: [],
      onlyLogLabel: 'Solo registrar',
      disclaimerText: '',
      threshold: {
        minValue: null,
        maxValue: null,
        unit: null,
        configured: false,
      },
    },
    out_of_routine_meal: {
      topic: 'out_of_routine_meal',
      title: '',
      prompt: '',
      quickChips: [],
      onlyLogLabel: 'Solo registrar',
      disclaimerText: '',
      threshold: {
        minValue: null,
        maxValue: null,
        unit: null,
        configured: false,
      },
    },
  },
  threePillars: {
    pillars: [
      { id: 'pillar-1', title: '', description: '', configured: false },
      { id: 'pillar-2', title: '', description: '', configured: false },
      { id: 'pillar-3', title: '', description: '', configured: false },
    ],
  },
  exerciseCopilot: {
    enabled: false,
    preExerciseWindowMinutes: null,
    minSafeGlucoseMgDl: null,
    maxSafeGlucoseMgDl: null,
    guidanceText: '',
    honestMissingDataText:
      'Aún faltan registros de insulina, actividad o parámetros clínicos configurados para ofrecer orientación previa al ejercicio.',
  },
}