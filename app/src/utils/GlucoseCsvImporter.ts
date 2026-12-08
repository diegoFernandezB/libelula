export type GlucoseSource = 'meter_import' | 'manual' | 'cloud_api' | 'cgm_ble' | 'demo'

export interface GlucoseReading {
  id: string
  value: number
  unit: 'mg/dL' | 'mmol/L'
  recordedAt: string
  context?: string
  note?: string
  source: GlucoseSource
}

export interface CsvImportResult {
  readings: GlucoseReading[]
  importedCount: number
  skippedCount: number
  errors: string[]
}

function detectDelimiter(headerLine: string): string {
  const commaCount = (headerLine.match(/,/g) || []).length
  const semicolonCount = (headerLine.match(/;/g) || []).length
  return semicolonCount > commaCount ? ';' : ','
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    const nextChar = line[i + 1]

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }

  result.push(current.trim())
  return result
}

function normalizeHeader(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function parseTimestamp(rawDate: string, rawTime?: string): string | null {
  const combined = rawTime ? `${rawDate} ${rawTime}`.trim() : rawDate.trim()
  if (!combined) return null

  const directDate = new Date(combined)
  if (!Number.isNaN(directDate.getTime())) {
    return directDate.toISOString()
  }

  const dmyMatch = combined.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  )
  if (dmyMatch) {
    const day = Number(dmyMatch[1])
    const month = Number(dmyMatch[2]) - 1
    const rawYear = Number(dmyMatch[3])
    const year = rawYear < 100 ? 2000 + rawYear : rawYear
    const hours = Number(dmyMatch[4] ?? 0)
    const minutes = Number(dmyMatch[5] ?? 0)
    const seconds = Number(dmyMatch[6] ?? 0)

    const parsed = new Date(year, month, day, hours, minutes, seconds)
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString()
    }
  }

  return null
}

function buildReadingKey(reading: Pick<GlucoseReading, 'value' | 'recordedAt'>): string {
  const minuteBucket = reading.recordedAt.slice(0, 16)
  return `${minuteBucket}|${reading.value}`
}

export function parseGlucoseCsv(
  csvText: string,
  existingReadings: GlucoseReading[] = [],
): CsvImportResult {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  if (lines.length < 2) {
    return {
      readings: [],
      importedCount: 0,
      skippedCount: 0,
      errors: ['El archivo CSV no contiene filas de datos suficientes.'],
    }
  }

  const delimiter = detectDelimiter(lines[0])
  const headers = splitCsvLine(lines[0], delimiter).map(normalizeHeader)

  const valueIdx = headers.findIndex((h) =>
    ['glucose', 'glucosa', 'valor', 'value', 'mg/dl', 'blood glucose'].includes(h),
  )
  const timestampIdx = headers.findIndex((h) =>
    ['timestamp', 'fecha_hora', 'fechahora', 'datetime', 'date_time'].includes(h),
  )
  const dateIdx = headers.findIndex((h) => ['fecha', 'date', 'dia'].includes(h))
  const timeIdx = headers.findIndex((h) => ['hora', 'time'].includes(h))
  const contextIdx = headers.findIndex((h) =>
    ['contexto', 'context', 'momento', 'etiqueta', 'tag', 'meal'].includes(h),
  )
  const noteIdx = headers.findIndex((h) => ['nota', 'note', 'notes', 'observacion'].includes(h))

  if (valueIdx === -1) {
    return {
      readings: [],
      importedCount: 0,
      skippedCount: 0,
      errors: ['No se encontró una columna de glucosa válida (ej. glucosa, valor, glucose).'],
    }
  }

  const seenKeys = new Set(existingReadings.map(buildReadingKey))
  const parsedReadings: GlucoseReading[] = []
  const errors: string[] = []
  let skippedCount = 0

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i], delimiter)
    const rawValue = (cols[valueIdx] ?? '').replace(',', '.').trim()
    const numValue = Number(rawValue)

    if (!rawValue || Number.isNaN(numValue) || numValue < 20 || numValue > 600) {
      skippedCount += 1
      errors.push(`Fila ${i + 1}: valor de glucosa inválido ("${cols[valueIdx] ?? ''}").`)
      continue
    }

    const rawDate = timestampIdx !== -1 ? cols[timestampIdx] : dateIdx !== -1 ? cols[dateIdx] : ''
    const rawTime = timeIdx !== -1 ? cols[timeIdx] : undefined
    const isoTimestamp = parseTimestamp(rawDate, rawTime)

    if (!isoTimestamp) {
      skippedCount += 1
      errors.push(`Fila ${i + 1}: fecha u hora inválida.`)
      continue
    }

    const dedupKey = buildReadingKey({ value: numValue, recordedAt: isoTimestamp })
    if (seenKeys.has(dedupKey)) {
      skippedCount += 1
      continue
    }

    seenKeys.add(dedupKey)
    parsedReadings.push({
      id: `glu-${Date.now()}-${i}`,
      value: numValue,
      unit: 'mg/dL',
      recordedAt: isoTimestamp,
      context: contextIdx !== -1 && cols[contextIdx] ? cols[contextIdx] : undefined,
      note: noteIdx !== -1 && cols[noteIdx] ? cols[noteIdx] : undefined,
      source: 'meter_import',
    })
  }

  parsedReadings.sort(
    (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
  )

  return {
    readings: parsedReadings,
    importedCount: parsedReadings.length,
    skippedCount,
    errors,
  }
}