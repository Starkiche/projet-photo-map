import { afterEach, describe, expect, it, vi } from 'vitest'
import { keepScreenAwake } from '../wakeLock.helper'

const flush = () => new Promise((resolve) => setTimeout(resolve))

describe('keepScreenAwake', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'wakeLock')
  })

  it("redemande l'écran allumé au retour sur l'appli, puis le libère à la fin", async () => {
    const release = vi.fn().mockResolvedValue(undefined)
    const request = vi.fn().mockResolvedValue({ release })
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
    const stop = keepScreenAwake()
    await flush()
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(request).toHaveBeenCalledTimes(2)
    stop()
    expect(release).toHaveBeenCalled()
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('ne fait rien si le navigateur ne le permet pas', () => {
    expect(() => keepScreenAwake()()).not.toThrow()
  })
})
