// Relevés Excel (.xls/.xlsx). L'export "Excel" de BNP est un vrai classeur binaire (format BIFF
// .xls), illisible comme du texte : on passe par SheetJS, chargé à la demande pour ne pas alourdir
// le bundle principal (seule la page Finances en a besoin).

const pad = (n: number) => String(n).padStart(2, '0')

// SheetJS renvoie les dates Excel à minuit heure locale : on lit les composantes locales (après un
// décalage de 12h, pour qu'un changement d'heure ne fasse jamais basculer sur la veille).
const formatCellDate = (date: Date) => {
  const safe = new Date(date.getTime() + 12 * 3600 * 1000)
  return `${pad(safe.getDate())}/${pad(safe.getMonth() + 1)}/${safe.getFullYear()}`
}

const cellToText = (cell: unknown): string => {
  if (cell instanceof Date) return formatCellDate(cell)
  if (typeof cell === 'number') return String(cell)
  if (cell === null || cell === undefined) return ''
  return String(cell)
}

export const readSpreadsheetRows = async (buffer: ArrayBuffer): Promise<string[][]> => {
  const XLSX = await import('xlsx')
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true })
  const sheet = workbook.Sheets[workbook.SheetNames[0]!]
  if (!sheet) return []
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' })
  return rows.map((row) => row.map(cellToText))
}

export const isSpreadsheetFile = (file: File) => /\.(xlsx?|xlsm|ods)$/i.test(file.name)
