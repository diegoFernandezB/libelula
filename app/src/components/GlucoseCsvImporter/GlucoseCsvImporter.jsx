import React, { useRef, useState } from 'react'
import { Check, Database, Plus } from 'lucide-react'
import { parseGlucoseCsv } from '../../utils/glucoseCsvImporter'
import './GlucoseCsvImporter.css'

export function GlucoseCsvImporter({ existingReadings = [], onImportReadings }) {
  const fileInputRef = useRef(null)
  const [summary, setSummary] = useState(null)

  const handleOpenPicker = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    const text = await file.text()
    const result = parseGlucoseCsv(text, existingReadings)

    setSummary({
      fileName: file.name,
      importedCount: result.importedCount,
      skippedCount: result.skippedCount,
      errors: result.errors,
    })

    if (result.readings.length > 0) {
      onImportReadings?.(result.readings)
    }

    event.target.value = ''
  }

  return (
    <section className="csv-import-card" aria-label="Importar historial desde CSV">
      <div className="csv-import-header">
        <span className="csv-import-badge" aria-hidden="true">
          <Database size={18} strokeWidth={1.7} />
        </span>
        <div className="csv-import-copy">
          <span className="eyebrow">IMPORTACIÓN LOCAL</span>
          <h3>Traer registros desde CSV</h3>
          <p>
            Suma lecturas de tu glucómetro o historial sin duplicar mediciones ya cargadas.
          </p>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleFileChange}
        className="sr-only-input"
        aria-label="Seleccionar archivo CSV de glucosa"
      />

      <div className="csv-import-actions">
        <button
          type="button"
          className="csv-trigger-button"
          onClick={handleOpenPicker}
        >
          <Plus size={18} strokeWidth={1.8} />
          <span>Seleccionar archivo CSV</span>
        </button>
        <span className="csv-hint">CSV o punto y coma · Sin subir a la nube</span>
      </div>

      {summary && (
        <div className="csv-feedback">
          <div className="csv-feedback-main">
            <span className="csv-feedback-icon" aria-hidden="true">
              <Check size={16} strokeWidth={2} />
            </span>
            <div>
              <strong>{summary.fileName}</strong>
              <p>
                {summary.importedCount} nuevas lecturas incorporadas
                {summary.skippedCount > 0 ? ` · ${summary.skippedCount} omitidas o repetidas` : ''}
              </p>
            </div>
          </div>

          {summary.errors.length > 0 && (
            <ul className="csv-error-list">
              {summary.errors.slice(0, 4).map((err, index) => (
                <li key={index}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}