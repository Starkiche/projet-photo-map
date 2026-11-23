import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isChunkLoadError, reloadOnce, RELOAD_MIN_INTERVAL_MS } from '../staleChunkReload'

describe('staleChunkReload', () => {
  const reload = vi.fn()
  const assign = vi.fn()

  beforeEach(() => {
    sessionStorage.clear()
    vi.useFakeTimers()
    vi.stubGlobal('location', { ...window.location, reload, assign })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    reload.mockReset()
    assign.mockReset()
  })

  it('reconnaît les échecs de chargement de morceaux selon les navigateurs', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/a.js'))).toBe(true)
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true)
    expect(isChunkLoadError(new Error('Request failed with status code 500'))).toBe(false)
  })

  it('recharge une fois, puis plus avant le délai', () => {
    expect(reloadOnce()).toBe(true)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(reloadOnce('/explorer')).toBe(false)
    expect(assign).not.toHaveBeenCalled()
    vi.advanceTimersByTime(RELOAD_MIN_INTERVAL_MS)
    expect(reloadOnce('/explorer')).toBe(true)
    expect(assign).toHaveBeenCalledWith('/explorer')
  })
})
