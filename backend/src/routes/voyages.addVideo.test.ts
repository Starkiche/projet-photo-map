import type { Response } from 'express'
import sharp from 'sharp'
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

const album = { id: 2, user_id: 7, folder: 'madere', title: 'Madère', visibility: 'public', is_shared: false }
// En-tête MP4 minimal : 4 octets de taille puis « ftyp ».
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(64)])
const poster = await sharp({ create: { width: 64, height: 36, channels: 3, background: '#336699' } }).jpeg().toBuffer()

const req = (body: Record<string, unknown>, video: Buffer = mp4, userId = '7') =>
  ({
    userId,
    isAdmin: false,
    params: { voyageId: '2' },
    body,
    files: {
      video: [{ buffer: video, size: video.length, originalname: 'IMG_0042.MOV', mimetype: 'video/mp4' }],
      poster: [{ buffer: poster, size: poster.length, originalname: 'apercu.jpg', mimetype: 'image/jpeg' }]
    }
  }) as unknown as AuthRequest

describe('addVideoToVoyage', () => {
  beforeEach(() => {
    queryMock.mockReset()
    clientQueryMock.mockReset()
    sendMock.mockClear()
  })

  it('rejects a file that is not an MP4', async () => {
    const res = fakeRes()
    await voyagesRoutes.addVideoToVoyage(req({ duration: '12' }, Buffer.from('not a video at all')), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('rejects a video longer than 60 seconds', async () => {
    const res = fakeRes()
    await voyagesRoutes.addVideoToVoyage(req({ duration: '75' }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it("rejects someone who can't add to the album", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ ...album, user_id: 9 }] }).mockResolvedValueOnce({ rows: [] })
    const res = fakeRes()
    await voyagesRoutes.addVideoToVoyage(req({ duration: '12' }), res)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('stores the poster and the MP4, then inserts a video row', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [album] }) // album
      .mockResolvedValueOnce({ rows: [{ count: '4' }] }) // nombre de photos
    clientQueryMock.mockImplementation((sql: string) =>
      Promise.resolve({
        rows: String(sql).includes('MAX(photo_id)')
          ? [{ maxid: 4, maxorder: 3 }]
          : String(sql).includes('INSERT INTO photos')
            ? [{ id: 99, photo_id: 5, type: 'video', url: 'poster', videoUrl: 'v', duration: 12.4, tags: [] }]
            : []
      })
    )
    const res = fakeRes()
    await voyagesRoutes.addVideoToVoyage(req({ duration: '12.4', width: '1280', height: '720', date: '2024-05-03', latitude: '32.7', longitude: '-16.9', cameraModel: 'SM-G780G' }), res)

    expect(res.status).toHaveBeenCalledWith(201)
    const keys = sendMock.mock.calls.map(([cmd]) => (cmd as { input: { Key: string; ContentType: string } }).input)
    expect(keys[0]!.Key).toMatch(/^photos\/voyages\/madere\/.+\.webp$/)
    expect(keys[1]).toMatchObject({ ContentType: 'video/mp4' })
    expect(keys[1]!.Key).toMatch(/^photos\/voyages\/madere\/.+\.mp4$/)
    const insert = clientQueryMock.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO photos'))!
    expect(insert[0]).toContain("'video'")
    const params = insert[1] as unknown[]
    expect(params.slice(0, 2)).toEqual(['madere', 5])
    expect(params.slice(4, 6)).toEqual([32.7, -16.9])
    expect(params.at(-1)).toBe('SM-G780G')
    expect(params.slice(-4, -1)).toEqual([`https://pub-test.r2.dev/${keys[1]!.Key}`, keys[1]!.Key, 12.4])
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ type: 'video', videoUrl: 'v', duration: 12.4 }))
  })
})
