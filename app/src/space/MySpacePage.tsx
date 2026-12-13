import { useState } from 'react'
// @ts-expect-error El componente JavaScript no tiene declaración de TypeScript.
import { DragonflyAnimated } from '../components/LibelulaAnimada/DragonflyAnimated'
import { Icon, PageHeading } from '../components/ui'
import { MOOD_ORDER, MOODS } from '../moods/moods'
import { useSettings, type Motion, type Theme } from '../settings/settingsContext'
import './space.css'

type Tab = 'general' | 'moods'

const THEMES: { id: Theme; label: string }[] = [
  { id: 'system', label: 'Automático (según tu dispositivo)' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Oscuro' },
]
const MOTIONS: { id: Motion; label: string }[] = [
  { id: 'system', label: 'Según tu dispositivo' },
  { id: 'reduced', label: 'Reducir movimiento (libélula estática)' },
]

// Mi espacio: una pestaña «General» con perfil, apariencia, preferencias y configuración, y otra con los Moods.
export function MySpacePage({ onNavigate }: { onNavigate: (p: 'register') => void }) {
  const [tab, setTab] = useState<Tab>('general')
  return (
    <div className="page-content space-page">
      <PageHeading eyebrow="MI ESPACIO" title="Mi espacio" description="Tu apariencia, tus preferencias y cómo vuela Libélula contigo." />
      <div className="space-tabs" role="tablist" aria-label="Secciones de Mi espacio">
        {(['general', 'moods'] as const).map((t) => (
          <button key={t} type="button" role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls={`panel-${t}`}
            className={tab === t ? 'is-active' : ''} onClick={() => setTab(t)}>
            {t === 'general' ? 'General' : 'Moods'}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'general' ? <General onNavigate={onNavigate} /> : <Moods />}
      </div>
    </div>
  )
}

function General({ onNavigate }: { onNavigate: (p: 'register') => void }) {
  const { theme, setTheme, motion, setMotion, storageError } = useSettings()
  return (
    <div className="space-stack">
      {storageError && <p role="alert" className="space-warn">No pude guardar tus ajustes en este dispositivo: se perderán al cerrar la app.</p>}

      <section className="space-section" aria-labelledby="s-perfil">
        <h2 id="s-perfil">Perfil</h2>
        <div className="space-profile">
          <span className="avatar"><Icon>user</Icon></span>
          <div><strong>Uso personal</strong><p>Tus datos se guardan en este dispositivo.</p></div>
        </div>
      </section>

      <section className="space-section" aria-labelledby="s-apariencia">
        <h2 id="s-apariencia">Apariencia</h2>
        <fieldset className="space-fieldset">
          <legend>Tema</legend>
          {THEMES.map((t) => (
            <label key={t.id}><input type="radio" name="theme" checked={theme === t.id} onChange={() => setTheme(t.id)} /> {t.label}</label>
          ))}
        </fieldset>
        <fieldset className="space-fieldset">
          <legend>Movimiento</legend>
          {MOTIONS.map((m) => (
            <label key={m.id}><input type="radio" name="motion" checked={motion === m.id} onChange={() => setMotion(m.id)} /> {m.label}</label>
          ))}
        </fieldset>
      </section>

      <section className="space-section" aria-labelledby="s-prefs">
        <h2 id="s-prefs">Preferencias</h2>
        <dl className="space-dl">
          <dt>Idioma</dt><dd>Español</dd>
          <dt>Unidades</dt><dd>Glucosa en mg/dL · carbohidratos en gramos</dd>
          <dt>Notificaciones</dt><dd>Privadas: en la pantalla bloqueada se muestra contenido genérico</dd>
        </dl>
      </section>

      <section className="space-section" aria-labelledby="s-config">
        <h2 id="s-config">Configuración</h2>
        <p className="space-note">Los parámetros clínicos (ratio, factor de corrección, topes y umbrales) los define tu equipo tratante. Libélula no los inventa ni los usa para calcular dosis todavía.</p>
        <details className="space-details">
          <summary>¿Dónde se cambian los valores manuales?</summary>
          <ul>
            <li><code>src/config/appRules.ts</code>: mínimo de lecturas para estadísticas, tendencia, umbrales de alerta crítica y reglas de sugerencia de mood.</li>
            <li><code>src/moods/moods.ts</code>: colores, ritmo de aleteo y textos de cada mood.</li>
            <li>Tras editar, guarda el archivo: con <code>npm run dev</code> se actualiza solo.</li>
          </ul>
        </details>
      </section>

      <section className="space-section" aria-labelledby="s-datos">
        <h2 id="s-datos">Datos</h2>
        <p className="space-note">Puedes cargar lecturas de tu glucómetro desde un archivo CSV (también escribiendo «cargar datos» en el chat).</p>
        <button type="button" className="secondary-button small-button" onClick={() => onNavigate('register')}>Ir a Registrar</button>
      </section>

      <section className="space-section" aria-labelledby="s-acerca">
        <h2 id="s-acerca">Acerca de</h2>
        <p className="space-note">Libélula es una herramienta de registro y apoyo informativo. No reemplaza a tu equipo médico ni indica tratamientos.</p>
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
        <p className="space-note"><em>Libélula adapta su vuelo a cada momento, pero sigue siendo la misma.</em> Los moods son distintas formas de expresarse, no distintas inteligencias.</p>
        {moodToday && (
          <p className="space-note" role="status">Hoy estás usando <strong>{MOODS[mood].name}</strong> (temporal). Tu mood habitual es <strong>{MOODS[baseMood].name}</strong>.{' '}
            <button type="button" className="text-button" onClick={() => setMood(baseMood)}>Volver a {MOODS[baseMood].name}</button></p>
        )}
        <div className="mood-cards" role="radiogroup" aria-label="Elegir mood">
          {MOOD_ORDER.map((id) => {
            const m = MOODS[id]
            const active = mood === id
            return (
              <article key={id} className={`mood-card ${active ? 'is-active' : ''}`} style={{ '--mood-color': m.color } as React.CSSProperties}>
                <div className="mood-card-head">
                  <DragonflyAnimated size={56} mood={id} />
                  <div><h3>{m.name}</h3><p>{m.focus}{id === 'luk' ? ' · predeterminado' : ''}</p></div>
                </div>
                <dl>
                  <dt>Tono</dt><dd>{m.tone}</dd>
                  <dt>Vuelo</dt><dd>{m.visual}</dd>
                  <dt>Vista</dt><dd>{m.ui}</dd>
                  <dt>«¿Cómo estuvo tu glucosa esta semana?»</dt><dd>{m.example}</dd>
                </dl>
                <button type="button" role="radio" aria-checked={active} className={active ? 'primary-button small-button' : 'secondary-button small-button'} onClick={() => setMood(id)}>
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
          <li>Los tres moods acceden a toda la información y muestran siempre las alertas importantes. Ninguno oculta algo relevante para tu seguridad por ser más breve.</li>
          <li>Glik: máxima profundidad visual y analítica. Gluk: máxima claridad y acompañamiento. Luk: máxima eficiencia y equilibrio.</li>
          <li>Libélula puede sugerirte otro mood (por ejemplo, Glik al revisar un informe extenso), pero nunca lo cambia sin tu autorización.</li>
          <li>Si rechazas una sugerencia, no vuelve a hacerla en ese contexto durante 48 horas.</li>
          <li>Ante una alerta importante se suspenden las sugerencias y se prioriza la información directa.</li>
          <li>Cambiar de mood no reinicia tu conversación ni pierde el contexto. Tu elección se conserva entre sesiones.</li>
        </ul>
      </section>
    </div>
  )
}
