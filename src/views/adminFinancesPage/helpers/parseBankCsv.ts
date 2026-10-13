import type { IBankCsvMapping, IBankCsvParseResult, IParsedBankTransaction } from '../interfaces/IFinance'

// Parseur de relevés CSV, calé sur l'export BNP Paribas mais volontairement tolérant : BNP a eu
// plusieurs formats d'export (avec/sans ligne d'en-tête, ligne "compte" au-dessus, montant unique
// ou colonnes débit/crédit). Les colonnes sont donc détectées par leur nom quand une ligne
// d'en-tête existe, sinon par leur contenu. Le mapping détecté peut être corrigé à la main.

const DATE_REGEX = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$|^(\d{4})-(\d{2})-(\d{2})$/

// BNP exporte historiquement en Windows-1252 : on tente l'UTF-8 strict, sinon on retombe dessus.
export const decodeCsvBuffer = (buffer: ArrayBuffer): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^﻿/, '')
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}

const detectDelimiter = (lines: string[]): string => {
  const candidates = [';', ',', '\t']
  const sample = lines.slice(0, 20)
  let best = ';'
  let bestScore = -1
  for (const candidate of candidates) {
    const score = sample.reduce((acc, line) => acc + (line.split(candidate).length - 1), 0)
    if (score > bestScore) {
      best = candidate
      bestScore = score
    }
  }
  return best
}

// Découpe une ligne CSV en gérant les champs entre guillemets (et les "" échappés).
export const splitCsvLine = (line: string, delimiter: string): string[] => {
  const cells: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (inQuotes) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"'
        i++
      } else if (char === '"') {
        inQuotes = false
      } else {
        current += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === delimiter) {
      cells.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  cells.push(current.trim())
  return cells
}

export const parseFrenchDate = (value: string): string | null => {
  const match = DATE_REGEX.exec(value.trim())
  if (!match) return null
  let year: number, month: number, day: number
  if (match[4]) {
    year = Number(match[4])
    month = Number(match[5])
    day = Number(match[6])
  } else {
    day = Number(match[1])
    month = Number(match[2])
    year = Number(match[3])
    if (year < 100) year += 2000
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

// "1 234,56" / "-12,30" / "1.234,56" / "12.30" / "+45,00 €" → nombre. Vide → null.
export const parseFrenchAmount = (value: string): number | null => {
  let cleaned = value.replace(/[\s  €]/g, '').replace(/EUR$/i, '')
  if (!cleaned) return null
  if (cleaned.includes(',')) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.')
  }
  if (!/^[+-]?\d+(\.\d+)?$/.test(cleaned)) return null
  const amount = Number(cleaned)
  return Number.isFinite(amount) ? Math.round(amount * 100) / 100 : null
}

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

const findHeaderRow = (rows: string[][]): number => {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const cells = rows[i]!.map(normalize)
    const hasDate = cells.some((c) => c.includes('date'))
    const hasAmount = cells.some((c) => /montant|debit|credit/.test(c))
    if (hasDate && hasAmount) return i
  }
  return -1
}

const mappingFromHeader = (header: string[], dataRows: string[][]): IBankCsvMapping | null => {
  const cells = header.map(normalize)
  const find = (predicate: (c: string) => boolean) => cells.findIndex(predicate)

  // "Date opération" prioritaire sur "Date valeur"
  let dateColumn = find((c) => c.includes('date') && c.includes('op'))
  if (dateColumn < 0) dateColumn = find((c) => c.includes('date') && !c.includes('valeur'))
  if (dateColumn < 0) dateColumn = find((c) => c.includes('date'))

  // Plusieurs colonnes libellé possibles (BNP : "Libellé court" + "Libellé opération") : on garde
  // la plus détaillée, i.e. celle au contenu le plus long en moyenne.
  const labelCandidates = cells
    .map((c, i) => ({ c, i }))
    .filter(
      ({ c }) => /libelle|description|intitule|operation/.test(c) && !c.includes('date') && !c.includes('montant')
    )
    .map(({ i }) => i)
  const avgLength = (col: number) =>
    dataRows.reduce((acc, row) => acc + (row[col]?.length ?? 0), 0) / Math.max(dataRows.length, 1)
  const labelColumn = labelCandidates.sort((a, b) => avgLength(b) - avgLength(a))[0] ?? -1

  const amountColumn = find((c) => c.includes('montant'))
  const debitColumn = find((c) => c.includes('debit'))
  const creditColumn = find((c) => c.includes('credit'))

  if (dateColumn < 0 || labelColumn < 0) return null
  if (amountColumn >= 0) {
    return { dateColumn, labelColumn, amountColumn, debitColumn: null, creditColumn: null }
  }
  if (debitColumn >= 0 || creditColumn >= 0) {
    return {
      dateColumn,
      labelColumn,
      amountColumn: null,
      debitColumn: debitColumn >= 0 ? debitColumn : null,
      creditColumn: creditColumn >= 0 ? creditColumn : null
    }
  }
  return null
}

