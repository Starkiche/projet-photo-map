import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args), connect: vi.fn() } }))

const { photoTagsRoutes } = await import('./photoTags.js')

function fakeRes(): Response & { json: ReturnType<typeof vi.fn>; status: ReturnType<typeof vi.fn> } {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as never
}
const req = (userId: number | null, body: unknown = {}, query: Record<string, string> = {}) =>
  ({ params: {}, body, query, ...(userId !== null && { userId: String(userId) }) }) as unknown as AuthRequest

describe('photoTags.bulk', () => {
  beforeEach(() => queryMock.mockReset())

  it('refuse sans photo, sans tag ou avec un tag trop long', async () => {
    for (const body of [
      { photoIds: [], add: ['mer'] },
      { photoIds: [1], add: [], remove: [] },
      { photoIds: [1], add: ['a'.repeat(31)] }
    ]) {
      const res = fakeRes()
      await photoTagsRoutes.bulk(req(7, body), res)
      expect(res.status).toHaveBeenCalledWith(400)
    }
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('ne touche que ses propres photos et compte celles laissées telles quelles', async () => {
    const ten = Array.from({ length: 10 }, (_, i) => `t${i}`)
    queryMock
      .mockResolvedValueOnce({
        rows: [
          { id: 1, tags: ['mer'], isDisplayedOnHomePage: false },
          { id: 2, tags: ten, isDisplayedOnHomePage: false },
          { id: 3, tags: ['plage'], isDisplayedOnHomePage: false }
        ]
      })
      .mockResolvedValueOnce({ rowCount: 1 })
    const res = fakeRes()
    // Photo 4 : pas à moi (absente de la 1re requête).
    await photoTagsRoutes.bulk(req(7, { photoIds: [1, 2, 3, 4], add: ['Plage'] }), res)
    expect(queryMock.mock.calls[0]![1]).toEqual([7, [1, 2, 3, 4]])
    expect(queryMock.mock.calls[1]![1]).toEqual([[1], [JSON.stringify(['mer', 'plage'])], 7])
    expect(res.json).toHaveBeenCalledWith({
      updated: [{ id: 1, tags: ['mer', 'plage'] }],
      skipped: { full: 1, featured: 0, notOwned: 1 }
    })
  })
})

describe('photoTags.rename', () => {
  beforeEach(() => queryMock.mockReset())

  it('renomme et fusionne sur ses photos', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 5, tags: ['plages', 'plage'] }] }).mockResolvedValueOnce({ rowCount: 1 })
    const res = fakeRes()
    await photoTagsRoutes.rename(req(7, { from: 'Plages', to: 'plage' }), res)
    expect(queryMock.mock.calls[0]![1]).toEqual([7, 'plages'])
    expect(queryMock.mock.calls[1]![1]).toEqual([[5], [JSON.stringify(['plage'])], 7])
    expect(res.json).toHaveBeenCalledWith({ updated: 1 })
  })

  it('sans connexion : 401', async () => {
    const res = fakeRes()
    await photoTagsRoutes.rename(req(null, { from: 'a', to: 'b' }), res)
    expect(res.status).toHaveBeenCalledWith(401)
  })
})

describe('photoTags.remove', () => {
  beforeEach(() => queryMock.mockReset())

  it('une photo de la vitrine dont c’est le seul tag le garde', async () => {
    queryMock
      .mockResolvedValueOnce({
        rows: [
          { id: 1, tags: ['mer'], isDisplayedOnHomePage: true },
          { id: 2, tags: ['mer', 'été'], isDisplayedOnHomePage: true }
        ]
      })
      .mockResolvedValueOnce({ rowCount: 1 })
    const res = fakeRes()
    await photoTagsRoutes.remove(req(7, {}, { tag: 'mer' }), res)
    expect(queryMock.mock.calls[1]![1]).toEqual([[2], [JSON.stringify(['été'])], 7])
    expect(res.json).toHaveBeenCalledWith({ updated: 1, skippedFeatured: 1 })
  })
})
