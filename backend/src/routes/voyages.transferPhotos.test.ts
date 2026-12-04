import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
const clientQueryMock = vi.fn()
const connectMock = vi.fn().mockResolvedValue({ query: (...args: unknown[]) => clientQueryMock(...args), release: vi.fn() })
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args), connect: () => connectMock() } }))
vi.mock('fs', () => ({ default: { existsSync: () => false, rmSync: vi.fn() } }))

const sendMock = vi.fn().mockResolvedValue({})
vi.mock('@aws-sdk/client-s3', () => {
  class Command { constructor(public input: unknown) {} }
  return {
    S3Client: class { send = (...args: unknown[]) => sendMock(...args) },
    CopyObjectCommand: class extends Command {},
    DeleteObjectCommand: class extends Command {},
    PutObjectCommand: class extends Command {}
  }
})
const copyObjectMock = vi.fn().mockResolvedValue(undefined)
vi.mock('../lib/storage.js', () => ({
  getUserPhotosUsageMb: vi.fn().mockResolvedValue(0),
  USER_STORAGE_QUOTA_MB: 10240,
  copyR2Object: (...args: unknown[]) => copyObjectMock(...args)
}))

// Offre du compte : limites gratuites (sans requête en base).
vi.mock('../lib/plans.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/plans.js')>()
  return { ...actual, getPlanLimits: vi.fn().mockResolvedValue(actual.PLAN_LIMITS.free) }
})

process.env.R2_PUBLIC_URL = 'https://pub-test.r2.dev'
process.env.R2_BUCKET_NAME = 'bucket'