// Sans en-tête : colonne date = celle où la plupart des cellules sont des dates, montant = la
// dernière colonne majoritairement numérique, libellé = la colonne texte la plus longue.
const mappingFromContent = (dataRows: string[][]): IBankCsvMapping | null => {
  const columnCount = Math.max(...dataRows.map((r) => r.length))
  const ratio = (col: number, test: (v: string) => boolean) =>
    dataRows.filter((r) => r[col] !== undefined && test(r[col]!)).length / Math.max(dataRows.length, 1)

  let dateColumn = -1
  const amountColumns: number[] = []
  for (let col = 0; col < columnCount; col++) {
    if (dateColumn < 0 && ratio(col, (v) => parseFrenchDate(v) !== null) > 0.8) {
      dateColumn = col
    } else if (ratio(col, (v) => parseFrenchAmount(v) !== null) > 0.8) {
      amountColumns.push(col)
    }
  }
  let labelColumn = -1
  let bestLength = 0
  for (let col = 0; col < columnCount; col++) {
    if (col === dateColumn || amountColumns.includes(col)) continue
    const avg = dataRows.reduce((acc, r) => acc + (r[col]?.length ?? 0), 0) / dataRows.length
    if (avg > bestLength) {
      bestLength = avg
      labelColumn = col
    }
  }
  const amountColumn = amountColumns[amountColumns.length - 1]
  if (dateColumn < 0 || labelColumn < 0 || amountColumn === undefined) return null
  return { dateColumn, labelColumn, amountColumn, debitColumn: null, creditColumn: null }
}

const extractAmount = (row: string[], mapping: IBankCsvMapping): number | null => {
  if (mapping.amountColumn !== null) {
    return parseFrenchAmount(row[mapping.amountColumn] ?? '')
  }
  // Débit/crédit séparés : le débit est parfois exporté en positif, on force le signe.
  const debit = mapping.debitColumn !== null ? parseFrenchAmount(row[mapping.debitColumn] ?? '') : null
  const credit = mapping.creditColumn !== null ? parseFrenchAmount(row[mapping.creditColumn] ?? '') : null
  if (debit) return -Math.abs(debit)
  if (credit) return Math.abs(credit)
  return debit ?? credit
}

// L'export Excel BNP contient des entités HTML brutes dans le texte ("ch&egrave;ques", "&amp;").
const HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  eacute: 'é',
  egrave: 'è',
  ecirc: 'ê',
  agrave: 'à',
  acirc: 'â',
  ccedil: 'ç',
  ocirc: 'ô',
  ugrave: 'ù',
  ucirc: 'û',
  icirc: 'î',
  iuml: 'ï',
  euml: 'ë',
  Eacute: 'É'
}

export const decodeHtmlEntities = (value: string): string =>
  value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith('#')) {
      const code = entity[1]?.toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return HTML_ENTITIES[entity] ?? match
  })

export const parseBankCsv = (text: string, mappingOverride?: IBankCsvMapping): IBankCsvParseResult => {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '')
  if (!lines.length) return { transactions: [], columns: [], mapping: null, ignoredLines: 0 }

  const delimiter = detectDelimiter(lines)
  return parseBankRows(
    lines.map((l) => splitCsvLine(l, delimiter)),
    mappingOverride
  )
}

// Cœur du parseur, commun au CSV et à l'Excel (cf. parseBankSpreadsheet.ts) : des lignes de
// cellules texte, dates en jj/mm/aaaa ou ISO, montants au format français ou avec un point.
export const parseBankRows = (rawRows: string[][], mappingOverride?: IBankCsvMapping): IBankCsvParseResult => {
  const rows = rawRows.map((r) => r.map((c) => decodeHtmlEntities(c).trim())).filter((r) => r.some((c) => c !== ''))
  if (!rows.length) return { transactions: [], columns: [], mapping: null, ignoredLines: 0 }
  const headerIndex = findHeaderRow(rows)

  // Lignes "de données" = celles qui contiennent au moins une date (écarte la ligne d'infos compte
  // que BNP place parfois tout en haut, et les éventuels totaux en bas).
  const candidateRows = rows.slice(headerIndex + 1).filter((r) => r.some((c) => parseFrenchDate(c) !== null))
  const columnCount = Math.max(...candidateRows.map((r) => r.length), headerIndex >= 0 ? rows[headerIndex]!.length : 0)
  const columns =
    headerIndex >= 0 ? rows[headerIndex]! : Array.from({ length: columnCount }, (_, i) => `Colonne ${i + 1}`)

  const mapping =
    mappingOverride ??
    (headerIndex >= 0 ? mappingFromHeader(rows[headerIndex]!, candidateRows) : null) ??
    mappingFromContent(candidateRows)

  if (!mapping) return { transactions: [], columns, mapping: null, ignoredLines: candidateRows.length }

  const transactions: IParsedBankTransaction[] = []
  const occurrences = new Map<string, number>()
  let ignoredLines = 0
  for (const row of candidateRows) {
    const date = parseFrenchDate(row[mapping.dateColumn] ?? '')
    const label = (row[mapping.labelColumn] ?? '').replace(/\s+/g, ' ').trim()
    const amount = extractAmount(row, mapping)
    if (!date || !label || amount === null) {
      ignoredLines++
      continue
    }
    // Rang d'occurrence dans le fichier : deux opérations réellement identiques le même jour
    // (deux cafés à 2,50 €) restent deux lignes, mais réimporter le fichier ne les duplique pas.
    const key = `${date}|${label}|${amount.toFixed(2)}`
    const n = (occurrences.get(key) ?? 0) + 1
    occurrences.set(key, n)
    transactions.push({ date, label, amount, hash: `${key}|${n}` })
  }
  return { transactions, columns, mapping, ignoredLines }
}
