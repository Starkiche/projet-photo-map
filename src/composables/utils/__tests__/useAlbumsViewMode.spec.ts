import { beforeEach, describe, expect, it, vi } from 'vitest'

const load = async () => {
  vi.resetModules()
  return (await import('../useAlbumsViewMode')).useAlbumsViewMode()
}

describe('useAlbumsViewMode', () => {
  beforeEach(() => localStorage.clear())

  it('liste et affichage simplifié par défaut', async () => {
    const { mode, simplified } = await load()
    expect(mode.value).toBe('list')
    expect(simplified.value).toBe(true)
  })

  it('retient les deux choix séparément', async () => {
    const first = await load()
    first.setSimplified(false)
    first.setMode('countries')
    const second = await load()
    expect(second.simplified.value).toBe(false)
    expect(second.mode.value).toBe('countries')
    second.setSimplified(true)
    expect((await load()).simplified.value).toBe(true)
  })
})
