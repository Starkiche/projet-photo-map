import { describe, expect, it } from 'vitest'
import { buildFixedCharges, recurringLabel } from '../financeFixedCharges'
import type { IFinanceTransaction } from '../../interfaces/IFinance'

let nextId = 1
const tx = (date: string, amount: number, label: string, sectionId: number | null = 1): IFinanceTransaction => ({
  id: nextId++,
  date,
  label,
  amount,
  sectionId,
  source: 'import',
  comment: ''
})

const sections = [
  { id: 1, name: 'Frais fixes - Maison', colorIndex: 0, position: 0, groupId: null, month: '2026-09' },
  { id: 2, name: 'Courses', colorIndex: 1, position: 1, groupId: 9, month: '2026-09' },
  { id: 3, name: 'Perso', colorIndex: 2, position: 2, groupId: 8, month: '2026-10' }
]
const groups = [
  { id: 8, name: 'Frais Fixes', colorIndex: 0, position: 0, month: '2026-10' },
  { id: 9, name: 'Achats', colorIndex: 1, position: 1, month: '2026-09' }
]

describe('recurringLabel', () => {
  it('retire ce qui change à chaque prélèvement', () => {
    expect(
      recurringLabel('PRLV SEPA ENGIE ECH/070926 ID EMETTEUR/FR03SYM002381 MDT/00S019569504 REF/5000484640600005')
    ).toBe('PRLV SEPA ENGIE')
    expect(recurringLabel('FACTURE CARTE DU 310826 CANAL PLUS FR ISSY LES MOUL CARTE 4974XXXXXXXX1337')).toBe(
      'CANAL PLUS FR ISSY LES MOUL'
    )
    expect(recurringLabel('VIR SEPA INST EMIS /MOTIF LOYER SEPTEMBRE /BEN GAEL AUFFRET /REFDO 69C66C6DEBB5')).toBe(
      recurringLabel('VIR SEPA INST EMIS /MOTIF LOYER OCTOBRE /BEN GAEL AUFFRET /REFDO 798F1C1C371C')
    )
    expect(recurringLabel('ECHEANCE PRET 01420 61074035 (CAPITAL DU 8513,61 EUR)')).toBe('ECHEANCE PRET 01420 61074035')
  })
})

describe('buildFixedCharges', () => {
  const transactions = [
    tx('2026-09-07', -180, 'PRLV SEPA ENGIE ECH/070926 REF/1'),
    tx('2026-10-06', -180, 'PRLV SEPA ENGIE ECH/061026 REF/2', 3),
    tx('2026-09-01', -41.99, 'FACTURE CARTE DU 310826 CANAL PLUS FR CARTE 4974XXXXXXXX1337'),
    tx('2026-09-11', -7.99, 'FACTURE CARTE DU 090926 CANAL PLUS FR CARTE 4974XXXXXXXX1337'),
    tx('2026-09-21', -7.99, 'FACTURE CARTE DU 180926 CANAL PLUS FR CARTE 4974XXXXXXXX1337'),
    tx('2026-09-01', 950, 'Virement Louise pour la Maison'),
    tx('2026-09-15', -60, 'CARREFOUR', 2), // hors frais fixes
    tx('2026-09-20', -10, 'SANS SECTION', null)
  ]
  const recap = buildFixedCharges(transactions, sections, groups, [], '2026-10-25')

  it('ne garde que les sections frais fixes (nom de la section ou du groupe)', () => {
    expect(recap.charges.flatMap((c) => c.occurrences).some((t) => t.label === 'CARREFOUR')).toBe(false)
    expect(recap.months).toEqual(['2026-09', '2026-10'])
  })

  it('regroupe un même prélèvement d’un mois à l’autre, par jour du mois', () => {
    const engie = recap.charges.find((c) => c.name === 'ENGIE')!
    expect(engie.occurrences).toHaveLength(2)
    expect(engie.days).toEqual([6, 7])
    expect(engie.typicalDay).toBe(6)
    expect(engie.nextDate).toBe('2026-11-06')
    expect(recap.charges[0]!.typicalDay).toBeLessThanOrEqual(recap.charges[1]!.typicalDay)
  })

  it('distingue les montants et repère les achats répétés dans le mois', () => {
    const canal = recap.charges.filter((c) => c.name.startsWith('CANAL PLUS'))
    expect(canal).toHaveLength(2)
    expect(canal.find((c) => c.amount === -7.99)!.perMonth).toBe(2)
    expect(canal.find((c) => c.amount === -7.99)!.nextDate).toBeNull()
  })

  it('sépare les rentrées et calcule les moyennes mensuelles', () => {
    expect(recap.incomes.map((i) => i.amount)).toEqual([950])
    expect(recap.monthlyExpenses).toBeCloseTo((180 * 2 + 41.99 + 7.99 * 2) / 2)
    expect(recap.monthlyIncomes).toBe(475)
  })

  it('utilise le vrai nom quand une correspondance existe', () => {
    const withAlias = buildFixedCharges(
      transactions,
      sections,
      groups,
      [{ id: 1, pattern: 'ENGIE', alias: 'Électricité' }],
      '2026-10-25'
    )
    expect(withAlias.charges.find((c) => c.isAlias)?.name).toBe('Électricité')
  })
})
