import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ChartLine,
  Check,
  ChevronRight,
  Database,
  Droplet,
  Home,
  Info,
  Monitor,
  Moon,
  Palette,
  Plus,
  PlusCircle,
  Settings,
  SlidersHorizontal,
  Sun,
  Syringe,
  Utensils,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
// @ts-expect-error El componente JavaScript actualmente no tiene declaración de TypeScript.
import { Chatbot } from './components/Chatbot/Chatbot'
// @ts-expect-error The JavaScript component currently has no TypeScript declaration.
import { DragonflyAnimated } from './components/LibelulaAnimada/DragonflyAnimated'
// @ts-expect-error The JavaScript component currently has no TypeScript declaration.
import { DragonflyLoader } from './components/LibelulaLoader/DragonflyLoader'
// @ts-expect-error El componente JavaScript actualmente no tiene declaración de TypeScript.
import { GlucoseCsvImporter } from './components/GlucoseCsvImporter/GlucoseCsvImporter'
import { type GlucoseReading } from './utils/GlucoseCsvImporter'
import './App.css'

type Page =
  | 'home'
  | 'register'
  | 'foods'
  | 'analytics'
  | 'space'
  | 'settings'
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

const navItems: { id: Page; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'register', label: 'Registrar', icon: 'plus-circle' },
  { id: 'foods', label: 'Alimentos', icon: 'utensils' },
  { id: 'analytics', label: 'Analítica', icon: 'chart' },
]

const iconMap: Record<string, LucideIcon> = {
  home: Home,
  'plus-circle': PlusCircle,
  utensils: Utensils,
  chart: ChartLine,
  user: UserRound,
  droplet: Droplet,
  syringe: Syringe,
  activity: Activity,
  plus: Plus,
  chevron: ChevronRight,
  settings: Settings,
  palette: Palette,
  sliders: SlidersHorizontal,
  database: Database,
  info: Info,
  moon: Moon,
  sun: Sun,
  monitor: Monitor,
  check: Check,
}

