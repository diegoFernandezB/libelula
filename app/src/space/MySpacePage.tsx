import { useState } from 'react'
// @ts-expect-error El componente JavaScript no tiene declaración de TypeScript.
import { DragonflyAnimated } from '../components/LibelulaAnimada/DragonflyAnimated'
import { Icon, PageHeading } from '../components/ui'
import { MOOD_ORDER, MOODS } from '../moods/moods'
import { useSettings, type Motion, type Theme } from '../settings/settingsContext'
import type {
  CalcCoreParamsPayload,
  CareParametersValidationResult,
  EditableCareParameters,
  ReadOnlySafetyGuardrails,
  StepUnitOption,
} from '../data/useCareParameters'
import {
  DEFAULT_CARE_PARAMETERS,
  READ_ONLY_SAFETY_GUARDRAILS,
} from '../data/useCareParameters'
import './space.css'

type Tab = 'general' | 'moods' | 'parameters'

const THEMES: { id: Theme; label: string }[] = [
  { id: 'system', label: 'Automático (según tu dispositivo)' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Oscuro' },
]

const MOTIONS: { id: Motion; label: string }[] = [
  { id: 'system', label: 'Según tu dispositivo' },
  { id: 'reduced', label: 'Reducir movimiento (libélula estática)' },
]

const TAB_LABELS: Record<Tab, string> = {
  general: 'General',
  moods: 'Moods',
  parameters: 'Parámetros',
}

export function MySpacePage({
  onNavigate,
  careParameters = DEFAULT_CARE_PARAMETERS,
  careGuardrails = READ_ONLY_SAFETY_GUARDRAILS,
  calcCoreParams,
  careParamsWarning = null,
  onSaveCareParameters,
  onResetCareParameters,
}: {
  onNavigate?: (p: 'home' | 'register' | 'foods' | 'analytics' | 'exercises') => void
  careParameters?: EditableCareParameters
  careGuardrails?: ReadOnlySafetyGuardrails
  calcCoreParams?: CalcCoreParamsPayload
  careParamsWarning?: string | null
  onSaveCareParameters?: (nextInput: Partial<EditableCareParameters>) => CareParametersValidationResult
  onResetCareParameters?: () => EditableCareParameters
}) {
  const [tab, setTab] = useState<Tab>('general')

  return (
    <div className="page-content space-page">
      <PageHeading
        eyebrow="MI ESPACIO"
        title="Mi espacio"
        description="Tu apariencia, tus preferencias y cómo vuela Libélula contigo."
      />
      <div className="space-tabs" role="tablist" aria-label="Secciones de Mi espacio">
        {(['general', 'moods', 'parameters'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            className={tab === t ? 'is-active' : ''}
            onClick={() => setTab(t)}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'general' && <General onNavigate={onNavigate} onOpenParameters={() => setTab('parameters')} />}
        {tab === 'moods' && <Moods />}
        {tab === 'parameters' && (
          <ParametersTab
            key={careParameters.updatedAt ?? 'default'}
            careParameters={careParameters}
            careGuardrails={careGuardrails}
            calcCoreParams={calcCoreParams}
            careParamsWarning={careParamsWarning}
            onSaveCareParameters={onSaveCareParameters}
            onResetCareParameters={onResetCareParameters}
          />
        )}
      </div>
    </div>
  )
}

function General({
  onNavigate,
}: {
  onNavigate?: (p: 'home' | 'register' | 'foods' | 'analytics' | 'exercises') => void
  onOpenParameters: () => void
}) {
  const { theme, setTheme, motion, setMotion, storageError } = useSettings()

  return (
    <div className="space-stack">
      {storageError && (
        <p role="alert" className="space-warn">
          No pude guardar tus ajustes en este dispositivo: se perderán al cerrar la app.
        </p>
      )}

      <section className="space-section" aria-labelledby="s-perfil">
        <h2 id="s-perfil">Perfil</h2>
        <div className="space-profile">
          <span className="avatar">
            <Icon>user</Icon>
          </span>
          <div>
            <strong>Uso personal</strong>
            <p>Tus datos se guardan en este dispositivo.</p>
          </div>
        </div>
      </section>

      <section className="space-section" aria-labelledby="s-apariencia">
        <h2 id="s-apariencia">Apariencia</h2>
        <fieldset className="space-fieldset">
          <legend>Tema</legend>
          {THEMES.map((t) => (
            <label key={t.id}>
              <input
                type="radio"
                name="theme"
                checked={theme === t.id}
                onChange={() => setTheme(t.id)}
              />{' '}
              {t.label}
            </label>
          ))}
        </fieldset>
        <fieldset className="space-fieldset">
          <legend>Movimiento</legend>
          {MOTIONS.map((m) => (
            <label key={m.id}>
              <input
                type="radio"
                name="motion"
                checked={motion === m.id}
                onChange={() => setMotion(m.id)}
              />{' '}
              {m.label}
            </label>
          ))}
        </fieldset>
      </section>

      <section className="space-section" aria-labelledby="s-prefs">
        <h2 id="s-prefs">Preferencias</h2>
        <dl className="space-dl">
          <dt>Idioma</dt>
          <dd>Español</dd>
          <dt>Unidades</dt>
          <dd>Glucosa en mg/dL · carbohidratos en gramos</dd>
          <dt>Notificaciones</dt>
          <dd>Privadas: en la pantalla bloqueada se muestra contenido genérico</dd>
        </dl>
      </section>

      <section className="space-section" aria-labelledby="s-datos">
        <h2 id="s-datos">Datos</h2>
        <p className="space-note">
          Puedes cargar lecturas de tu glucómetro desde un archivo CSV (también escribiendo «cargar
          datos» en el chat).
        </p>
        {onNavigate && (
          <button
            type="button"
            className="secondary-button small-button"
            onClick={() => onNavigate('register')}
          >
            Ir a Registrar
          </button>
        )}
      </section>

      <section className="space-section" aria-labelledby="s-acerca">
        <h2 id="s-acerca">Acerca de</h2>
        <p className="space-note">
          Libélula es una herramienta de registro y apoyo informativo. No reemplaza a tu equipo médico
          ni indica tratamientos.
        </p>
      </section>
    </div>
  )
}

function ParametersTab({
  careParameters,
  careGuardrails,
  calcCoreParams,
  careParamsWarning,
  onSaveCareParameters,
  onResetCareParameters,
}: {
  careParameters: EditableCareParameters
  careGuardrails: ReadOnlySafetyGuardrails
  calcCoreParams?: CalcCoreParamsPayload
  careParamsWarning: string | null
  onSaveCareParameters?: (nextInput: Partial<EditableCareParameters>) => CareParametersValidationResult
  onResetCareParameters?: () => EditableCareParameters
}) {
  const [icr, setIcr] = useState(String(careParameters.icr))
  const [isf, setIsf] = useState(String(careParameters.isf))
  const [targetGlucose, setTargetGlucose] = useState(String(careParameters.targetGlucose))
  const [stepU, setStepU] = useState<StepUnitOption>(careParameters.stepU)
  const [iobDurationHours, setIobDurationHours] = useState(String(careParameters.iobDurationHours))
  const [desayunoTarget, setDesayunoTarget] = useState(String(careParameters.mealTargetsG.desayuno))
  const [almuerzoTarget, setAlmuerzoTarget] = useState(String(careParameters.mealTargetsG.almuerzo))
  const [onceTarget, setOnceTarget] = useState(String(careParameters.mealTargetsG.once))
  const [cenaTarget, setCenaTarget] = useState(String(careParameters.mealTargetsG.cena))
  const [maxBolusU, setMaxBolusU] = useState(String(careParameters.maxBolusU))
  const [maxBasalU, setMaxBasalU] = useState(String(careParameters.maxBasalU))
  const [basalGapHours, setBasalGapHours] = useState(String(careParameters.basalGapHours))

  const [validationErrors, setValidationErrors] = useState<string[]>([])
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault()
    setStatusMessage(null)

    if (!onSaveCareParameters) {
      setValidationErrors(['No hay controlador de guardado conectado para los parámetros.'])
      return
    }

    const result = onSaveCareParameters({
      icr: Number(icr),
      isf: Number(isf),
      targetGlucose: Number(targetGlucose),
      stepU,
      iobDurationHours: Number(iobDurationHours),
      mealTargetsG: {
        desayuno: Number(desayunoTarget),
        almuerzo: Number(almuerzoTarget),
        once: Number(onceTarget),
        cena: Number(cenaTarget),
      },
      maxBolusU: Number(maxBolusU),
      maxBasalU: Number(maxBasalU),
      basalGapHours: Number(basalGapHours),
    })

    if (!result.valid) {
      setValidationErrors(result.errors)
      return
    }

    setValidationErrors([])
    setStatusMessage('Parámetros guardados y sincronizados con la ventana activa de IOB.')
  }

  const handleReset = () => {
    setValidationErrors([])
    setStatusMessage(null)
    if (!onResetCareParameters) return
    const reset = onResetCareParameters()
    setIcr(String(reset.icr))
    setIsf(String(reset.isf))
    setTargetGlucose(String(reset.targetGlucose))
    setStepU(reset.stepU)
    setIobDurationHours(String(reset.iobDurationHours))
    setDesayunoTarget(String(reset.mealTargetsG.desayuno))
    setAlmuerzoTarget(String(reset.mealTargetsG.almuerzo))
    setOnceTarget(String(reset.mealTargetsG.once))
    setCenaTarget(String(reset.mealTargetsG.cena))
    setMaxBolusU(String(reset.maxBolusU))
    setMaxBasalU(String(reset.maxBasalU))
    setBasalGapHours(String(reset.basalGapHours))
    setStatusMessage('Parámetros restablecidos a los valores base.')
  }

  return (
    <div className="space-stack">
      {careParamsWarning && (
        <p role="alert" className="space-warn">
          {careParamsWarning}
        </p>
      )}

      {validationErrors.length > 0 && (
        <div role="alert" className="space-warn">
          <strong>Revisa los siguientes campos antes de guardar:</strong>
          <ul className="space-list">
            {validationErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {statusMessage && (
        <p role="status" className="space-note">
          {statusMessage}
        </p>
      )}

      <section className="space-section" aria-labelledby="s-parametros">
        <h2 id="s-parametros">Parámetros de cuidado</h2>
        <p className="space-note">
          Ajusta tus ratios, objetivo glucémico, duración de IOB, metas por comida y topes de
          confirmación.
        </p>

        <form className="space-form" onSubmit={handleSave}>
          <fieldset className="space-fieldset">
            <legend>Ratios, objetivo y ventana IOB</legend>
            <div className="space-grid">
              <label className="space-field">
                <span>ICR (g HdeC / U)</span>
                <input
                  className="text-input"
                  type="number"
                  step="0.5"
                  min="1"
                  max="150"
                  value={icr}
                  onChange={(e) => setIcr(e.target.value)}
                />
              </label>

              <label className="space-field">
                <span>ISF (mg/dL / U)</span>
                <input
                  className="text-input"
                  type="number"
                  step="1"
                  min="5"
                  max="400"
                  value={isf}
                  onChange={(e) => setIsf(e.target.value)}
                />
              </label>

              <label className="space-field">
                <span>Glucemia objetivo (mg/dL)</span>
                <input
                  className="text-input"
                  type="number"
                  step="1"
                  min={careGuardrails.lowGlucoseBlockMgDl}
                  max="250"
                  value={targetGlucose}
                  onChange={(e) => setTargetGlucose(e.target.value)}
                />
              </label>

              <label className="space-field">
                <span>Paso de unidad (U)</span>
                <select
                  className="text-input"
                  value={String(stepU)}
                  onChange={(e) => setStepU(Number(e.target.value) === 0.5 ? 0.5 : 1)}
                >
                  <option value="1">1.0 U</option>
                  <option value="0.5">0.5 U</option>
                </select>
              </label>

              <label className="space-field">
                <span>Duración IOB (horas)</span>
                <input
                  className="text-input"
                  type="number"
                  step="0.5"
                  min="1"
                  max="12"
                  value={iobDurationHours}
                  onChange={(e) => setIobDurationHours(e.target.value)}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="space-fieldset">
            <legend>Metas por comida (g HdeC)</legend>
            <div className="space-grid">
              <label className="space-field">
                <span>Desayuno</span>
                <input
                  className="text-input"
                  type="number"
                  step="1"
                  min="0"
                  max="400"
                  value={desayunoTarget}
                  onChange={(e) => setDesayunoTarget(e.target.value)}
                />
              </label>

              <label className="space-field">
                <span>Almuerzo</span>
                <input
                  className="text-input"
                  type="number"
                  step="1"
                  min="0"
                  max="400"
                  value={almuerzoTarget}
                  onChange={(e) => setAlmuerzoTarget(e.target.value)}
                />
              </label>

              <label className="space-field">
                <span>Once</span>
                <input
                  className="text-input"
                  type="number"
                  step="1"
                  min="0"
                  max="400"
                  value={onceTarget}
                  onChange={(e) => setOnceTarget(e.target.value)}
                />
              </label>

              <label className="space-field">
                <span>Cena</span>
                <input
                  className="text-input"
                  type="number"
                  step="1"
                  min="0"
                  max="400"
                  value={cenaTarget}
                  onChange={(e) => setCenaTarget(e.target.value)}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="space-fieldset">
            <legend>Topes de confirmación e intervalo basal</legend>
            <div className="space-grid">
              <label className="space-field">
                <span>Tope bolo (U)</span>
                <input
                  className="text-input"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="100"
                  value={maxBolusU}
                  onChange={(e) => setMaxBolusU(e.target.value)}
                />
              </label>

              <label className="space-field">
                <span>Tope basal (U)</span>
                <input
                  className="text-input"
                  type="number"
                  step="0.5"
                  min="1"
                  max="200"
                  value={maxBasalU}
                  onChange={(e) => setMaxBasalU(e.target.value)}
                />
              </label>

              <label className="space-field">
                <span>Intervalo basal (horas)</span>
                <input
                  className="text-input"
                  type="number"
                  step="1"
                  min="4"
                  max="72"
                  value={basalGapHours}
                  onChange={(e) => setBasalGapHours(e.target.value)}
                />
              </label>
            </div>
          </fieldset>

          <p className="space-note">
            Última actualización:{' '}
            {careParameters.updatedAt
              ? new Date(careParameters.updatedAt).toLocaleString('es-CL')
              : 'Sin modificaciones guardadas aún'}
          </p>

          <div className="space-actions">
            <button type="button" className="secondary-button small-button" onClick={handleReset}>
              Restablecer valores base
            </button>
            <button type="submit" className="primary-button small-button">
              Guardar parámetros
            </button>
          </div>
        </form>
      </section>

      <section className="space-section" aria-labelledby="s-guardrails">
        <h2 id="s-guardrails">Guardrails clínicos (solo lectura)</h2>
        <div className="space-guardrails">
          <p className="space-note">
            Umbrales fijos de seguridad que no se modifican desde la configuración de usuario.
          </p>
          <dl className="space-dl">
            <dt>Bloqueo hipoglucemia</dt>
            <dd>&lt; {careGuardrails.lowGlucoseBlockMgDl} mg/dL</dd>
            <dt>Alerta cetonas</dt>
            <dd>&gt;= {careGuardrails.ketoneThresholdMgDl} mg/dL</dd>
            <dt>Rango plausible</dt>
            <dd>
              {careGuardrails.plausibleMinMgDl}–{careGuardrails.plausibleMaxMgDl} mg/dL
            </dd>
            {calcCoreParams && (
              <>
                <dt>Payload cálculo</dt>
                <dd>
                  ICR {calcCoreParams.icr} · ISF {calcCoreParams.isf} · IOB{' '}
                  {calcCoreParams.iob_duration_hours} h
                </dd>
              </>
            )}
          </dl>
        </div>
      </section>
    </div>
  )
}

function Moods() {
  const { mood, baseMood, moodToday, setMood } = useSettings()

  return (
    <div className="space-stack">
      <section className="space-section">
        <h2>Libélula Moods</h2>
        <p className="space-note">
          <em>Libélula adapta su vuelo a cada momento, pero sigue siendo la misma.</em> Los moods son
          distintas formas de expresarse, no distintas inteligencias.
        </p>
        {moodToday && (
          <p className="space-note" role="status">
            Hoy estás usando <strong>{MOODS[mood].name}</strong> (temporal). Tu mood habitual es{' '}
            <strong>{MOODS[baseMood].name}</strong>.{' '}
            <button type="button" className="text-button" onClick={() => setMood(baseMood)}>
              Volver a {MOODS[baseMood].name}
            </button>
          </p>
        )}
        <div className="mood-cards" role="radiogroup" aria-label="Elegir mood">
          {MOOD_ORDER.map((id) => {
            const m = MOODS[id]
            const active = mood === id
            return (
              <article
                key={id}
                className={`mood-card ${active ? 'is-active' : ''}`}
                style={{ '--mood-color': m.color } as React.CSSProperties}
              >
                <div className="mood-card-head">
                  <DragonflyAnimated size={56} mood={id} />
                  <div>
                    <h3>{m.name}</h3>
                    <p>
                      {m.focus}
                      {id === 'luk' ? ' · predeterminado' : ''}
                    </p>
                  </div>
                </div>
                <dl>
                  <dt>Tono</dt>
                  <dd>{m.tone}</dd>
                  <dt>Vuelo</dt>
                  <dd>{m.visual}</dd>
                  <dt>Vista</dt>
                  <dd>{m.ui}</dd>
                  <dt>«¿Cómo estuvo tu glucosa esta semana?»</dt>
                  <dd>{m.example}</dd>
                </dl>
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={
                    active ? 'primary-button small-button' : 'secondary-button small-button'
                  }
                  onClick={() => setMood(id)}
                >
                  {active ? 'En uso' : `Usar ${m.name}`}
                </button>
              </article>
            )
          })}
        </div>
      </section>

      <section className="space-section" aria-labelledby="m-reglas">
        <h2 id="m-reglas">Reglas que no cambian</h2>
        <ul className="space-list">
          <li>
            Los tres moods acceden a toda la información y muestran siempre las alertas
            importantes. Ninguno oculta algo relevante para tu seguridad por ser más breve.
          </li>
          <li>
            Glik: máxima profundidad visual y analítica. Gluk: máxima claridad y acompañamiento.
            Luk: máxima eficiencia y equilibrio.
          </li>
          <li>
            Libélula puede sugerirte otro mood (por ejemplo, Glik al revisar un informe extenso),
            pero nunca lo cambia sin tu autorización.
          </li>
          <li>
            Si rechazas una sugerencia, no vuelve a hacerla en ese contexto durante 48 horas.
          </li>
          <li>
            Ante una alerta importante se suspenden las sugerencias y se prioriza la información
            directa.
          </li>
          <li>
            Cambiar de mood no reinicia tu conversación ni pierde el contexto. Tu elección se conserva
            entre sesiones.
          </li>
        </ul>
      </section>
    </div>
  )
}