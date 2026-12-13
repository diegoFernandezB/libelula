import { useEffect, useMemo, useRef, useState } from 'react'
// @ts-expect-error The JavaScript component currently has no TypeScript declaration.
import { DragonflyAnimated } from './components/LibelulaAnimada/DragonflyAnimated'
// @ts-expect-error The JavaScript component currently has no TypeScript declaration.
import { DragonflyLoader } from './components/LibelulaLoader/DragonflyLoader'
// @ts-expect-error El componente JavaScript actualmente no tiene declaración de TypeScript.
import { GlucoseCsvImporter } from './components/GlucoseCsvImporter/GlucoseCsvImporter'
import { type GlucoseReading } from './utils/GlucoseCsvImporter'
import { ChatHome } from './chat/ChatHome'
import { Icon, PageHeading } from './components/ui'
import { useGlucoseReadings } from './data/useGlucoseReadings'
import { ExercisesPage } from './exercises/ExercisesPage'
import { MySpacePage } from './space/MySpacePage'
import { AppSettingsProvider } from './settings/AppSettingsProvider'
import { useSettings } from './settings/settingsContext'
import './App.css'
import './topbar.css'

type Page =
  | 'home'
  | 'register'
  | 'foods'
  | 'analytics'
  | 'space'
  | 'exercises'
  | 'rapid'
  | 'meal'

type FoodItem = {
  id: number
  name: string
  portion: string
  carbs: number | null
  status: 'verified' | 'estimated' | 'confirmed' | 'pending'
  confirmedByUser?: boolean
}

const initialFoods: FoodItem[] = [
  { id: 1, name: 'Pan integral', portion: '2 rebanadas', carbs: 28, status: 'verified' },
  { id: 2, name: 'Palta', portion: '½ unidad', carbs: 4, status: 'verified' },
  { id: 3, name: 'Yogur natural', portion: '1 pote', carbs: 15, status: 'estimated' },
]

const navItems: { id: Page; label: string; icon: string; primary?: boolean }[] = [
  { id: 'home', label: 'Home', icon: 'home', primary: true },
  { id: 'foods', label: 'Alimentos', icon: 'utensils', primary: true },
  { id: 'register', label: 'Registrar', icon: 'plus-circle', primary: true },
  { id: 'analytics', label: 'Analítica', icon: 'chart', primary: false },
  { id: 'exercises', label: 'Ejercicios', icon: 'dumbbell', primary: false },
]

const overflowNavItems = navItems.filter((item) => !item.primary)

const OWN_BACK: Page[] = ['home', 'rapid', 'meal']

