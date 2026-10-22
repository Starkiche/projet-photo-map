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
vi.mock('../lib/storage.js', () => ({ getUserPhotosUsageMb: vi.fn().mockResolvedValue(0), USER_STORAGE_QUOTA_MB: 10240 }))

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

const source = { id: 3, user_id: 7, folder: 'japon-abc123', title: 'Japon', picture: 'https://pub-test.r2.dev/b.webp' }
const photos = [
  { id: 20, url: 'https://pub-test.r2.dev/a.webp', publicId: 'photos/voyages/japon-abc123/a.webp', size: 1, isMain: false },
  { id: 21, url: 'https://pub-test.r2.dev/b.webp', publicId: 'photos/voyages/japon-abc123/b.webp', size: 1, isMain: true }
]
const req = (body: Record<string, unknown>, userId = '7') =>
  ({ userId, isAdmin: false, params: { id: '3' }, body }) as unknown as AuthRequest

describe('duplicateVoyage', () => {
  beforeEach(() => {
    queryMock.mockReset()
    clientQueryMock.mockReset()
    clientQueryMock.mockImplementation((sql: string) => Promise.resolve({ rows: sql.includes('RETURNING id') ? [{ id: 99 }] : [] }))
    sendMock.mockClear()
    connectMock.mockClear()
  })

  it('refuses an admin who does not own the album (403)', async () => {
    queryMock.mockResolvedValueOnce({ rows: [source] })
    const res = fakeRes()
    await voyagesRoutes.duplicateVoyage({ ...req({}, '2'), isAdmin: true } as AuthRequest, res)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(connectMock).not.toHaveBeenCalled()
  })

  it('creates "<title> - copie" with a copy of every photo file and the copied cover', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [source] }) // album d'origine
      .mockResolvedValueOnce({ rows: [...photos] }) // ses photos
      .mockResolvedValueOnce({ rows: [] }) // dossier libre (generateAlbumFolder)
      .mockResolvedValueOnce({ rows: [{ id: 99, folder: 'x', title: 'Japon - copie', countries: '[]', locations: '[]', tags: '[]', notes: null }] })
    const res = fakeRes()

    await voyagesRoutes.duplicateVoyage(req({}), res)

    const insertVoyage = clientQueryMock.mock.calls.find(([sql]) => String(sql).startsWith('INSERT INTO voyages'))
    const [newFolder, title] = insertVoyage![1] as [string, string]
    expect(title).toBe('Japon - copie')
    expect(newFolder).toMatch(/^japon-copie-/)
    expect(sendMock).toHaveBeenCalledTimes(2)
    const keys = sendMock.mock.calls.map(([cmd]) => (cmd as { input: { Key: string } }).input.Key)
    keys.forEach((k) => expect(k.startsWith(`photos/voyages/${newFolder}/`)).toBe(true))
    expect(clientQueryMock.mock.calls.filter(([sql]) => String(sql).includes('INSERT INTO photos'))).toHaveLength(2)
    // Couverture = copie de la photo b (couverture de l'original).
    const coverCall = clientQueryMock.mock.calls.find(([sql]) => String(sql).startsWith('UPDATE voyages SET picture'))
    const photoBCopy = clientQueryMock.mock.calls.filter(([sql]) => String(sql).includes('INSERT INTO photos'))[1]![1] as string[]
    expect(coverCall![1]).toEqual([photoBCopy[1], 99])
    expect(res.status).toHaveBeenCalledWith(201)
  })

  it('uses the chosen title', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [source] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 99, folder: 'x', title: 'Tokyo', countries: '[]', locations: '[]', tags: '[]', notes: null }] })
    const res = fakeRes()
    await voyagesRoutes.duplicateVoyage(req({ title: '  Tokyo  ' }), res)
    const insertVoyage = clientQueryMock.mock.calls.find(([sql]) => String(sql).startsWith('INSERT INTO voyages'))
    expect((insertVoyage![1] as string[])[1]).toBe('Tokyo')
  })
})
