import { describe, expect, it } from 'vitest'
import { decodeCsvBuffer, parseBankCsv, parseBankRows, parseFrenchAmount, parseFrenchDate } from '../parseBankCsv'

describe('parseFrenchAmount', () => {
  it('gère virgule décimale, espaces, milliers et signe', () => {
    expect(parseFrenchAmount('-12,30')).toBe(-12.3)
    expect(parseFrenchAmount('1 234,56')).toBe(1234.56)
    expect(parseFrenchAmount('1.234,56')).toBe(1234.56)
    expect(parseFrenchAmount('+45,00 €')).toBe(45)
    expect(parseFrenchAmount('12.30')).toBe(12.3)
    expect(parseFrenchAmount('')).toBeNull()
    expect(parseFrenchAmount('abc')).toBeNull()
  })
})

describe('parseFrenchDate', () => {
  it('convertit les formats courants en ISO', () => {
    expect(parseFrenchDate('05/03/2026')).toBe('2026-03-05')
    expect(parseFrenchDate('5/3/26')).toBe('2026-03-05')
    expect(parseFrenchDate('2026-03-05')).toBe('2026-03-05')
    expect(parseFrenchDate('32/01/2026')).toBeNull()
  })
})

describe('parseBankCsv', () => {
  it('format BNP avec ligne compte + en-tête + montant unique', () => {
    const csv = [
      'Compte de chèques;****1234;Solde au 10/10/2026;1 234,56',
      'Date opération;Libellé court;Type opération;Libellé opération;Montant opération en euro',
      '08/10/2026;CB CARREFOUR;Carte;FACTURE CARTE DU 07/10/26 CARREFOUR CITY PARIS;-23,45',
      '07/10/2026;VIR SALAIRE;Virement;VIREMENT SEPA RECU /DE ACME SAS /MOTIF SALAIRE;2 500,00'
    ].join('\n')
    const result = parseBankCsv(csv)
    expect(result.transactions).toHaveLength(2)
    expect(result.transactions[0]).toMatchObject({
      date: '2026-10-08',
      label: 'FACTURE CARTE DU 07/10/26 CARREFOUR CITY PARIS',
      amount: -23.45
    })
    expect(result.transactions[1]!.amount).toBe(2500)
  })

  it('format sans en-tête (date;libellé;montant)', () => {
    const csv = '08/10/2026;CB BOULANGERIE;-3,20\n09/10/2026;CB PHARMACIE DU CENTRE;-12,00\n'
    const result = parseBankCsv(csv)
    expect(result.transactions.map((t) => t.amount)).toEqual([-3.2, -12])
    expect(result.transactions[1]!.label).toBe('CB PHARMACIE DU CENTRE')
  })

  it('colonnes débit/crédit séparées, débit exporté en positif', () => {
    const csv = 'Date;Libellé;Débit;Crédit\n01/09/2026;LOYER;850,00;\n02/09/2026;REMBOURSEMENT;;20,00'
    const result = parseBankCsv(csv)
    expect(result.transactions.map((t) => t.amount)).toEqual([-850, 20])
  })

  it('deux opérations identiques le même jour restent distinctes mais avec des hash stables', () => {
    const csv = '08/10/2026;CB CAFE;-2,50\n08/10/2026;CB CAFE;-2,50'
    const first = parseBankCsv(csv)
    const second = parseBankCsv(csv)
    expect(first.transactions).toHaveLength(2)
    expect(first.transactions[0]!.hash).not.toBe(first.transactions[1]!.hash)
    expect(second.transactions.map((t) => t.hash)).toEqual(first.transactions.map((t) => t.hash))
  })

  it('décode un export Windows-1252', () => {
    // "Libellé" en windows-1252 : é = 0xE9 (invalide en UTF-8 seul)
    const bytes = new Uint8Array([0x4c, 0x69, 0x62, 0x65, 0x6c, 0x6c, 0xe9])
    expect(decodeCsvBuffer(bytes.buffer)).toBe('Libellé')
  })
})

describe('parseBankRows (export Excel BNP)', () => {
  it('lit la structure du .xls BNP : ligne compte, ligne vide, en-tête sans accents, montants numériques', () => {
    const rows = [
      ['Compte de ch&egrave;ques', 'Compte de ch&egrave;ques', '****1234', '01/10/2026', '', '1234.56'],
      ['', '', '', '', '', ''],
      ['Date operation', 'Libelle court', 'Type operation', 'Libelle operation', 'Montant operation en euro', ''],
      ['01/09/2026', 'PAIEMENT CB', 'FACTURE CARTE', 'FACTURE CARTE DU 30/08/26 M&amp;S PARIS', '-23.4', ''],
      ['02/09/2026', 'VIREMENT', 'VIR SEPA', 'VIR SEPA RECU SALAIRE', '2500', '']
    ]
    const result = parseBankRows(rows)
    expect(result.transactions).toEqual([
      expect.objectContaining({ date: '2026-09-01', label: 'FACTURE CARTE DU 30/08/26 M&S PARIS', amount: -23.4 }),
      expect.objectContaining({ date: '2026-09-02', label: 'VIR SEPA RECU SALAIRE', amount: 2500 })
    ])
  })
})
