import { describe, expect, it } from 'vitest'
import { findAlias, labelMatches } from '../financeAliases'

const aliases = [
  { id: 1, pattern: 'DEYAN', alias: 'Resto turc Conflans' },
  { id: 2, pattern: 'carrefour', alias: 'Carrefour' },
  { id: 3, pattern: 'CARREFOUR CITY', alias: 'Carrefour City Conflans' }
]

describe('labelMatches', () => {
  it('ignore la casse, les accents et les espaces multiples', () => {
    expect(labelMatches('FACTURE CARTE DU 181016 DEYAN CONFLANS STE', 'deyan')).toBe(true)
    expect(labelMatches('CAFÉ  DE LA GARE', 'cafe de la gare')).toBe(true)
    expect(labelMatches('FACTURE CARTE DU 181016 DEYAN', 'LIDL')).toBe(false)
    expect(labelMatches('LIDL', '   ')).toBe(false)
  })
})

describe('findAlias', () => {
  it('trouve la correspondance dont le motif est dans le libellé', () => {
    expect(findAlias('FACTURE CARTE DU 181016 DEYAN CONFLANS STE CARTE 4974', aliases)?.alias).toBe(
      'Resto turc Conflans'
    )
    expect(findAlias('PRLV SEPA EDF', aliases)).toBeNull()
  })

  it('préfère le motif le plus précis', () => {
    expect(findAlias('FACTURE CARTE DU 020926 CARREFOUR CITY CONFLANS', aliases)?.id).toBe(3)
    expect(findAlias('FACTURE CARTE DU 020926 CARREFOUR MARKET', aliases)?.id).toBe(2)
  })
})
