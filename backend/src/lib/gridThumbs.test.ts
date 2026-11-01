import sharp from 'sharp'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
const getMock = vi.fn()
const putMock = vi.fn().mockResolvedValue(undefined)
const deleteMock = vi.fn().mockResolvedValue(undefined)
vi.mock('./storage.js', () => ({
  getR2Object: (...a: unknown[]) => getMock(...a),
  putR2Object: (...a: unknown[]) => putMock(...a),
  deleteR2Object: (...a: unknown[]) => deleteMock(...a)
}))

process.env.R2_PUBLIC_URL = 'https://pub.example'
const { generateGridThumb, gridThumbUrlOf, needsGridThumb } = await import('./gridThumbs.js')

const URL_A = 'https://pub.example/photos/voyages/italie-2027/a.webp'

describe('grid thumbnails', () => {
  beforeEach(() => vi.clearAllMocks())

  it('needs a thumbnail only when missing or outdated', () => {
    expect(needsGridThumb({ id: 1, voyage_folder: 'f', url: URL_A, grid_thumb_src: null })).toBe(true)
    expect(needsGridThumb({ id: 1, voyage_folder: 'f', url: URL_A, grid_thumb_src: URL_A })).toBe(false)
    expect(needsGridThumb({ id: 1, voyage_folder: 'f', url: URL_A, grid_thumb_src: 'https://pub.example/old.webp' })).toBe(true)
    expect(needsGridThumb({ id: 1, voyage_folder: 'f', url: '' })).toBe(false)
  })

  it('serves the thumbnail only while it matches the current photo', () => {
    expect(gridThumbUrlOf({ id: 1, voyage_folder: 'f', url: URL_A, grid_thumb_key: 'photos/g.webp', grid_thumb_src: URL_A })).toBe('https://pub.example/photos/g.webp')
    expect(gridThumbUrlOf({ id: 1, voyage_folder: 'f', url: URL_A, grid_thumb_key: 'photos/g.webp', grid_thumb_src: 'https://pub.example/old.webp' })).toBeNull()
    expect(gridThumbUrlOf({ id: 1, voyage_folder: 'f', url: URL_A, grid_thumb_key: null, grid_thumb_src: URL_A })).toBeNull()
  })

  it('stores a 400 px square webp in the album folder and replaces the old one', async () => {
    getMock.mockResolvedValue(await sharp({ create: { width: 1400, height: 900, channels: 3, background: '#3a7' } }).jpeg().toBuffer())
    queryMock.mockResolvedValue({ rowCount: 1 })
    await generateGridThumb({ id: 4, voyage_folder: 'italie-2027', url: URL_A, grid_thumb_key: 'photos/voyages/italie-2027/grid-old.webp' })
    expect(getMock).toHaveBeenCalledWith('photos/voyages/italie-2027/a.webp')
    const [key, body] = putMock.mock.calls[0] as [string, Buffer]
    expect(key).toMatch(/^photos\/voyages\/italie-2027\/grid-.+\.webp$/)
    const meta = await sharp(body).metadata()
    expect([meta.width, meta.height]).toEqual([400, 400])
    expect(queryMock.mock.calls[0]![1]).toEqual([key, URL_A, 4])
    expect(deleteMock).toHaveBeenCalledWith('photos/voyages/italie-2027/grid-old.webp')
  })

  it('photo changed meanwhile: the new thumbnail is discarded', async () => {
    getMock.mockResolvedValue(await sharp({ create: { width: 800, height: 600, channels: 3, background: '#000' } }).png().toBuffer())
    queryMock.mockResolvedValue({ rowCount: 0 })
    await generateGridThumb({ id: 4, voyage_folder: 'f', url: 'https://pub.example/photos/voyages/f/a.webp' })
    expect(deleteMock).toHaveBeenCalledWith(expect.stringMatching(/grid-.+\.webp$/))
  })

  it('unreadable photo: marked as done without thumbnail', async () => {
    getMock.mockRejectedValue(new Error('missing'))
    queryMock.mockResolvedValue({ rowCount: 1 })
    await generateGridThumb({ id: 4, voyage_folder: 'f', url: URL_A })
    expect(putMock).not.toHaveBeenCalled()
    expect(queryMock.mock.calls[0]![1]).toEqual([null, URL_A, 4])
  })
})
