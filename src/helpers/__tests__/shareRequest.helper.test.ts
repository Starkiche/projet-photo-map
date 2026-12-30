import { beforeEach, describe, expect, it, vi } from 'vitest'
import { shareRequest } from '../shareRequest.helper'

describe('shareRequest', () => {
  beforeEach(() => localStorage.clear())

  it('une seule requête pour des demandes simultanées, une copie pour chacun', async () => {
    const request = vi.fn(async () => ({ count: 1 }))
    const [a, b] = await Promise.all([shareRequest('k', request), shareRequest('k', request)])
    expect(request).toHaveBeenCalledTimes(1)
    a.count = 5
    expect(b.count).toBe(1)
  })

  it('repart au serveur une fois la réponse reçue, même après une erreur', async () => {
    const request = vi.fn().mockRejectedValueOnce(new Error('panne')).mockResolvedValue({ ok: true })
    await expect(shareRequest('k', request)).rejects.toThrow('panne')
    await expect(shareRequest('k', request)).resolves.toEqual({ ok: true })
    await shareRequest('k', request)
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('ne partage pas entre deux clés ni entre deux comptes', async () => {
    const request = vi.fn(async () => ({}))
    const first = shareRequest('k', request)
    const other = shareRequest('autre', request)
    localStorage.setItem('authToken', 'x')
    await Promise.all([first, other, shareRequest('k', request)])
    expect(request).toHaveBeenCalledTimes(3)
  })
})
