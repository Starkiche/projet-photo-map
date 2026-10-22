import { describe, expect, it } from 'vitest'
import { isSamePlace } from './addressDuplicates.js'

const enzo = { title: 'Da Enzo al 29', latitude: 41.88843, longitude: 12.47716, googleMapsLink: 'https://maps.app.goo.gl/abc' }

describe('isSamePlace', () => {
  it('même lien Google Maps', () => {
    expect(isSamePlace(enzo, { title: 'Autre nom', latitude: 0, longitude: 0, googleMapsLink: 'maps.app.goo.gl/abc/' })).toBe(true)
  })
  it('nom semblable à moins de 100 m (accents, casse, nom partiel)', () => {
    expect(isSamePlace(enzo, { title: 'da enzo', latitude: 41.8886, longitude: 12.4773 })).toBe(true)
    expect(isSamePlace({ ...enzo, title: 'Café Mimo' }, { title: 'CAFE MIMO', latitude: 41.8885, longitude: 12.4772 })).toBe(true)
  })
  it('même nom mais loin, ou proche mais autre nom : différent', () => {
    expect(isSamePlace(enzo, { title: 'Da Enzo al 29', latitude: 41.9, longitude: 12.5 })).toBe(false)
    expect(isSamePlace(enzo, { title: 'Freni e Frizioni', latitude: 41.8885, longitude: 12.4772 })).toBe(false)
  })
  it('noms trop courts pour être comparés partiellement', () => {
    expect(isSamePlace({ ...enzo, title: 'Bar' }, { title: 'Bar du Port', latitude: 41.8885, longitude: 12.4772 })).toBe(false)
  })
})
