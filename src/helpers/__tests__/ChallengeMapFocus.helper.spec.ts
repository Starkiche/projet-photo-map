import type { FeatureCollection } from 'geojson'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { challengeFocusBox } from '../ChallengeMapFocus.helper'

const countries = JSON.parse(readFileSync('public/challenge/countries.geojson', 'utf8')) as FeatureCollection

const center = (focus: { continent?: string; countryId?: string }) => {
  const box = challengeFocusBox(countries, focus)
  if (!box) throw new Error('emprise absente')
  return { lng: (box[0] + box[2]) / 2, lat: (box[1] + box[3]) / 2 }
}

describe('challengeFocusBox', () => {
  it('centre les États-Unis et leur continent sur l’Amérique du Nord', () => {
    const usa = center({ continent: 'NA', countryId: 'USA' })
    expect(usa.lng).toBeCloseTo(-95.75)
    expect(usa.lat).toBeCloseTo(37)
    expect(center({ continent: 'NA' }).lng).toBeCloseTo(-110)
  })

  it('n’étale aucun pays sur le monde entier (ligne de changement de date)', () => {
    for (const feature of countries.features) {
      const id = feature.properties?.id as string
      if (id === 'ATA') continue // l’Antarctique fait vraiment le tour du globe
      const box = challengeFocusBox(countries, { countryId: id })
      expect(box, id).not.toBeNull()
      expect(box![2] - box![0], id).toBeLessThan(160)
    }
  })

  it('garde l’emprise réelle d’un pays ordinaire', () => {
    const box = challengeFocusBox(countries, { countryId: 'ZWE' })!
    expect(box[0]).toBeGreaterThan(25)
    expect(box[2]).toBeLessThan(34)
  })

  it('cadre la partie du pays située sur le continent révélé (outre-mer)', () => {
    expect(center({ continent: 'EU', countryId: 'FRA' }).lat).toBeGreaterThan(40)
    expect(center({ continent: 'SA', countryId: 'FRA' }).lng).toBeLessThan(-50)
    expect(center({ continent: 'AF', countryId: 'FRA' }).lat).toBeLessThan(0)
  })

  it('renvoie null sans zone ou pour une zone inconnue', () => {
    expect(challengeFocusBox(countries, {})).toBeNull()
    expect(challengeFocusBox(countries, { countryId: 'XXX' })).toBeNull()
  })
})
