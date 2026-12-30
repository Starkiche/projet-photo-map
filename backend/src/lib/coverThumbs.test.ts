import sharp from 'sharp'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
const getMock = vi.fn()
const putMock = vi.fn().mockResolvedValue(undefined)
const deleteByUrlMock = vi.fn().mockResolvedValue(undefined)
vi.mock('./storage.js', () => ({
  getR2Object: (...a: unknown[]) => getMock(...a),
  putR2Object: (...a: unknown[]) => putMock(...a),
  deleteR2ObjectByUrl: (...a: unknown[]) => deleteByUrlMock(...a)
}))

process.env.R2_PUBLIC_URL = 'https://pub.example'
const { generateCoverThumb, needsCoverThumb, queueCoverThumbs } = await import('./coverThumbs.js')

describe('cover thumbnails', () => {
  beforeEach(() => vi.clearAllMocks())

  it('needs a thumbnail only when missing or outdated', () => {
    expect(needsCoverThumb({ id: 1, folder: 'f', picture: 'https://pub.example/a.webp', cover_thumb_src: null })).toBe(true)
    expect(needsCoverThumb({ id: 1, folder: 'f', picture: 'https://pub.example/a.webp', cover_thumb_src: 'https://pub.example/a.webp' })).toBe(false)
    expect(needsCoverThumb({ id: 1, folder: 'f', picture: '' })).toBe(false)
  })

  it('stores a 720 px webp in the album folder and replaces the old one', async () => {
    getMock.mockResolvedValue(await sharp({ create: { width: 1600, height: 1000, channels: 3, background: '#3a7' } }).jpeg().toBuffer())
    queryMock.mockResolvedValue({ rowCount: 1 })
    await generateCoverThumb({
      id: 4,
      folder: 'italie-2027',
      picture: 'https://pub.example/photos/voyages/italie-2027/a.webp',
      cover_thumb: 'https://pub.example/photos/voyages/italie-2027/cover-old.webp'
    })
    expect(getMock).toHaveBeenCalledWith('photos/voyages/italie-2027/a.webp')
    const [key, body] = putMock.mock.calls[0] as [string, Buffer]
    expect(key).toMatch(/^photos\/voyages\/italie-2027\/cover-.+\.webp$/)
    expect((await sharp(body).metadata()).width).toBe(720)
    expect(queryMock.mock.calls[0]![1]).toEqual([`https://pub.example/${key}`, 'https://pub.example/photos/voyages/italie-2027/a.webp', 4])
    expect(deleteByUrlMock).toHaveBeenCalledWith('https://pub.example/photos/voyages/italie-2027/cover-old.webp')
  })

  it('retries a failed cover once, never one that already has its thumbnail', async () => {
    getMock.mockResolvedValue(await sharp({ create: { width: 800, height: 600, channels: 3, background: '#000' } }).png().toBuffer())
    queryMock.mockResolvedValue({ rowCount: 1 })
    const picture = 'https://pub.example/photos/voyages/f/failed.webp'
    const failed = { id: 7, folder: 'f', picture, cover_thumb: null, cover_thumb_src: picture }
    queueCoverThumbs([failed, { ...failed, id: 8, cover_thumb: 'https://pub.example/photos/voyages/f/cover-ok.webp' }])
    await vi.waitFor(() => expect(queryMock).toHaveBeenCalledTimes(1))
    expect(queryMock.mock.calls[0]![1]![2]).toBe(7)
    await new Promise((resolve) => setTimeout(resolve, 20))
    queueCoverThumbs([failed])
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(getMock).toHaveBeenCalledTimes(1)
  })

  it('cover changed meanwhile: the new thumbnail is discarded', async () => {
    getMock.mockResolvedValue(await sharp({ create: { width: 800, height: 600, channels: 3, background: '#000' } }).png().toBuffer())
    queryMock.mockResolvedValue({ rowCount: 0 })
    await generateCoverThumb({ id: 4, folder: 'f', picture: 'https://pub.example/photos/voyages/f/a.webp' })
    expect(deleteByUrlMock).toHaveBeenCalledWith(expect.stringMatching(/cover-.+\.webp$/))
  })
})