const { voyagesRoutes } = await import('./voyages.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}

const source = { id: 1, user_id: 7, folder: 'src', title: 'Source', picture: 'https://pub-test.r2.dev/a.webp', visibility: 'public' }
const target = { id: 2, user_id: 7, folder: 'dst', title: 'Japon', picture: 'cover.webp', visibility: 'private' }
const photo = { id: 50, photo_id: 3, user_id: 7, url: 'https://pub-test.r2.dev/a.webp', publicId: 'photos/voyages/src/a.webp', size: 2, isMain: true }

const req = (body: Record<string, unknown>, userId = '7') =>
  ({ userId, isAdmin: false, params: { folder: 'src' }, body }) as unknown as AuthRequest

// SELECT source, SELECT target, SELECT photos, stats de l'album cible.
function mockLookups(targetRow: object = target, count = '10') {
  queryMock
    .mockResolvedValueOnce({ rows: [source] })
    .mockResolvedValueOnce({ rows: [targetRow] })
    .mockResolvedValueOnce({ rows: [photo] })
    .mockResolvedValueOnce({ rows: [{ count, totalsize: '20' }] })
}

describe('transferPhotos', () => {
  beforeEach(() => {
    queryMock.mockReset()
    clientQueryMock.mockReset()
    clientQueryMock.mockImplementation((sql: string) =>
      Promise.resolve({
        rows: sql.includes('MAX(photo_id)')
          ? [{ maxid: 9, maxorder: 4 }]
          : sql.includes('FROM voyages WHERE folder')
            ? [{ id: 1, picture: source.picture, visibility: 'public', is_shared: false }]
            : sql.includes('SELECT id, url, "full", visibility FROM photos')
              ? [{ id: 51, url: 'b.webp', full: null, visibility: 'public' }]
              : []
      })
    )
    sendMock.mockClear()
  })

  it('rejects when the target album belongs to someone else (403)', async () => {
    queryMock.mockResolvedValueOnce({ rows: [source] }).mockResolvedValueOnce({ rows: [{ ...target, user_id: 8 }] })
    const res = fakeRes()
    await voyagesRoutes.transferPhotos(req({ mode: 'move', targetVoyageId: 2, photoIds: [3] }), res)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(connectMock).not.toHaveBeenCalled()
  })

  it('rejects when the target album would exceed 300 photos', async () => {
    mockLookups(target, '300')
    const res = fakeRes()
    await voyagesRoutes.transferPhotos(req({ mode: 'move', targetVoyageId: 2, photoIds: [3] }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(clientQueryMock).not.toHaveBeenCalled()
  })

  it('move: re-homes the row (unfeatured for a private target) and replaces the source cover', async () => {
    mockLookups()
    const res = fakeRes()
    await voyagesRoutes.transferPhotos(req({ mode: 'move', targetVoyageId: 2, photoIds: [3] }), res)

    const update = clientQueryMock.mock.calls.find(([sql]) => String(sql).startsWith('UPDATE photos SET voyage_folder'))
    expect(update?.[0]).toContain(`CASE WHEN $7 <> 'public' THEN FALSE`)
    expect(update?.[1]).toEqual(['dst', 10, 5, 'private', 7, 50, 'private'])
    expect(clientQueryMock).toHaveBeenCalledWith('UPDATE voyages SET picture = $1 WHERE id = $2', ['b.webp', 1])
    expect(sendMock).not.toHaveBeenCalled() // aucun fichier copié ni supprimé
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true, mode: 'move', count: 1 }))
  })

  it('copy: duplicates the R2 object and inserts a new row pointing to it', async () => {
    mockLookups()
    const res = fakeRes()
    await voyagesRoutes.transferPhotos(req({ mode: 'copy', targetVoyageId: 2, photoIds: [3] }), res)

    expect(sendMock).toHaveBeenCalledTimes(1)
    const input = (sendMock.mock.calls[0]![0] as { input: { Key: string; CopySource: string } }).input
    expect(input.CopySource).toBe('bucket/photos/voyages/src/a.webp')
    expect(input.Key).toMatch(/^photos\/voyages\/dst\/.+\.webp$/)
    const insert = clientQueryMock.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO photos'))
    expect(insert?.[1]).toEqual(['dst', 10, `https://pub-test.r2.dev/${input.Key}`, input.Key, 7, 5, 50, null, null, 'private', null, null])
    // La couverture de l'album d'origine ne change pas pour une copie.
    expect(clientQueryMock).not.toHaveBeenCalledWith('UPDATE voyages SET picture = $1 WHERE id = $2', expect.anything())
  })

  it('copy: a video gets its own copy of the MP4 file too', async () => {
    const video = { ...photo, type: 'video', videoKey: 'photos/voyages/src/v.mp4', videoUrl: 'https://pub-test.r2.dev/photos/voyages/src/v.mp4' }
    queryMock
      .mockResolvedValueOnce({ rows: [source] })
      .mockResolvedValueOnce({ rows: [target] })
      .mockResolvedValueOnce({ rows: [video] })
      .mockResolvedValueOnce({ rows: [{ count: '10', totalsize: '20' }] })
    const res = fakeRes()
    await voyagesRoutes.transferPhotos(req({ mode: 'copy', targetVoyageId: 2, photoIds: [3] }), res)

    expect(sendMock).toHaveBeenCalledTimes(2)
    const videoCopy = (sendMock.mock.calls[1]![0] as { input: { Key: string; CopySource: string } }).input
    expect(videoCopy.CopySource).toBe('bucket/photos/voyages/src/v.mp4')
    expect(videoCopy.Key).toMatch(/^photos\/voyages\/dst\/.+\.mp4$/)
    const insert = clientQueryMock.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO photos'))
    expect(insert?.[1]?.slice(-5, -3)).toEqual([`https://pub-test.r2.dev/${videoCopy.Key}`, videoCopy.Key])
  })

  it('copy: the original file and the full-size edited version are copied too', async () => {
    const withSource = { ...photo, source_key: 'photos/voyages/src/originals/a.heic', edited_key: 'photos/voyages/src/originals/e.jpg' }
    queryMock
      .mockResolvedValueOnce({ rows: [source] })
      .mockResolvedValueOnce({ rows: [target] })
      .mockResolvedValueOnce({ rows: [withSource] })
      .mockResolvedValueOnce({ rows: [{ count: '10', totalsize: '20' }] })
    const res = fakeRes()
    await voyagesRoutes.transferPhotos(req({ mode: 'copy', targetVoyageId: 2, photoIds: [3] }), res)

    expect(copyObjectMock).toHaveBeenCalledTimes(2)
    const [sourceFrom, sourceKey] = copyObjectMock.mock.calls[0] as [string, string]
    const [editedFrom, editedKey] = copyObjectMock.mock.calls[1] as [string, string]
    expect(sourceFrom).toBe('photos/voyages/src/originals/a.heic')
    expect(sourceKey).toMatch(/^photos\/voyages\/dst\/originals\/.+\.heic$/)
    expect(editedFrom).toBe('photos/voyages/src/originals/e.jpg')
    expect(editedKey).toMatch(/^photos\/voyages\/dst\/originals\/.+\.jpg$/)
    const insert = clientQueryMock.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO photos'))
    expect(insert?.[1]?.slice(-2)).toEqual([sourceKey, editedKey])
  })
})
