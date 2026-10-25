import { findAlias } from './financeAliases'
import type { IFinanceAlias, IFinanceGroup, IFinanceSection, IFinanceTransaction } from '../interfaces/IFinance'

// Récap des frais fixes : opérations des sections « frais fixes » (nom de la section ou de son groupe
// contenant « fixe »), regroupées par prélèvement récurrent (même commerce et même montant d'un mois
// à l'autre) pour savoir quel jour du mois chacun tombe.

export interface IFixedCharge {
  key: string
  name: string // vrai nom (correspondance) ou libellé nettoyé
  isAlias: boolean
  sectionName: string
  amount: number // signé, celui de la dernière occurrence
  days: number[] // jours du mois observés (date de l'opération), triés
  typicalDay: number
  occurrences: IFinanceTransaction[] // de la plus ancienne à la plus récente
  monthsSeen: number
  perMonth: number // occurrences par mois où il apparaît
  nextDate: string | null // prochaine date estimée (YYYY-MM-DD), pour un prélèvement mensuel
}

export interface IFixedChargesRecap {
  months: string[] // mois couverts, croissants
  charges: IFixedCharge[] // dépenses, par jour du mois
  incomes: IFixedCharge[] // rentrées liées (remboursements, participation au loyer…)
  monthlyExpenses: number // moyenne mensuelle des dépenses (en positif)
  monthlyIncomes: number
}

const MONTH_NAMES = [
  'JANVIER',
  'FEVRIER',
  'MARS',
  'AVRIL',
  'MAI',
  'JUIN',
  'JUILLET',
  'AOUT',
  'SEPTEMBRE',
  'OCTOBRE',
  'NOVEMBRE',
  'DECEMBRE'
]

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()

export const isFixedName = (name: string) => normalize(name).includes('FIXE')

// Libellé débarrassé de ce qui change à chaque fois (dates, références, numéro de carte, mois du
// loyer, capital restant du prêt) : deux prélèvements du même organisme donnent la même clé.
export const recurringLabel = (label: string) =>
  normalize(label)
    .replace(/^(FACTURE CARTE|REMBOURST CB) DU \d{6}\s*/, '')
    .replace(/\s*\bCARTE \d{4}X+\d{4}.*$/, '')
    .replace(/\s*\bECH\/.*$/, '')
    .replace(/\s*\/REF.*$/, '')
    .replace(/\s*\(CAPITAL DU [^)]*\)/, '')
    .replace(new RegExp(`\\b(${MONTH_NAMES.join('|')})\\b`, 'g'), '')
    .replace(/\s*\/MOTIF\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()

// Nom lisible : sans le préfixe bancaire (« PRLV SEPA ENGIE » → « ENGIE »)
const displayName = (label: string) =>
  label.replace(/^(PRLV SEPA|VIR SEPA( INST)? (EMIS|RECU))\s*\/?/, '').replace(/^\/?(MOTIF|DE)\s+/, '') || label

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor((sorted.length - 1) / 2)]!
}

const isoDate = (year: number, monthIndex: number, day: number) => {
  // Jour plafonné à la fin du mois (un prélèvement du 31 tombe le 30 en novembre)
  const lastDay = new Date(year, monthIndex + 1, 0).getDate()
  const d = new Date(year, monthIndex, Math.min(day, lastDay))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Prochaine échéance d'un prélèvement mensuel : le jour habituel, après la dernière occurrence et
// pas avant aujourd'hui.
const nextMonthlyDate = (typicalDay: number, lastDate: string, today: string) => {
  const [year, month] = today.split('-').map(Number)
  for (let offset = 0; offset < 3; offset++) {
    const candidate = isoDate(year!, month! - 1 + offset, typicalDay)
    if (candidate >= today && candidate.slice(0, 7) > lastDate.slice(0, 7)) return candidate
  }
  return null
}

export const buildFixedCharges = (
  transactions: IFinanceTransaction[],
  sections: IFinanceSection[],
  groups: IFinanceGroup[],
  aliases: IFinanceAlias[],
  today: string
): IFixedChargesRecap => {
  const groupsById = new Map(groups.map((g) => [g.id, g]))
  const fixedSections = new Map(
    sections
      .filter((s) => isFixedName(s.name) || (s.groupId !== null && isFixedName(groupsById.get(s.groupId)?.name ?? '')))
      .map((s) => [s.id, s])
  )
  const lines = transactions
    .filter((t) => t.sectionId !== null && fixedSections.has(t.sectionId))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  const months = [...new Set(lines.map((t) => t.date.slice(0, 7)))].sort()

  // Regroupement : même commerce (correspondance, sinon libellé nettoyé) et même montant
  const clusters = new Map<string, { name: string; isAlias: boolean; lines: IFinanceTransaction[] }>()
  for (const t of lines) {
    const alias = findAlias(t.label, aliases)
    const base = alias ? `alias:${alias.id}` : recurringLabel(t.label)
    const key = `${base}|${t.amount.toFixed(2)}`
    const cluster = clusters.get(key) ?? {
      name: alias?.alias ?? displayName(recurringLabel(t.label)),
      isAlias: !!alias,
      lines: []
    }
    cluster.lines.push(t)
    clusters.set(key, cluster)
  }

  const items: IFixedCharge[] = [...clusters.entries()].map(([key, cluster]) => {
    const days = cluster.lines.map((t) => Number(t.date.slice(8, 10))).sort((a, b) => a - b)
    const monthsSeen = new Set(cluster.lines.map((t) => t.date.slice(0, 7))).size
    const perMonth = cluster.lines.length / monthsSeen
    const typicalDay = median(days)
    const last = cluster.lines[cluster.lines.length - 1]!
    return {
      key,
      name: cluster.name,
      isAlias: cluster.isAlias,
      sectionName: fixedSections.get(last.sectionId!)?.name ?? '',
      amount: last.amount,
      days,
      typicalDay,
      occurrences: cluster.lines,
      monthsSeen,
      perMonth,
      nextDate: perMonth === 1 ? nextMonthlyDate(typicalDay, last.date, today) : null
    }
  })
  const byDay = (a: IFixedCharge, b: IFixedCharge) => a.typicalDay - b.typicalDay || a.amount - b.amount
  const total = (list: IFixedCharge[]) =>
    list.reduce((acc, item) => acc + item.occurrences.reduce((sum, t) => sum + Math.abs(t.amount), 0), 0)
  const charges = items.filter((i) => i.amount < 0).sort(byDay)
  const incomes = items.filter((i) => i.amount > 0).sort(byDay)
  const monthCount = Math.max(1, months.length)
  return {
    months,
    charges,
    incomes,
    monthlyExpenses: total(charges) / monthCount,
    monthlyIncomes: total(incomes) / monthCount
  }
}
