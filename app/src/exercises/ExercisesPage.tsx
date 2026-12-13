import { useEffect, useState } from 'react'
import { PageHeading } from '../components/ui'
import { getExercise, searchExercises, type ExerciseDetail, type ExerciseSummary } from './wger'
import './exercises.css'

type Status = 'ok' | 'loading' | 'empty' | 'error'

// Catálogo de ejercicios: solo nombres y cómo se realizan. No indica cuánto ni cuándo ejercitarte.
export function ExercisesPage() {
  const [term, setTerm] = useState('')
  const [results, setResults] = useState<ExerciseSummary[]>([])
  const [status, setStatus] = useState<Status>('ok')
  const [detail, setDetail] = useState<ExerciseDetail | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const short = term.trim().length < 2

  useEffect(() => {
    if (short) return
    const ctrl = new AbortController()
    const t = window.setTimeout(async () => {
      setStatus('loading')
      try {
        const r = await searchExercises(term, 'spanish', undefined, ctrl.signal)
        setResults(r)
        setStatus(r.length ? 'ok' : 'empty')
      } catch {
        if (!ctrl.signal.aborted) setStatus('error')
      }
    }, 450)
    return () => { window.clearTimeout(t); ctrl.abort() }
  }, [term, short])

  async function open(id: number) {
    setLoadingDetail(true)
    setDetailError(null)
    try {
      const d = await getExercise(id)
      if (d) setDetail(d); else setDetailError('Este ejercicio no tiene descripción disponible.')
    } catch {
      setDetailError('No pude cargar el ejercicio. Revisa tu conexión e inténtalo de nuevo.')
    } finally { setLoadingDetail(false) }
  }

  return (
    <div className="page-content exercises-page">
      <PageHeading eyebrow="EJERCICIOS" title="Catálogo de ejercicios"
        description="Busca un ejercicio y mira cómo se realiza. Solo se envía lo que escribes en el buscador." />

      {detail ? (
        <article className="ex-card" aria-label={detail.name}>
          <button type="button" className="text-button" onClick={() => setDetail(null)}>← Volver a los resultados</button>
          <h2>{detail.name}</h2>
          <p className="ex-meta">
            {[detail.category, detail.muscles.length ? `Músculos: ${detail.muscles.join(', ')}` : '', detail.equipment.length ? `Equipo: ${detail.equipment.join(', ')}` : ''].filter(Boolean).join(' · ')}
          </p>
          <h3>Cómo se hace</h3>
          <p className="ex-howto">{detail.howTo || 'Este ejercicio no incluye una descripción.'}</p>
          <p className="ex-meta">
            Datos del catálogo abierto <a href="https://wger.de" target="_blank" rel="noreferrer noopener">wger</a>
            {detail.author ? ` · autoría: ${detail.author}` : ''}{detail.license ? ` · licencia ${detail.license}` : ''}.
          </p>
        </article>
      ) : (
        <>
          <label className="ex-search" htmlFor="ex-term">
            <span>Buscar ejercicio</span>
            <input id="ex-term" type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Ej.: sentadilla, press de banca, plancha" autoComplete="off" />
          </label>

          <div aria-live="polite">
            {short && <p className="ex-meta">Escribe al menos 2 letras para buscar.</p>}
            {!short && status === 'loading' && <p className="ex-meta">Buscando…</p>}
            {!short && status === 'empty' && <p className="ex-meta">No encontré ejercicios con ese nombre. Prueba con otra palabra.</p>}
            {!short && status === 'error' && <p role="alert" className="ex-error">No pude conectar con el catálogo. Revisa tu conexión e inténtalo de nuevo; el resto de la app funciona sin conexión.</p>}
          </div>
          {detailError && <p role="alert" className="ex-error">{detailError}</p>}

          {!short && status === 'ok' && (
            <ul className="ex-list" aria-label="Resultados">
              {results.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => void open(r.id)} disabled={loadingDetail}>
                    <strong>{r.name}</strong>
                    {r.category && <small>{r.category}</small>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="ex-meta">Este catálogo explica cómo se realiza un ejercicio. No indica cuánto ni cuándo ejercitarte: eso lo defines con tu equipo de salud.</p>
        </>
      )}
    </div>
  )
}
