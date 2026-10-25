import { describe, expect, it, vi } from 'vitest'

vi.mock('../db.js', () => ({ default: { query: vi.fn(), connect: vi.fn() } }))

const { placePoints, scoreStep } = await import('./challenges.js')
const { placeAt } = await import('../lib/challengeGeo.js')

// Photo prise à Paris (France, Europe).
const paris = { round: 1, latitude: 48.8566, longitude: 2.3522, country_code: 'FRA', continent: 'EU' as const }

describe('Défi — points', () => {
  it('continent : 100 si bon, 0 sinon', () => {
    expect(scoreStep(paris, 1, { continent: 'EU' })).toMatchObject({ ok: true, points: 100 })
    expect(scoreStep(paris, 1, { continent: 'AS' })).toMatchObject({ ok: true, points: 0 })
    expect(scoreStep(paris, 1, { continent: 'XX' })).toMatchObject({ ok: false })
  })

  it('pays : 300 si bon, 100 si limitrophe, 0 sinon', () => {
    expect(scoreStep(paris, 2, { countryCode: 'FRA' })).toMatchObject({ ok: true, points: 300 })
    expect(scoreStep(paris, 2, { countryCode: 'ESP' })).toMatchObject({ ok: true, points: 100 })
    expect(scoreStep(paris, 2, { countryCode: 'PRT' })).toMatchObject({ ok: true, points: 0 })
    expect(scoreStep(paris, 2, { countryCode: 'NOPE' })).toMatchObject({ ok: false })
  })

  it("lieu : 600 sous 1 km, puis de moins en moins vite en s'éloignant", () => {
    expect(placePoints(0.4)).toBe(600)
    expect(placePoints(10)).toBe(592)
    expect(placePoints(100)).toBe(525)
    expect(placePoints(300)).toBe(402)
    expect(placePoints(1000)).toBe(158)
    expect(placePoints(2000)).toBe(42)
    // Paris → Lyon ≈ 391 km : encore 356 points (0 avec l'ancien barème).
    expect(scoreStep(paris, 3, { latitude: 45.764, longitude: 4.8357 })).toMatchObject({ ok: true, points: 356 })
    // Quelques centaines de mètres : score plein.
    expect(scoreStep(paris, 3, { latitude: 48.858, longitude: 2.35 })).toMatchObject({ ok: true, points: 600 })
    expect(scoreStep(paris, 3, { latitude: 'abc', longitude: 2 })).toMatchObject({ ok: false })
  })
})

describe('Défi — géographie', () => {
  it("rattache l'outre-mer au continent où il se trouve", () => {
    expect(placeAt(-20.88, 55.45)).toMatchObject({ country: { id: 'FRA' }, continent: 'AF' })
    expect(placeAt(4.92, -52.31)).toMatchObject({ country: { id: 'FRA' }, continent: 'SA' })
    expect(placeAt(48.8566, 2.3522)).toMatchObject({ country: { id: 'FRA' }, continent: 'EU' })
  })

  it('rattache une photo prise juste en mer au pays le plus proche', () => {
    expect(placeAt(43.66, 7.3)?.country.id).toBe('FRA')
  })
})
