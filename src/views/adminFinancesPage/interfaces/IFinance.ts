export interface IFinanceTransaction {
  id: number
  date: string // YYYY-MM-DD
  label: string
  amount: number // négatif = dépense, positif = revenu
  sectionId: number | null
  source: 'import' | 'manual'
  comment: string // '' si aucun
}

export interface IFinanceSection {
  id: number
  name: string
  // Rang de création, figé : sert à attribuer une couleur stable (cf. financePalette.ts)
  colorIndex: number
  // Ordre d'affichage global (groupes dans l'ordre, puis sections sans groupe)
  position: number
  groupId: number | null
}

// "Super section" regroupant des sections (ex. "Frais fixes" → "Maison", "Perso")
export interface IFinanceGroup {
  id: number
  name: string
  colorIndex: number
  position: number
}

export interface IFinanceLayout {
  groups: number[]
  sections: { id: number; groupId: number | null }[]
}

export interface IParsedBankTransaction {
  date: string
  label: string
  amount: number
  hash: string
}

export interface IBankCsvMapping {
  dateColumn: number
  labelColumn: number
  // Soit une colonne montant signée, soit une paire débit/crédit
  amountColumn: number | null
  debitColumn: number | null
  creditColumn: number | null
}

export interface IBankCsvParseResult {
  transactions: IParsedBankTransaction[]
  columns: string[]
  mapping: IBankCsvMapping | null
  ignoredLines: number
}

export interface IDonutSlice {
  key: string
  label: string
  value: number
  color: string
}

export interface ISectionSummary {
  key: string
  sectionId: number | null
  name: string
  color: string
  colorIndex: number | null // null pour "Non classé" (couleur non modifiable)
  count: number
  expenses: number // somme des dépenses, en positif
  income: number
}

export interface IGroupSummary {
  id: number
  name: string
  color: string
  colorIndex: number
  expenses: number
  income: number
  sections: ISectionSummary[]
}
