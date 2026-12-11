import { describe, expect, it } from 'vitest'
import type { IPays } from '@/interfaces/IPays'
import { withFranceFirst } from '../Pays.helper'

const pays = (nom: string) => ({ nom, code: nom.slice(0, 2).toLowerCase() }) as IPays

describe('withFranceFirst', () => {
  it('met la France en tête sans changer l’ordre des autres', () => {
    const list = [pays('Allemagne'), pays('Espagne'), pays('France'), pays('Italie')]
    expect(withFranceFirst(list).map((p) => p.nom)).toEqual(['France', 'Allemagne', 'Espagne', 'Italie'])
  })

  it('laisse la liste telle quelle sans France', () => {
    const list = [pays('Allemagne'), pays('Italie')]
    expect(withFranceFirst(list)).toEqual(list)
  })
})
