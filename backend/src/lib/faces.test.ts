import { describe, expect, it } from 'vitest'
import {
  AUTO_SIMILARITY,
  boxOverlap,
  decodeDescriptor,
  DESCRIPTOR_LENGTH,
  encodeDescriptor,
  faceThumbDataUrl,
  matchFace,
  normalizePersonName,
  parseBox,
  parseDescriptor,
  parseFaceThumb,
  rematchAgainst,
  similarity
} from './faces.js'

// Empreinte de test : valeurs de l'ordre de celles de la bibliothèque (quelques dixièmes).
const vector = (seed: number, noise = 0): number[] =>
  Array.from({ length: DESCRIPTOR_LENGTH }, (_, i) => 0.5 * Math.sin(seed * 13.7 + i * 0.91) + noise * Math.cos(i * 3.3 + seed))

describe('encodeDescriptor / decodeDescriptor', () => {
  it('compresse en 1 028 octets en gardant la ressemblance', () => {
    const v = vector(1)
    const buffer = encodeDescriptor(v)
    expect(buffer.length).toBe(4 + DESCRIPTOR_LENGTH)
    const back = decodeDescriptor(buffer)
    expect(similarity(back, v)).toBeGreaterThan(0.97)
  })
})

describe('similarity', () => {
  it('identiques : 1 ; très différentes : bien plus bas', () => {
    expect(similarity(vector(1), vector(1))).toBe(1)
    expect(similarity(vector(1), vector(1, 0.3))).toBeGreaterThan(similarity(vector(1), vector(5)))
  })

  it('longueurs différentes : 0', () => {
    expect(similarity([1, 2], [1])).toBe(0)
  })
})

describe('matchFace', () => {
  const guillaume = { personId: 1, descriptors: [Float32Array.from(vector(1))] }
  const julie = { personId: 2, descriptors: [Float32Array.from(vector(7))] }

  it('très ressemblant à une seule personne : reconnu automatiquement', () => {
    const match = matchFace(Float32Array.from(vector(1, 0.3)), [guillaume, julie])
    expect(match).toMatchObject({ personId: 1, status: 'auto' })
  })

  it('personne écartée pour ce visage : jamais reproposée', () => {
    const match = matchFace(Float32Array.from(vector(1, 0.3)), [guillaume], [1])
    expect(match.personId).toBeNull()
  })

  it('aucune personne : inconnu', () => {
    expect(matchFace(Float32Array.from(vector(3)), [])).toEqual({ personId: null, status: 'unknown', similarity: null })
  })
})

describe('rematchAgainst', () => {
  it('visage inconnu très proche de la personne : attribué', () => {
    expect(rematchAgainst({ personId: null, status: 'unknown', similarity: null }, { personId: 4, score: AUTO_SIMILARITY + 0.1 })).toEqual({
      personId: 4,
      status: 'auto',
      similarity: AUTO_SIMILARITY + 0.1
    })
  })

  it('confirmé ou ignoré : jamais modifié', () => {
    expect(rematchAgainst({ personId: 1, status: 'confirmed', similarity: null }, { personId: 4, score: 0.99 })).toBeNull()
    expect(rematchAgainst({ personId: null, status: 'ignored', similarity: null }, { personId: 4, score: 0.99 })).toBeNull()
  })

  it('déjà proposé à quelqu’un de plus ressemblant : inchangé', () => {
    expect(rematchAgainst({ personId: 1, status: 'suggested', similarity: 0.58 }, { personId: 4, score: 0.55 })).toBeNull()
  })

  it('à peine plus ressemblant qu’un autre : seulement proposé', () => {
    expect(rematchAgainst({ personId: 1, status: 'suggested', similarity: 0.6 }, { personId: 4, score: 0.62 })).toMatchObject({
      personId: 4,
      status: 'suggested'
    })
  })
})

describe('boxOverlap', () => {
  it('même cadre : 1 ; cadres séparés : 0', () => {
    const box = { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }
    expect(boxOverlap(box, box)).toBeCloseTo(1)
    expect(boxOverlap(box, { x: 0.6, y: 0.6, w: 0.2, h: 0.2 })).toBe(0)
  })
})

describe('validation des entrées', () => {
  it('nom de personne', () => {
    expect(normalizePersonName('  Guillaume   Martin ')).toBe('Guillaume Martin')
    expect(normalizePersonName('')).toBeNull()
    expect(normalizePersonName('a'.repeat(61))).toBeNull()
  })

  it('cadre', () => {
    expect(parseBox({ x: 0.1, y: 0.2, w: 0.3, h: 0.4 })).toEqual({ x: 0.1, y: 0.2, w: 0.3, h: 0.4 })
    expect(parseBox({ x: 0.1, y: 0.2, w: 0, h: 0.4 })).toBeNull()
    expect(parseBox({ x: 'a' })).toBeNull()
    // Visage coupé par le bord : ramené dans l'image.
    const clipped = parseBox({ x: -0.08, y: -0.15, w: 1.2, h: 1.2 })!
    expect(clipped.x).toBe(0)
    expect(clipped.y).toBe(0)
    expect(clipped.w).toBeCloseTo(1)
    expect(clipped.h).toBeCloseTo(1)
  })

  it('empreinte', () => {
    expect(parseDescriptor(vector(1))).not.toBeNull()
    expect(parseDescriptor([1, 2, 3])).toBeNull()
  })

  it('vignette', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
    const url = faceThumbDataUrl(jpeg)!
    expect(url.startsWith('data:image/jpeg;base64,')).toBe(true)
    expect(parseFaceThumb(url)).toEqual(jpeg)
    expect(parseFaceThumb('data:text/html;base64,AAAA')).toBeNull()
  })
})
