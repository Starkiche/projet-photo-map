import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args), connect: vi.fn() } }))
vi.mock('fs', () => ({ default: { existsSync: () => false, rmSync: vi.fn() } }))
vi.mock('@aws-sdk/client-s3', () => {
  class Command { constructor(public input: unknown) {} }
  return { S3Client: class { send = vi.fn() }, CopyObjectCommand: class extends Command {}, DeleteObjectCommand: class extends Command {}, PutObjectCommand: class extends Command {} }
})
vi.mock('../lib/storage.js', () => ({ getUserPhotosUsageMb: vi.fn().mockResolvedValue(0), USER_STORAGE_QUOTA_MB: 10240 }))

const { voyagesRoutes } = await import('./voyages.js')

const res = () => ({ json: vi.fn(), status: vi.fn().mockReturnThis() }) as unknown as Response & { json: ReturnType<typeof vi.fn>; status: ReturnType<typeof vi.fn> }
const req = (userId: string, sort: unknown) => ({ userId, isAdmin: false, params: { id: '2' }, body: { sort } }) as unknown as AuthRequest

describe("tri des photos d'un album", () => {
  beforeEach(() => queryMock.mockReset())

  it('le créateur : enregistré pour tout le monde', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 2, user_id: 7 }] }).mockResolvedValue({ rows: [] })
    const r = res()
    await voyagesRoutes.setVoyagePhotoSort(req('7', 'date-asc'), r)
    expect(queryMock.mock.calls[1]).toEqual(['UPDATE voyages SET photo_sort = $1 WHERE id = $2', ['date-asc', 2]])
    expect(r.json).toHaveBeenCalledWith({ photoSort: 'date-asc' })
  })

  it("un visiteur : refusé ; un tri inconnu : refusé", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 2, user_id: 7 }] })
    const r = res()
    await voyagesRoutes.setVoyagePhotoSort(req('8', 'custom'), r)
    expect(r.status).toHaveBeenCalledWith(403)
    const r2 = res()
    await voyagesRoutes.setVoyagePhotoSort(req('7', 'random'), r2)
    expect(r2.status).toHaveBeenCalledWith(400)
  })
})