function formatTopbarDate(date: Date): string {
  const formatted = new Intl.DateTimeFormat('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)

  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

function App() {
  const [stack, setStack] = useState<Page[]>(['home'])
  const page = stack[stack.length - 1]
  const { theme, motion } = useSettings()
  const [isBooting, setIsBooting] = useState(true)
  const [isLoading] = useState(false)
  const { readings: glucoseReadings, importReadings } = useGlucoseReadings()
  const [foods, setFoods] = useState<FoodItem[]>(initialFoods)
  const [showAddFood, setShowAddFood] = useState(false)
  const [newFoodName, setNewFoodName] = useState('')
  const [newFoodCarbs, setNewFoodCarbs] = useState('')
  const [newFoodStatus, setNewFoodStatus] = useState<'verified' | 'estimated' | 'pending'>('pending')
  const [correction, setCorrection] = useState('0')
  const [mealNote, setMealNote] = useState('Almuerzo')
  const [todayLabel, setTodayLabel] = useState(() => formatTopbarDate(new Date()))
  const [moreOpen, setMoreOpen] = useState(false)
  const moreMenuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsBooting(false)
    }, 1600)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const updateDate = () => {
      setTodayLabel(formatTopbarDate(new Date()))
    }

    const intervalId = window.setInterval(updateDate, 60_000)
    return () => window.clearInterval(intervalId)
  }, [])

  useEffect(() => {
    if (!moreOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreOpen(false)
      }
    }

    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [moreOpen])

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme

  const confirmedCarbs = useMemo(
    () =>
      foods.reduce(
        (sum, item) =>
          sum +
          ((item.status === 'verified' || item.status === 'confirmed') && item.carbs !== null
            ? item.carbs
            : 0),
        0,
      ),
    [foods],
  )
  const proposedCarbs = useMemo(
    () =>
      foods.reduce(
        (sum, item) =>
          sum + (item.status === 'estimated' && item.carbs !== null ? item.carbs : 0),
        0,
      ),
    [foods],
  )

  const navigate = (next: Page) => {
    setStack((cur) => (cur[cur.length - 1] === next ? cur : next === 'home' ? ['home'] : [...cur, next].slice(-12)))
    setShowAddFood(false)
    setMoreOpen(false)
  }
  const goTab = (next: Page) => {
    setStack(next === 'home' ? ['home'] : ['home', next])
    setShowAddFood(false)
    setMoreOpen(false)
  }
  const goBack = () => {
    setStack((cur) => (cur.length > 1 ? cur.slice(0, -1) : cur))
    setShowAddFood(false)
    setMoreOpen(false)
  }

  const addFood = () => {
    if (!newFoodName.trim()) return
    const carbs = newFoodCarbs.trim() === '' ? null : Number(newFoodCarbs)
    if (carbs !== null && (!Number.isFinite(carbs) || carbs < 0)) return
    setFoods((current) => [
      ...current,
      {
        id: Date.now(),
        name: newFoodName.trim(),
        portion: '1 porción',
        carbs,
        status: carbs === null ? 'pending' : newFoodStatus,
      },
    ])
    setNewFoodName('')
    setNewFoodCarbs('')
    setNewFoodStatus('pending')
    setShowAddFood(false)
  }

  const confirmEstimate = (id: number) => {
    setFoods((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status: 'confirmed', confirmedByUser: true } : item,
      ),
    )
  }

  const removeFood = (id: number) =>
    setFoods((current) => current.filter((item) => item.id !== id))

  const isOverflowActive = overflowNavItems.some((item) => item.id === page)

  if (isLoading) {
    return <DragonflyLoader theme={resolvedTheme} text="Cargando..." />
  }

  return (
    <>
      {isBooting && (
        <DragonflyLoader theme={resolvedTheme} text="Iniciando..." />
      )}

      <div className="app-shell" data-theme={theme} data-motion={motion}>
        <main className="main-area">
          <header className="topbar">
            <button
              type="button"
              className="topbar-brand brand-mobile-button"
              onClick={() => goTab('home')}
              aria-label="Ir a Home"
              title="Ir a Home"
            >
              <DragonflyAnimated size={44} className="brand-logo" />
              <strong>Libélula</strong>
            </button>

            <nav className="topbar-nav" aria-label="Navegación principal">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-link ${item.primary ? '' : 'secondary-nav-item'} ${page === item.id ? 'active' : ''}`}
                  onClick={() => goTab(item.id)}
                  aria-current={page === item.id ? 'page' : undefined}
                  title={item.label}
                >
                  <Icon>{item.icon}</Icon>
                  <span>{item.label}</span>
                </button>
              ))}

              <div className="topbar-more" ref={moreMenuRef}>
                <button
                  type="button"
                  className={`topbar-more-trigger ${isOverflowActive ? 'active' : ''}`}
                  onClick={() => setMoreOpen((open) => !open)}
                  aria-expanded={moreOpen}
                  aria-haspopup="menu"
                  aria-label="Más secciones"
                  title="Más secciones"
                >
                  <Icon>plus</Icon>
                  <span>Más</span>
                  <span className="topbar-more-caret">{moreOpen ? '▴' : '▾'}</span>
                </button>

                {moreOpen && (
                  <div className="topbar-more-menu" role="menu" aria-label="Más secciones">
                    {overflowNavItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        className={`topbar-more-item ${page === item.id ? 'active' : ''}`}
                        onClick={() => goTab(item.id)}
                        aria-current={page === item.id ? 'page' : undefined}
                      >
                        <Icon>{item.icon}</Icon>
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </nav>

            <div className="topbar-date">{todayLabel}</div>

            <button
              type="button"
              className={`icon-button profile-button ${page === 'space' ? 'active' : ''}`}
              onClick={() => goTab('space')}
              aria-label="Mi espacio"
              title="Mi espacio"
            >
              <Icon>user</Icon>
              <span className="profile-button-label">Mi espacio</span>
            </button>
          </header>

          {!OWN_BACK.includes(page) && (
            <div className="page-content back-bar">
              <button type="button" className="back-button" onClick={goBack}>
                <Icon>back</Icon>
                <span>Volver</span>
              </button>
            </div>
          )}

          {page === 'home' && (
            <ChatHome
              readyToAnimate={!isBooting}
              foods={foods}
              readings={glucoseReadings}
              onImportReadings={importReadings}
              onNavigate={navigate}
              theme={resolvedTheme}
            />
          )}
          {page === 'register' && (
            <RegisterPage
              glucoseReadings={glucoseReadings}
              onImportGlucose={importReadings}
              onOpenRapid={() => navigate('rapid')}
            />
          )}
          {page === 'rapid' && (
            <RapidPage
              confirmedCarbs={confirmedCarbs}
              proposedCarbs={proposedCarbs}
              foodCount={foods.length}
              correction={correction}
              setCorrection={setCorrection}
              mealNote={mealNote}
              setMealNote={setMealNote}
              onOpenMeal={() => navigate('meal')}
              onBack={goBack}
            />
          )}
          {page === 'meal' && (
            <MealPage
              foods={foods}
              confirmedCarbs={confirmedCarbs}
              proposedCarbs={proposedCarbs}
              showAddFood={showAddFood}
              setShowAddFood={setShowAddFood}
              newFoodName={newFoodName}
              setNewFoodName={setNewFoodName}
              newFoodCarbs={newFoodCarbs}
              setNewFoodCarbs={setNewFoodCarbs}
              newFoodStatus={newFoodStatus}
              setNewFoodStatus={setNewFoodStatus}
              onAddFood={addFood}
              onConfirmEstimate={confirmEstimate}
              onRemoveFood={removeFood}
              onBack={goBack}
            />
          )}
          {page === 'foods' && <FoodsPage onOpenMeal={() => navigate('meal')} />}
          {page === 'analytics' && <AnalyticsPage />}
          {page === 'exercises' && <ExercisesPage />}
          {page === 'space' && <MySpacePage onNavigate={navigate} />}
        </main>

        <nav className="mobile-nav" aria-label="Navegación móvil">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={page === item.id ? 'active' : ''}
              onClick={() => goTab(item.id)}
            >
              <Icon>{item.icon}</Icon>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </>
  )
}

function RegisterPage({
  glucoseReadings,
  onImportGlucose,
  onOpenRapid,
}: {
  glucoseReadings: GlucoseReading[]
  onImportGlucose: (readings: GlucoseReading[]) => void
  onOpenRapid: () => void
}) {
  const [selected, setSelected] = useState('')
  const actions = [
    { title: 'Glucemia', subtitle: 'Registrar una medición', icon: 'droplet', tone: 'glucose' },
    { title: 'Insulina basal', subtitle: 'Registrar administración', icon: 'syringe', tone: 'basal' },
    {
      title: 'Insulina rápida',
      subtitle: 'Bolo alimentario y corrección en una operación',
      icon: 'activity',
      tone: 'rapid',
      action: onOpenRapid,
    },
    { title: 'Actividad', subtitle: 'Ejercicio y movimiento', icon: 'activity', tone: 'activity' },
    { title: 'Otros eventos', subtitle: 'Notas y acontecimientos', icon: 'plus', tone: 'other' },
  ]
  return (
    <div className="page-content narrow-content">
      <PageHeading
        eyebrow="REGISTRO"
        title="¿Qué quieres registrar?"
        description="Selecciona el tipo de registro para continuar."
      />
      <div className="action-list">
        {actions.map((action) => (
          <button
            key={action.title}
            type="button"
            className="action-card"
            onClick={() => (action.action ? action.action() : setSelected(action.title))}
          >
            <span className={`action-icon ${action.tone}`}>
              <Icon>{action.icon}</Icon>
            </span>
            <span className="action-copy">
              <strong>{action.title}</strong>
              <small>{action.subtitle}</small>
            </span>
            <span className="chevron">›</span>
          </button>
        ))}
      </div>
      {selected && (
        <div className="inline-notice">
          <strong>{selected}</strong>
          <span>Esta pantalla se incorporará en una siguiente iteración del prototipo.</span>
          <button type="button" onClick={() => setSelected('')}>Cerrar</button>
        </div>
      )}

      <GlucoseCsvImporter
        existingReadings={glucoseReadings}
        onImportReadings={onImportGlucose}
      />

      {glucoseReadings.length > 0 && (
        <div className="event-list">
          {glucoseReadings.slice(0, 10).map((item) => (
            <div className="event-row" key={item.id}>
              <span className="event-icon glucose">
                <Icon>droplet</Icon>
              </span>
              <div>
                <strong>{item.context || 'Glucemia importada'}</strong>
                <small>{new Date(item.recordedAt).toLocaleString()}</small>
              </div>
              <b>
                {item.value} {item.unit}
              </b>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function RapidPage({
  confirmedCarbs,
  proposedCarbs,
  foodCount,
  correction,
  setCorrection,
  mealNote,
  setMealNote,
  onOpenMeal,
  onBack,
}: {
  confirmedCarbs: number
  proposedCarbs: number
  foodCount: number
  correction: string
  setCorrection: (value: string) => void
  mealNote: string
  setMealNote: (value: string) => void
  onOpenMeal: () => void
  onBack: () => void
}) {
  return (
    <div className="page-content narrow-content">
      <button type="button" className="back-button" onClick={onBack}>
        ← Volver a Registrar
      </button>
      <PageHeading
        eyebrow="REGISTRAR · INSULINA RÁPIDA"
        title="Administración de rápida"
        description="Bolo alimentario y corrección forman parte de una misma operación."
      />
      <label className="field-label" htmlFor="meal-name">
        Comida o contexto
      </label>
      <input
        id="meal-name"
        className="text-input"
        value={mealNote}
        onChange={(e) => setMealNote(e.target.value)}
      />
      <button type="button" className="component-card food-component" onClick={onOpenMeal}>
        <span className="component-symbol">
          <Icon>utensils</Icon>
        </span>
        <span className="component-copy">
          <strong>Bolo alimentario</strong>
          <small>{foodCount} elementos en la comida · Toca para ver y editar alimentos</small>
          <span className="component-summary">
            {confirmedCarbs} g HC confirmados
            {proposedCarbs > 0 ? ` · ${proposedCarbs} g estimados por confirmar` : ''}
          </span>
        </span>
        <span className="chevron">›</span>
      </button>
      <div className="component-card correction-component">
        <span className="component-symbol">
          <Icon>activity</Icon>
        </span>
        <span className="component-copy">
          <strong>Corrección</strong>
          <small>Componente independiente del bolo alimentario</small>
          <span className="component-summary">Puede ser cero; no admite valores negativos.</span>
        </span>
        <label className="number-field">
          <input
            aria-label="Corrección en unidades"
            type="number"
            min="0"
            step="1"
            value={correction}
            onChange={(e) => {
              const value = e.target.value
              if (value === '' || Number(value) >= 0) setCorrection(value)
            }}
          />
          <span>U</span>
        </label>
      </div>
      <div className="dose-placeholder">
        <span className="info-mark">i</span>
        <div>
          <strong>Cálculo de dosis no disponible en esta etapa</strong>
          <p>
            Esta versión permite revisar la estructura del registro. No calcula ni recomienda
            unidades de insulina.
          </p>
        </div>
      </div>
      <div className="form-actions">
        <button
          type="button"
          className="primary-button"
          onClick={() => window.alert('Prototipo: el registro no se guarda todavía.')}
        >
          Revisar registro
        </button>
        <span>Prototipo visual · No se guardan datos</span>
      </div>
    </div>
  )
}

function MealPage(props: {
  foods: FoodItem[]
  confirmedCarbs: number
  proposedCarbs: number
  showAddFood: boolean
  setShowAddFood: (v: boolean) => void
  newFoodName: string
  setNewFoodName: (v: string) => void
  newFoodCarbs: string
  setNewFoodCarbs: (v: string) => void
  newFoodStatus: 'verified' | 'estimated' | 'pending'
  setNewFoodStatus: (v: 'verified' | 'estimated' | 'pending') => void
  onAddFood: () => void
  onConfirmEstimate: (id: number) => void
  onRemoveFood: (id: number) => void
  onBack: () => void
}) {
  return (
    <div className="page-content narrow-content">
      <button type="button" className="back-button" onClick={props.onBack}>
        ← Volver a Insulina rápida
      </button>
      <PageHeading
        eyebrow="BOLO ALIMENTARIO"
        title="Detalle de la comida"
        description="Agrega alimentos o recetas y revisa sus carbohidratos antes de continuar."
        action={
          <button
            type="button"
            className="primary-button small-button"
            onClick={() => props.setShowAddFood(!props.showAddFood)}
          >
            ＋ Agregar
          </button>
        }
      />
      <div className="food-list">
        {props.foods.map((food) => (
          <div className="food-row" key={food.id}>
            <span className="food-dot">
              <Icon>utensils</Icon>
            </span>
            <div className="food-info">
              <strong>{food.name}</strong>
              <small>{food.portion}</small>
              <span className={`food-status ${food.status}`}>
                {food.status === 'verified'
                  ? 'Verificado'
                  : food.status === 'estimated'
                    ? 'Estimación · requiere confirmación'
                    : food.status === 'confirmed'
                      ? 'Estimación confirmada por usuario'
                      : 'Carbohidratos pendientes'}
              </span>
            </div>
            <div className="food-carb">
              {food.carbs === null ? '—' : `${food.carbs} g`}
              <small>HC</small>
            </div>
            <div className="food-actions">
              {food.status === 'estimated' && (
                <button
                  type="button"
                  className="mini-action confirm"
                  onClick={() => props.onConfirmEstimate(food.id)}
                  aria-label={`Confirmar ${food.name}`}
                  title="Confirmar estimación"
                >
                  ✓
                </button>
              )}
              <button
                type="button"
                className="mini-action remove"
                onClick={() => props.onRemoveFood(food.id)}
                aria-label={`Eliminar ${food.name}`}
                title="Eliminar"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
      {props.showAddFood && (
        <div className="add-food-panel">
          <h3>Agregar alimento o receta</h3>
          <label className="field-label" htmlFor="food-name">
            Nombre
          </label>
          <input
            id="food-name"
            className="text-input"
            placeholder="Ej. Arroz cocido"
            value={props.newFoodName}
            onChange={(e) => props.setNewFoodName(e.target.value)}
          />
          <label className="field-label" htmlFor="food-carbs">
            Carbohidratos (g)
          </label>
          <input
            id="food-carbs"
            className="text-input"
            type="number"
            min="0"
            step="0.1"
            placeholder="Dejar vacío si no se conoce"
            value={props.newFoodCarbs}
            onChange={(e) => props.setNewFoodCarbs(e.target.value)}
          />
          <label className="field-label" htmlFor="food-status">
            Estado del dato
          </label>
          <select
            id="food-status"
            className="text-input"
            value={props.newFoodStatus}
            onChange={(e) =>
              props.setNewFoodStatus(e.target.value as 'verified' | 'estimated' | 'pending')
            }
          >
            <option value="verified">Verificado</option>
            <option value="estimated">Estimado (requiere confirmación)</option>
            <option value="pending">Pendiente / desconocido</option>
          </select>
          <div className="panel-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => props.setShowAddFood(false)}
            >
              Cancelar
            </button>
            <button type="button" className="primary-button" onClick={props.onAddFood}>
              Agregar elemento
            </button>
          </div>
        </div>
      )}
      <div className="carb-total">
        <div>
          <span>Total confirmado para el registro</span>
          <strong>{props.confirmedCarbs} g</strong>
        </div>
        <div>
          <span>Estimaciones por confirmar</span>
          <strong>{props.proposedCarbs} g</strong>
        </div>
        <div className="total-line">
          <span>Total confirmado</span>
          <strong>{props.confirmedCarbs} g HC</strong>
        </div>
      </div>
      <div className="dose-placeholder">
        <span className="info-mark">i</span>
        <div>
          <strong>Las estimaciones no se incorporan automáticamente</strong>
          <p>
            Confirma cada estimación para incorporarla al total verificado. Los datos desconocidos
            permanecen pendientes, no se consideran cero.
          </p>
        </div>
      </div>
      <p className="demo-note">
        Los alimentos y cantidades de esta pantalla son ejemplos ficticios. Los cambios solo viven
        mientras esta página permanezca abierta.
      </p>
    </div>
  )
}

function FoodsPage({ onOpenMeal }: { onOpenMeal: () => void }) {
  return (
    <div className="page-content">
      <PageHeading
        eyebrow="BIBLIOTECA"
        title="Alimentos y recetas"
        description="Organiza alimentos y preparaciones para reutilizarlos en tus comidas."
        action={
          <button type="button" className="primary-button small-button" onClick={onOpenMeal}>
            ＋ Probar registro
          </button>
        }
      />
      <div className="empty-library">
        <span className="empty-icon">
          <Icon>utensils</Icon>
        </span>
        <h2>Tu biblioteca está en preparación</h2>
        <p>
          En esta etapa puedes probar cómo se agregan alimentos a una comida desde el registro de
          insulina rápida.
        </p>
        <button type="button" className="secondary-button" onClick={onOpenMeal}>
          Abrir detalle de comida
        </button>
      </div>
    </div>
  )
}

function AnalyticsPage() {
  return (
    <div className="page-content">
      <PageHeading
        eyebrow="SEGUIMIENTO"
        title="Analítica"
        description="Visualiza tendencias y patrones a partir de tus registros."
      />
      <div className="empty-library">
        <span className="empty-icon">
          <Icon>chart</Icon>
        </span>
        <h2>Analítica estará disponible más adelante</h2>
        <p>
          Primero construiremos y validaremos los flujos de registro. Los gráficos se conectarán
          cuando exista una fuente de datos real.
        </p>
      </div>
    </div>
  )
}

function Root() {
  return (
    <AppSettingsProvider>
      <App />
    </AppSettingsProvider>
  )
}

export default Root