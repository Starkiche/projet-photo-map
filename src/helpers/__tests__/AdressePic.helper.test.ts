import { describe, expect, it } from 'vitest'
import { adressePicThumb } from '../AdressePic.helper'

describe('adressePicThumb', () => {
  const adresse = { mainPicSrc: 'a.webp', picThumbs: { 'a.webp': 'thumb-a.webp' } }

  it('serves the thumbnail when ready, else the photo itself', () => {
    expect(adressePicThumb(adresse)).toBe('thumb-a.webp')
    expect(adressePicThumb(adresse, 'b.webp')).toBe('b.webp')
    expect(adressePicThumb({ mainPicSrc: 'a.webp' })).toBe('a.webp')
  })
})
