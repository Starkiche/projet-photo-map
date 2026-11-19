import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
// Premium du propriétaire (vue visiteur) et du compte qui enregistre.
const premium = { value: false }
vi.mock('../lib/plans.js', () => ({
  premiumUserIds: async (ids: number[]) => new Set(premium.value ? ids : []),
  getUserPlan: async () => ({ isPremium: premium.value })
}))

const { libraryRoutes, sanitizeLibraryLayout } = await import('./library.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}
const req = (userId: string | undefined, extra: Record<string, unknown> = {}) =>
  ({ userId, params: {}, query: {}, body: {}, ...extra }) as unknown as AuthRequest

const LAYOUT = {
  shelves: [
    { id: 'e1', label: ' 2026 ', items: [1, 2, 5, 'badge:voyages'] },
    { id: 'e2', label: 'Famille', items: [3] },
    { id: 'e3', label: 'Animaux', items: [4, 1, 'badge:voyages'] }
  ]
}

describe('sanitizeLibraryLayout', () => {
  it('trims labels and keeps an album only at its first place', () => {
    const layout = sanitizeLibraryLayout(LAYOUT)
    expect(layout?.shelves[0]!.label).toBe('2026')
    expect(layout?.shelves[2]!.items).toEqual([4])
  })

  it('reads the older formats (sections, then rows of albums)', () => {
    const sections = { shelves: [{ id: 'e1', sections: [{ id: 's1', label: 'A', albums: [1] }, { id: 's2', label: 'B', albums: [2] }] }] }
    expect(sanitizeLibraryLayout(sections)).toEqual({
      shelves: [
        { id: 's1', label: 'A', items: [1] },
        { id: 's2', label: 'B', items: [2] }
      ]
    })
    expect(sanitizeLibraryLayout({ shelves: [{ id: 'e1', label: 'A', rows: [[1, 2], [], [3]] }] })?.shelves[0]!.items).toEqual([1, 2, 3])
  })

  it('keeps empty shelves', () => {
    expect(sanitizeLibraryLayout({ shelves: [{ id: 'e1', label: 'Vide', albums: [] }] })?.shelves[0]!.items).toEqual([])
  })

  it('rejects malformed payloads', () => {
    expect(sanitizeLibraryLayout(null)).toBeNull()
    expect(sanitizeLibraryLayout({ shelves: [{ id: 'e 1', label: 'x', albums: [] }] })).toBeNull()
    expect(sanitizeLibraryLayout({ shelves: [{ id: 'e1', label: 'x', albums: ['1'] }] })).toBeNull()
    expect(sanitizeLibraryLayout({ shelves: [{ id: 'e1', label: 'x', rows: [1] }] })).toBeNull()
    expect(sanitizeLibraryLayout({ shelves: [{ id: 'e1', label: 'x', items: ['plante'] }] })).toBeNull()
    expect(sanitizeLibraryLayout({ shelves: [{ id: 'e1', label: 'x', items: ['badge:<script>'] }] })).toBeNull()
    expect(sanitizeLibraryLayout({ shelves: [{ id: 'e1', label: 'x', albums: [] }, { id: 'e1', label: 'y', albums: [] }] })).toBeNull()
  })
})

describe('library routes', () => {
  beforeEach(() => queryMock.mockReset())

  it('returns the whole layout to its owner', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 7 }] }).mockResolvedValueOnce({ rows: [{ library_layout: LAYOUT }] })
    const res = fakeRes()
    await libraryRoutes.get(req('7', { params: { username: 'Test1' } }), res)
    expect(queryMock).toHaveBeenCalledTimes(2)
    expect((res.json as ReturnType<typeof vi.fn>).mock.calls[0]![0].layout.shelves).toHaveLength(3)
  })

  it('hides albums and empty shelves a visitor cannot see', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 7 }] })
      .mockResolvedValueOnce({ rows: [{ library_layout: LAYOUT }] })
      .mockResolvedValueOnce({ rows: [{ id: 1 }, { id: 4 }] })
    const res = fakeRes()
    await libraryRoutes.get(req('9', { params: { username: 'Test1' } }), res)
    const { layout } = (res.json as ReturnType<typeof vi.fn>).mock.calls[0]![0]
    expect(layout.shelves).toEqual([
      { id: 'e1', label: '2026', items: [1, 'badge:voyages'] },
      { id: 'e3', label: 'Animaux', items: [4] }
    ])
  })

  it('refuses an invalid layout', async () => {
    const res = fakeRes()
    await libraryRoutes.save(req('7', { body: { layout: { shelves: 'nope' } } }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('null resets to the default layout', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] })
    await libraryRoutes.save(req('7', { body: { layout: null } }), fakeRes())
    expect(queryMock.mock.calls[0]![1]).toEqual([7, null])
  })

  const DECO_LAYOUT = { shelves: [{ id: 'e1', label: 'A', items: [1, 'deco:plant-ab12', 'earn:globe'] }] }

  it('drops premium decoration for everyone, owner included, once the owner is no longer premium', async () => {
    premium.value = false
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 7 }] })
      .mockResolvedValueOnce({ rows: [{ library_layout: DECO_LAYOUT }] })
      .mockResolvedValueOnce({ rows: [{ id: 1 }] })
    const visitor = fakeRes()
    await libraryRoutes.get(req('9', { params: { username: 'Test1' } }), visitor)
    expect((visitor.json as ReturnType<typeof vi.fn>).mock.calls[0]![0].layout.shelves[0].items).toEqual([1, 'earn:globe'])

    queryMock.mockReset()
    queryMock.mockResolvedValueOnce({ rows: [{ id: 7 }] }).mockResolvedValueOnce({ rows: [{ library_layout: DECO_LAYOUT }] })
    const owner = fakeRes()
    await libraryRoutes.get(req('7', { params: { username: 'Test1' } }), owner)
    expect((owner.json as ReturnType<typeof vi.fn>).mock.calls[0]![0].layout.shelves[0].items).toEqual([1, 'earn:globe'])
  })

  it('keeps premium decoration for visitors while the owner is premium', async () => {
    premium.value = true
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 7 }] })
      .mockResolvedValueOnce({ rows: [{ library_layout: DECO_LAYOUT }] })
      .mockResolvedValueOnce({ rows: [{ id: 1 }] })
    const res = fakeRes()
    await libraryRoutes.get(req('9', { params: { username: 'Test1' } }), res)
    expect((res.json as ReturnType<typeof vi.fn>).mock.calls[0]![0].layout.shelves[0].items).toEqual([1, 'deco:plant-ab12', 'earn:globe'])
  })

  it('removes all decoration saved by a free account', async () => {
    premium.value = false
    const body = { layout: { shelves: [{ id: 'e1', label: 'A', items: [1, 'deco:plant-ab12', 'deco:spyglass-cd34'] }] } }
    queryMock.mockResolvedValueOnce({ rows: [] })
    await libraryRoutes.save(req('7', { body }), fakeRes())
    expect(JSON.parse(queryMock.mock.calls[0]![1][1]).shelves[0].items).toEqual([1])
  })

  it('only frames one of the owner’s own photos', async () => {
    premium.value = true
    const body = { layout: { shelves: [{ id: 'e1', label: 'A', items: ['frame:5-ab12', 'frame:6-cd34'] }] } }
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 5 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 5, url: 'https://x/5.webp' }] })
    const res = fakeRes()
    await libraryRoutes.save(req('7', { body }), res)
    expect(JSON.parse(queryMock.mock.calls[1]![1][1]).shelves[0].items).toEqual(['frame:5-ab12'])
    expect((res.json as ReturnType<typeof vi.fn>).mock.calls[0]![0].photos).toEqual({ 5: 'https://x/5.webp' })
  })
})
