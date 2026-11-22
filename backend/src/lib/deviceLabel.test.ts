import { describe, expect, it } from 'vitest'
import { deviceLabel } from './deviceLabel.js'

describe('deviceLabel', () => {
  it('reconnaît un iPhone sous Safari', () => {
    expect(
      deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
    ).toBe('iPhone · Safari')
  })
  it('reconnaît Chrome sous Windows et Edge', () => {
    const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
    expect(deviceLabel(chrome)).toBe('Windows · Chrome')
    expect(deviceLabel(`${chrome} Edg/130.0.0.0`)).toBe('Windows · Edge')
  })
  it('reconnaît Android', () => {
    expect(deviceLabel('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36')).toBe(
      'Android · Chrome'
    )
  })
  it('sans User-Agent', () => {
    expect(deviceLabel(null)).toBe('Appareil inconnu')
  })
})
