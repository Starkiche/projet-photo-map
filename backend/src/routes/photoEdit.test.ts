import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))

const putMock = vi.fn().mockResolvedValue(undefined)
const deleteMock = vi.fn().mockResolvedValue(undefined)
vi.mock('../lib/storage.js', () => ({
  putR2Object: (...args: unknown[]) => putMock(...args),
  deleteR2Object: (...args: unknown[]) => deleteMock(...args)
}))

const quotaMock = vi.fn()
vi.mock('../lib/storageQuota.js', () => ({ checkEditStorageQuota: (...args: unknown[]) => quotaMock(...args) }))

vi.mock('sharp', () => ({
  default: () => {
    const chain = {
      rotate: () => chain,
      resize: () => chain,
      webp: () => chain,
      toBuffer: () => Promise.resolve({ data: Buffer.from('webp'), info: { width: 900, height: 600 } })
    }
    return chain
  }
}))

// Offre du compte : limites gratuites (sans requête en base).
vi.mock('../lib/plans.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/plans.js')>()
  return { ...actual, getPlanLimits: vi.fn().mockResolvedValue(actual.PLAN_LIMITS.free) }
})

process.env.R2_PUBLIC_URL = 'https://pub-test.r2.dev'

const { photoEditRoutes } = await import('./photoEdit.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis(), setHeader: vi.fn(), send: vi.fn() } as unknown as Response
}

const basePhoto = {
  id: 50,
  voyage_folder: 'japon',
  url: 'https://pub-test.r2.dev/photos/voyages/japon/a.webp',
  publicId: 'photos/voyages/japon/a.webp',
  largeurPX: 1400,
  longueurPX: 933,
  user_id: 7,
  originalPhoto: null as string | null,
  editSettings: null as string | null
}

const original = { key: 'photos/voyages/japon/a.webp', url: 'https://pub-test.r2.dev/photos/voyages/japon/a.webp', width: 1400, height: 933 }

const req = (body: Record<string, unknown> = {}, userId = '7', withFile = true) =>
  ({
    userId,
    isAdmin: false,
    params: { id: '50' },
    body,
    ...(withFile && { file: { buffer: Buffer.from('jpeg'), mimetype: 'image/jpeg' } })
  }) as unknown as AuthRequest

describe('photoEditRoutes', () => {
  beforeEach(() => {
    queryMock.mockReset()
    quotaMock.mockReset().mockResolvedValue(null)
    putMock.mockClear()
    deleteMock.mockClear()
  })

  it('refuses to edit someone else’s photo (403)', async () => {
    queryMock.mockResolvedValueOnce({ rows: [basePhoto] })
    const res = fakeRes()
    await photoEditRoutes.saveEdit(req({ settings: '{}' }, '8'), res)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(putMock).not.toHaveBeenCalled()
  })

  it('refuses the edit over the storage quota, without storing anything', async () => {
    queryMock.mockResolvedValueOnce({ rows: [basePhoto] })
    quotaMock.mockResolvedValue({ error: 'quota', reason: 'storage_quota_exceeded' })
    const res = fakeRes()
    await photoEditRoutes.saveEdit(req({ settings: '{}' }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(putMock).not.toHaveBeenCalled()
    expect(queryMock).toHaveBeenCalledTimes(1)
  })

  it('first edit: keeps the current file as the original and deletes nothing', async () => {
    queryMock.mockResolvedValueOnce({ rows: [basePhoto] }).mockResolvedValue({ rowCount: 1, rows: [] })
    const res = fakeRes()
    await photoEditRoutes.saveEdit(req({ settings: JSON.stringify({ version: 1, straighten: 3 }) }), res)

    expect(putMock).toHaveBeenCalledTimes(1)
    const newKey = putMock.mock.calls[0]![0] as string
    expect(newKey).toMatch(/^photos\/voyages\/japon\/.+\.webp$/)
    const update = queryMock.mock.calls[1]!
    expect(update[0]).toContain('UPDATE photos SET url')
    expect(JSON.parse(update[1][4])).toEqual(original)
    expect(update[1][2]).toBe(900)
    expect(update[1][3]).toBe(600)
    // Couverture de l'album : suit la nouvelle version.
    expect(queryMock.mock.calls[2]![0]).toContain('UPDATE voyages SET picture')
    expect(deleteMock).not.toHaveBeenCalled()
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ publicId: newKey, isEdited: true }))
  })

  it('re-edit: keeps the original and deletes the previous edited version', async () => {
    const edited = { ...basePhoto, url: 'https://pub-test.r2.dev/photos/voyages/japon/b.webp', publicId: 'photos/voyages/japon/b.webp', originalPhoto: JSON.stringify(original) }
    queryMock.mockResolvedValueOnce({ rows: [edited] }).mockResolvedValue({ rowCount: 1, rows: [] })
    const res = fakeRes()
    await photoEditRoutes.saveEdit(req({ settings: '{"version":1}' }), res)

    expect(JSON.parse(queryMock.mock.calls[1]![1][4])).toEqual(original)
    expect(deleteMock).toHaveBeenCalledWith('photos/voyages/japon/b.webp')
    expect(deleteMock).not.toHaveBeenCalledWith(original.key)
  })

  it('rejects invalid settings', async () => {
    queryMock.mockResolvedValueOnce({ rows: [basePhoto] })
    const res = fakeRes()
    await photoEditRoutes.saveEdit(req({ settings: '[1,2]' }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(putMock).not.toHaveBeenCalled()
  })

  it('concurrent change: removes the uploaded file and answers 409', async () => {
    queryMock.mockResolvedValueOnce({ rows: [basePhoto] }).mockResolvedValueOnce({ rowCount: 0, rows: [] })
    const res = fakeRes()
    await photoEditRoutes.saveEdit(req({ settings: '{}' }), res)
    expect(res.status).toHaveBeenCalledWith(409)
    expect(deleteMock).toHaveBeenCalledWith(putMock.mock.calls[0]![0])
  })

  it('revert: puts the original back and deletes the edited version', async () => {
    const edited = { ...basePhoto, url: 'https://pub-test.r2.dev/photos/voyages/japon/b.webp', publicId: 'photos/voyages/japon/b.webp', originalPhoto: JSON.stringify(original) }
    queryMock.mockResolvedValueOnce({ rows: [edited] }).mockResolvedValue({ rowCount: 1, rows: [] })
    const res = fakeRes()
    await photoEditRoutes.revertEdit(req({}, '7', false), res)

    expect(queryMock.mock.calls[1]![1].slice(0, 4)).toEqual([original.url, original.key, 1400, 933])
    expect(deleteMock).toHaveBeenCalledWith('photos/voyages/japon/b.webp')
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ publicId: original.key, isEdited: false }))
  })

  it('revert on a never-edited photo: 400', async () => {
    queryMock.mockResolvedValueOnce({ rows: [basePhoto] })
    const res = fakeRes()
    await photoEditRoutes.revertEdit(req({}, '7', false), res)
    expect(res.status).toHaveBeenCalledWith(400)
  })
})
