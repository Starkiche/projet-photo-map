import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLoaderStore } from '../loaderStore'

describe('loaderStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("n'apparaît qu'après 200 ms", () => {
    const loader = useLoaderStore()
    loader.show()
    vi.advanceTimersByTime(199)
    expect(loader.isLoading).toBe(false)
    vi.advanceTimersByTime(1)
    expect(loader.isLoading).toBe(true)
  })

  it("un chargement rapide (hide avant 200 ms) ne l'affiche jamais", () => {
    const loader = useLoaderStore()
    loader.show()
    vi.advanceTimersByTime(100)
    loader.hide()
    vi.advanceTimersByTime(1000)
    expect(loader.isLoading).toBe(false)
  })

  it('un 2e show() pendant le délai ne le repousse pas', () => {
    const loader = useLoaderStore()
    loader.show()
    vi.advanceTimersByTime(150)
    loader.show()
    vi.advanceTimersByTime(50)
    expect(loader.isLoading).toBe(true)
  })

  it('se masque de lui-même au bout de 5 s affiché', () => {
    const loader = useLoaderStore()
    loader.show()
    vi.advanceTimersByTime(200)
    expect(loader.isLoading).toBe(true)
    vi.advanceTimersByTime(5000)
    expect(loader.isLoading).toBe(false)
  })
})
