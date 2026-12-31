import sharp from 'sharp'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
const putMock = vi.fn().mockResolvedValue(undefined)
const deleteMock = vi.fn().mockResolvedValue(undefined)
vi.mock('../lib/storage.js', () => ({
  putR2Object: (...a: unknown[]) => putMock(...a),
  deleteR2Object: (...a: unknown[]) => deleteMock(...a),
  getR2Object: vi.fn().mockResolvedValue(Buffer.from('mp4'))
}))

const quotaMock = vi.fn()
vi.mock('../lib/storageQuota.js', () => ({ checkEditStorageQuota: (...a: unknown[]) => quotaMock(...a) }))

process.env.R2_PUBLIC_URL = 'https://pub.example'
const { videoEditRoutes } = await import('./videoEdit.js')

const res = () => {
  const r = { status: vi.fn(), json: vi.fn(), send: vi.fn(), setHeader: vi.fn() }
  r.status.mockReturnValue(r)
  return r
}
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(32)])
const poster = await sharp({ create: { width: 64, height: 36, channels: 3, background: '#357' } }).jpeg().toBuffer()
const file = (buffer: Buffer) => ({ buffer, size: buffer.length, mimetype: 'application/octet-stream', originalname: 'x' })

const videoRow = (extra: Record<string, unknown> = {}) => ({
  id: 12,
  voyage_folder: 'madere',
  url: 'https://pub.example/photos/voyages/madere/poster.webp',
  publicId: 'photos/voyages/madere/poster.webp',
  videoUrl: 'https://pub.example/photos/voyages/madere/v.mp4',
  videoKey: 'photos/voyages/madere/v.mp4',
  largeurPX: 1280,
  longueurPX: 720,
  duration: 20,
  user_id: 7,
  originalPhoto: null,
  editSettings: null,
  type: 'video',
  ...extra
})

const saveReq = (userId = '7') =>
  ({
    userId,
    params: { id: '12' },
    body: { settings: JSON.stringify({ version: 1, trim: { start: 2, end: 8 }, muted: true }), width: '720', height: '720', duration: '6' },
    files: { video: [file(mp4)], poster: [file(poster)] }
  }) as never

describe('retouche vidéo', () => {
  beforeEach(() => {
    queryMock.mockReset()
    quotaMock.mockReset().mockResolvedValue(null)
    putMock.mockClear()
    deleteMock.mockClear()
  })

  it('quota de stockage atteint : retouche refusée, rien n’est envoyé sur R2', async () => {
    queryMock.mockResolvedValueOnce({ rows: [videoRow()] })
    quotaMock.mockResolvedValue({ error: 'quota', reason: 'storage_quota_exceeded' })
    const r = res()
    await videoEditRoutes.saveEdit(saveReq(), r as never)
    expect(r.status).toHaveBeenCalledWith(400)
    expect(putMock).not.toHaveBeenCalled()
    // L'aperçu remplacé est déduit de la place demandée, pas la vidéo (gardée comme original).
    expect(quotaMock).toHaveBeenCalledWith(7, expect.any(Number), [null, 'photos/voyages/madere/poster.webp'])
  })

  it("1re retouche : l'original est gardé, la nouvelle vidéo et son aperçu remplacent l'ancien aperçu", async () => {
    queryMock.mockResolvedValueOnce({ rows: [videoRow()] }).mockResolvedValueOnce({ rowCount: 1 }).mockResolvedValue({ rows: [] })
    const r = res()
    await videoEditRoutes.saveEdit(saveReq(), r as never)
    const update = queryMock.mock.calls[1]!
    const params = update[1] as unknown[]
    expect(JSON.parse(params[7] as string)).toEqual({ key: 'photos/voyages/madere/v.mp4', url: 'https://pub.example/photos/voyages/madere/v.mp4', width: 1280, height: 720, duration: 20 })
    expect(params.slice(4, 7)).toEqual([720, 720, 6])
    // L'original n'est pas supprimé, l'ancien aperçu si.
    expect(deleteMock).not.toHaveBeenCalledWith('photos/voyages/madere/v.mp4')
    expect(deleteMock).toHaveBeenCalledWith('photos/voyages/madere/poster.webp')
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ isEdited: true, duration: 6 }))
  })

  it("nouvelle retouche : la version retouchée précédente est supprimée, l'original reste", async () => {
    const original = { key: 'photos/voyages/madere/orig.mp4', url: 'https://pub.example/photos/voyages/madere/orig.mp4', width: 1280, height: 720, duration: 20 }
    queryMock.mockResolvedValueOnce({ rows: [videoRow({ originalPhoto: JSON.stringify(original) })] }).mockResolvedValueOnce({ rowCount: 1 }).mockResolvedValue({ rows: [] })
    await videoEditRoutes.saveEdit(saveReq(), res() as never)
    expect(deleteMock).toHaveBeenCalledWith('photos/voyages/madere/v.mp4')
    expect(deleteMock).not.toHaveBeenCalledWith('photos/voyages/madere/orig.mp4')
  })

  it("rétablir l'original : vidéo d'origine remise, version retouchée supprimée", async () => {
    const original = { key: 'photos/voyages/madere/orig.mp4', url: 'https://pub.example/photos/voyages/madere/orig.mp4', width: 1280, height: 720, duration: 20 }
    queryMock.mockResolvedValueOnce({ rows: [videoRow({ originalPhoto: JSON.stringify(original) })] }).mockResolvedValueOnce({ rowCount: 1 }).mockResolvedValue({ rows: [] })
    const r = res()
    await videoEditRoutes.revertEdit({ userId: '7', params: { id: '12' }, body: {}, files: { poster: [file(poster)] } } as never, r as never)
    const params = queryMock.mock.calls[1]![1] as unknown[]
    expect(params.slice(0, 2)).toEqual([original.url, original.key])
    expect(deleteMock).toHaveBeenCalledWith('photos/voyages/madere/v.mp4')
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ isEdited: false, duration: 20 }))
  })

  it("quelqu'un d'autre : refusé", async () => {
    queryMock.mockResolvedValueOnce({ rows: [videoRow()] })
    const r = res()
    await videoEditRoutes.saveEdit(saveReq('8'), r as never)
    expect(r.status).toHaveBeenCalledWith(403)
    expect(putMock).not.toHaveBeenCalled()
  })
})
