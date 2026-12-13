import { useState } from 'react'

// Campo numérico que confirma al salir del campo o con Enter. Acepta coma decimal.
// Para refrescarlo cuando cambie el valor de fuera, usa una "key" que incluya el valor.
export function NumField({ id, label, value, onCommit, nullable = false, disabled = false, unit, placeholder }: {
  id: string
  label: string
  value: number | null
  onCommit: (n: number | null) => void // con texto inválido se envía NaN: la validación la hace el diálogo
  nullable?: boolean
  disabled?: boolean
  unit?: string
  placeholder?: string
}) {
  const [text, setText] = useState(value === null ? '' : String(value).replace('.', ','))

  const commit = () => {
    const t = text.trim()
    if (t === '') {
      if (nullable) { if (value !== null) onCommit(null) } else setText(value === null ? '' : String(value).replace('.', ','))
      return
    }
    const n = Number(t.replace(',', '.'))
    if (n !== value) onCommit(n)
  }

  return (
    <label className="op-field" htmlFor={id}>
      <span>{label}</span>
      <span className="op-field-input">
        <input
          id={id} inputMode="decimal" value={text} placeholder={placeholder} disabled={disabled}
          onChange={(e) => setText(e.target.value)} onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit() } }}
        />
        {unit && <em>{unit}</em>}
      </span>
    </label>
  )
}
