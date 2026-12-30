import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { loadPhotoDetails, loadPhotoPoints } from '../photosService'

const mockFetch = (body: unknown, ok = true) => {
  const fetchMock = vi.fn(async (_url: string) => ({ ok, status: ok ? 200 : 500, json: async () => body }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('photos du globe', () => {
  setActivePinia(createPinia())
  afterEach(() => vi.unstubAllGlobals())

  it('demande les positions seules', async () => {
    const point = { dbId: 1, latitude: 2, longitude: 3, imageUrl: 'mini.webp' }
    const fetchMock = mockFetch([point])
    expect(await loadPhotoPoints('lea')).toEqual([point])
    expect(fetchMock.mock.calls[0]![0]).toContain('/photos/all?points=1&username=lea')
  })

  it('accepte la réponse complète d’un serveur pas encore à jour', async () => {
    const photo = { dbId: 1, type: 'image', latitude: 2, longitude: 3, thumb: '', url: 'a.webp' }
    mockFetch([photo, { ...photo, dbId: 2, type: 'video' }, { ...photo, dbId: 3, latitude: 0, longitude: 0 }])
    expect(await loadPhotoPoints()).toEqual([{ dbId: 1, latitude: 2, longitude: 3, imageUrl: 'a.webp' }])
  })

  it('détail : par identifiants, ou tout le profil pour une très grande pile', async () => {
    const fetchMock = mockFetch([])
    await loadPhotoDetails([4, 5], 'lea')
    expect(decodeURIComponent(fetchMock.mock.calls[0]![0])).toContain('ids=4,5')
    await loadPhotoDetails(Array.from({ length: 301 }, (_, i) => i + 1), 'lea')
    expect(fetchMock.mock.calls[1]![0]).not.toContain('ids=')
  })

  it('signale une erreur du serveur', async () => {
    mockFetch({ error: 'x' }, false)
    await expect(loadPhotoPoints()).rejects.toThrow()
  })
})