function Icon({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const LucideIconComponent = iconMap[String(children)] || Info
  return (
    <span className={`icon ${className}`} aria-hidden="true">
      <LucideIconComponent size={20} strokeWidth={1.7} />
    </span>
  )
}

function App() {
  const [page, setPage] = useState<Page>('home')
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>('system')
  const [isBooting, setIsBooting] = useState(true)
  const [isLoading] = useState(false)
  const [glucoseReadings, setGlucoseReadings] = useState<GlucoseReading[]>([])
  const [foods, setFoods] = useState<FoodItem[]>(initialFoods)
  const [showAddFood, setShowAddFood] = useState(false)
  const [newFoodName, setNewFoodName] = useState('')
  const [newFoodCarbs, setNewFoodCarbs] = useState('')
  const [newFoodStatus, setNewFoodStatus] = useState<'verified' | 'estimated' | 'pending'>('pending')
  const [correction, setCorrection] = useState('0')
  const [mealNote, setMealNote] = useState('Almuerzo')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsBooting(false)
    }, 1600)
    return () => window.clearTimeout(timer)
  }, [])

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme

  const handleImportGlucose = (newReadings: GlucoseReading[]) => {
    setGlucoseReadings((current) =>
      [...newReadings, ...current].sort(
        (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
      ),
    )
  }

  const latestGlucose = useMemo(
    () => (glucoseReadings.length > 0 ? glucoseReadings[0] : null),
    [glucoseReadings],
  )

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
    setPage(next)
    setShowAddFood(false)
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

  if (isLoading) {
    return <DragonflyLoader theme={resolvedTheme} text="Cargando..." />
  }

  return (
    <>
      {isBooting && (
        <DragonflyLoader theme={resolvedTheme} text="Iniciando..." />
      )}

      <div className="app-shell" data-theme={theme}>
        <aside className="sidebar">
          <button className="brand" onClick={() => navigate('home')} aria-label="Ir al inicio">
            <span>
              <strong>Libélula</strong>
              <small>Tu registro diario</small>
            </span>
          </button>
          <nav className="side-nav" aria-label="Navegación principal">
            {navItems.map((item) => (
              <button
                key={item.id}
                className={`nav-link ${page === item.id ? 'active' : ''}`}
                onClick={() => navigate(item.id)}
              >
                <Icon>{item.icon}</Icon>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <button
              className={`profile-chip profile-trigger ${page === 'space' || page === 'settings' ? 'active' : ''}`}
              onClick={() => navigate('space')}
            >
              <span className="avatar">
                <Icon>user</Icon>
              </span>
              <span>
                <strong>Mi espacio</strong>
                <small>Uso personal</small>
              </span>
              <Icon>chevron</Icon>
            </button>
          </div>
        </aside>

        <main className="main-area">
          <header className="topbar">
            <button
              className="mobile-brand brand-mobile-button"
              onClick={() => navigate('home')}
              aria-label="Ir a Home"
            >
              <DragonflyAnimated size={44} className="brand-logo" />
              <strong>Libélula</strong>
            </button>
            <div className="topbar-date">Viernes, 4 de diciembre de 2026</div>
            <button
              className={`icon-button profile-button ${page === 'space' || page === 'settings' ? 'active' : ''}`}
              onClick={() => navigate('space')}
              aria-label="Mi espacio"
            >
              <Icon>user</Icon>
            </button>
          </header>

          {page === 'home' && (
            <HomePage
              readyToAnimate={!isBooting}
              latestGlucose={latestGlucose}
              glucoseReadings={glucoseReadings}
              onImportGlucose={handleImportGlucose}
              onQuickAction={() => navigate('register')}
              onOpenRapid={() => navigate('rapid')}
            />
          )}
          {page === 'register' && (
            <RegisterPage
              glucoseReadings={glucoseReadings}
              onImportGlucose={handleImportGlucose}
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
              onBack={() => navigate('register')}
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
              onBack={() => navigate('rapid')}
            />
          )}
          {page === 'foods' && <FoodsPage onOpenMeal={() => navigate('meal')} />}
          {page === 'analytics' && <AnalyticsPage />}
          {page === 'space' && <MySpacePage onOpenSettings={() => navigate('settings')} />}
          {page === 'settings' && (
            <SettingsPage
              theme={theme}
              setTheme={setTheme}
              onBack={() => navigate('space')}
            />
          )}
        </main>

        <nav className="mobile-nav" aria-label="Navegación móvil">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={page === item.id ? 'active' : ''}
              onClick={() => navigate(item.id)}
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

function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  )
}

function HomePage({
  readyToAnimate = true,
  latestGlucose = null,
  glucoseReadings = [],
  onImportGlucose,
  onQuickAction,
  onOpenRapid,
}: {
  readyToAnimate?: boolean
  latestGlucose?: GlucoseReading | null
  glucoseReadings?: GlucoseReading[]
  onImportGlucose: (readings: GlucoseReading[]) => void
  onQuickAction: () => void
  onOpenRapid: () => void
}) {
  return (
    <div className="page-content">
      <PageHeading
        eyebrow="RESUMEN DIARIO"
        title="Hola, ¿cómo va tu día?"
        description="Este es el resumen de tus registros de hoy."
      />
      <section className="glucose-card">
        <div className="glucose-card-top">
          <span>Última glucemia</span>
          <span className="status-pill neutral">
            {latestGlucose ? 'Importada desde CSV' : 'Registro de ejemplo'}
          </span>
        </div>
        <div className="glucose-reading">
          <strong>{latestGlucose ? latestGlucose.value : 112}</strong>
          <span>{latestGlucose ? latestGlucose.unit : 'mg/dL'}</span>
          <span className="trend">↘</span>
        </div>
        <div className="glucose-card-bottom">
          <span>
            {latestGlucose
              ? new Date(latestGlucose.recordedAt).toLocaleString()
              : 'Hoy, 15:42'}
          </span>
          <span className="range-label">
            <i /> {latestGlucose ? 'Dato importado' : 'Dato ficticio'}
          </span>
        </div>
      </section>

      <section className="section-block">
        <Chatbot
          readyToAnimate={readyToAnimate}
          existingReadings={glucoseReadings}
          onImportReadings={onImportGlucose}
        />
      </section>

      <section className="quick-section">
        <div className="section-heading">
          <div>
            <h2>Accesos rápidos</h2>
            <p>Registra una nueva actividad</p>
          </div>
        </div>
        <div className="quick-grid">
          <button onClick={onQuickAction}>
            <span className="quick-icon glucose">
              <Icon>droplet</Icon>
            </span>
            <strong>Glucemia</strong>
            <small>Nueva medición</small>
          </button>
          <button onClick={onQuickAction}>
            <span className="quick-icon basal">
              <Icon>syringe</Icon>
            </span>
            <strong>Insulina basal</strong>
            <small>Registrar dosis</small>
          </button>
          <button onClick={onOpenRapid}>
            <span className="quick-icon rapid">
              <Icon>activity</Icon>
            </span>
            <strong>Insulina rápida</strong>
            <small>Bolo y corrección</small>
          </button>
          <button onClick={onQuickAction}>
            <span className="quick-icon activity">
              <Icon>activity</Icon>
            </span>
            <strong>Actividad</strong>
            <small>Registrar evento</small>
          </button>
        </div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div>
            <h2>Insulina de hoy</h2>
            <p>Administraciones registradas · datos de ejemplo</p>
          </div>
          <button className="text-button" onClick={onOpenRapid}>
            Ver detalle <span>→</span>
          </button>
        </div>
        <div className="insulin-grid">
          <div className="metric-card basal-card">
            <div className="metric-top">
              <span className="metric-icon">
                <Icon>syringe</Icon>
              </span>
              <span className="metric-type">BASAL</span>
            </div>
            <strong>
              18 <small>U</small>
            </strong>
            <p>Última administración: 08:15</p>
            <div className="metric-footer">
              <span>Total del día</span>
              <b>18 U</b>
            </div>
          </div>
          <div className="metric-card rapid-card">
            <div className="metric-top">
              <span className="metric-icon">
                <Icon>activity</Icon>
              </span>
              <span className="metric-type">RÁPIDA</span>
            </div>
            <strong>
              — <small>U</small>
            </strong>
            <p>Sin administración registrada</p>
            <div className="metric-footer">
              <span>Total del día</span>
              <b>— U</b>
            </div>
          </div>
        </div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div>
            <h2>Insulina activa (IOB)</h2>
            <p>Información independiente de la insulina basal</p>
          </div>
          <span className="info-mark">i</span>
        </div>
        <div className="iob-card">
          <div>
            <span className="iob-label">IOB estimada</span>
            <strong>
              — <small>U</small>
            </strong>
            <p>No hay bolos de ejemplo que aporten IOB.</p>
          </div>
          <div className="iob-visual">
            <span>Información</span>
            <div className="iob-track">
              <i />
            </div>
            <small>No es una indicación de dosis</small>
          </div>
        </div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div>
            <h2>Comidas y eventos recientes</h2>
            <p>Actividad registrada durante el día</p>
          </div>
          <button className="text-button" onClick={onQuickAction}>
            Ver todos <span>→</span>
          </button>
        </div>
        <div className="event-list">
          <div className="event-row">
            <span className="event-icon meal">
              <Icon>utensils</Icon>
            </span>
            <div>
              <strong>Desayuno</strong>
              <small>Pan integral, palta · 08:30</small>
            </div>
            <b>32 g HC</b>
          </div>
          <div className="event-row">
            <span className="event-icon glucose">
              <Icon>droplet</Icon>
            </span>
            <div>
              <strong>Glucemia</strong>
              <small>
                {latestGlucose
                  ? `Medición · ${new Date(latestGlucose.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'Medición · 15:42'}
              </small>
            </div>
            <b>
              {latestGlucose
                ? `${latestGlucose.value} ${latestGlucose.unit}`
                : '112 mg/dL'}
            </b>
          </div>
        </div>
      </section>
      <div className="demo-note">
        Los valores y eventos mostrados son ficticios y sirven únicamente para visualizar la interfaz.
      </div>
    </div>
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
          <button onClick={() => setSelected('')}>Cerrar</button>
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
      <button className="back-button" onClick={onBack}>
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
      <button className="component-card food-component" onClick={onOpenMeal}>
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
      <button className="back-button" onClick={props.onBack}>
        ← Volver a Insulina rápida
      </button>
      <PageHeading
        eyebrow="BOLO ALIMENTARIO"
        title="Detalle de la comida"
        description="Agrega alimentos o recetas y revisa sus carbohidratos antes de continuar."
        action={
          <button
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
                  className="mini-action confirm"
                  onClick={() => props.onConfirmEstimate(food.id)}
                  aria-label={`Confirmar ${food.name}`}
                  title="Confirmar estimación"
                >
                  ✓
                </button>
              )}
              <button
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
              className="secondary-button"
              onClick={() => props.setShowAddFood(false)}
            >
              Cancelar
            </button>
            <button className="primary-button" onClick={props.onAddFood}>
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
          <button className="primary-button small-button" onClick={onOpenMeal}>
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
        <button className="secondary-button" onClick={onOpenMeal}>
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

function MySpacePage({ onOpenSettings }: { onOpenSettings: () => void }) {
  const sections = [
    {
      icon: 'user',
      title: 'Mi perfil',
      desc: 'Nombre, apodo y avatar opcional',
      detail: 'Personalización local, sin necesidad de crear una cuenta.',
      action: false,
    },
    {
      icon: 'palette',
      title: 'Apariencia',
      desc: 'Tema automático, claro u oscuro',
      detail: 'Personaliza cómo se ve Libélula.',
      action: true,
    },
    {
      icon: 'sliders',
      title: 'Preferencias',
      desc: 'Unidades, formatos y notificaciones',
      detail: 'Opciones adicionales se habilitarán más adelante.',
      action: false,
    },
    {
      icon: 'settings',
      title: 'Configuración',
      desc: 'Ajustes generales y funcionales',
      detail: 'Preferencias de la aplicación.',
      action: true,
    },
    {
      icon: 'database',
      title: 'Datos y respaldo',
      desc: 'Exportación, copias y sincronización futura',
      detail: 'La persistencia y las copias aún no están activas.',
      action: false,
    },
    {
      icon: 'info',
      title: 'Acerca de Libélula',
      desc: 'Versión, información y créditos',
      detail: 'Prototipo de interfaz · Etapa 1.',
      action: false,
    },
  ]
  return (
    <div className="page-content narrow-content">
      <PageHeading
        eyebrow="ÁREA PERSONAL"
        title="Mi espacio"
        description="Tu espacio para personalizar y configurar Libélula."
      />
      <div className="space-profile-card">
        <span className="space-avatar">
          <Icon>user</Icon>
        </span>
        <div>
          <strong>Tu perfil personal</strong>
          <small>La aplicación funciona localmente, sin cuenta.</small>
        </div>
        <span className="local-tag">Local</span>
      </div>
      <div className="space-grid">
        {sections.map((item) => (
          <button
            key={item.title}
            className="space-item"
            onClick={item.action ? onOpenSettings : undefined}
            disabled={!item.action}
          >
            <span className="space-item-icon">
              <Icon>{item.icon}</Icon>
            </span>
            <span className="space-item-copy">
              <strong>{item.title}</strong>
              <small>{item.desc}</small>
              <em>{item.detail}</em>
            </span>
            <Icon>chevron</Icon>
          </button>
        ))}
      </div>
      <p className="demo-note">
        Los apartados que todavía no tienen una pantalla funcional se muestran como estructura
        prevista para próximas etapas.
      </p>
    </div>
  )
}

function SettingsPage({
  theme,
  setTheme,
  onBack,
}: {
  theme: 'system' | 'light' | 'dark'
  setTheme: (v: 'system' | 'light' | 'dark') => void
  onBack: () => void
}) {
  return (
    <div className="page-content narrow-content">
      <button className="back-button" onClick={onBack}>
        ← Volver a Mi espacio
      </button>
      <PageHeading
        eyebrow="MI ESPACIO"
        title="Configuración"
        description="Personaliza los ajustes generales de Libélula."
      />
      <section className="settings-card">
        <h2>Tema de la aplicación</h2>
        <p>Automático sigue la preferencia de apariencia de tu dispositivo.</p>
        <div className="theme-options">
          {(['system', 'light', 'dark'] as const).map((value) => (
            <button
              key={value}
              className={theme === value ? 'selected' : ''}
              onClick={() => setTheme(value)}
            >
              <Icon>
                {value === 'system' ? 'monitor' : value === 'light' ? 'sun' : 'moon'}
              </Icon>
              <span>
                {value === 'system' ? 'Automático' : value === 'light' ? 'Claro' : 'Oscuro'}
              </span>
              {theme === value && <Icon className="check-icon">check</Icon>}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

export default App