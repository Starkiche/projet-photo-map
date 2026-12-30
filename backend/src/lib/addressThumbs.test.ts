import sharp from 'sharp'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...a: unknown[]) => queryMock(...a) } }))
const getMock = vi.fn()
const putMock = vi.fn().mockResolvedValue(undefined)
const deleteMock = vi.fn().mockResolvedValue(undefined)
const deleteByUrlMock = vi.fn().mockResolvedValue(undefined)
vi.mock('./storage.js', () => ({
  getR2Object: (...a: unknown[]) => getMock(...a),
  putR2Object: (...a: unknown[]) => putMock(...a),
  deleteR2Object: (...a: unknown[]) => deleteMock(...a),
  deleteR2ObjectByUrl: (...a: unknown[]) => deleteByUrlMock(...a)
}))

process.env.R2_PUBLIC_URL = 'https://pub.example'
const { deleteAddressPic, generateAddressThumb, missingAddressThumbs, readyAddressThumbs } = await import('./addressThumbs.js')

const A = 'https://pub.example/photos/adresses/7/a.webp'
const B = 'https://pub.example/photos/adresses/7/b.webp'
const THUMB_A = 'https://pub.example/photos/adresses/7/thumb-a.webp'
const row = { id: 7, mainPicSrc: A, additionalPicsSrc: JSON.stringify([B, 'https://ailleurs.example/c.jpg']) }

describe('address thumbnails', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lists our photos not processed yet (external images and noted failures skipped)', () => {
    expect(missingAddressThumbs(row)).toEqual([A, B])
    expect(missingAddressThumbs({ ...row, pic_thumbs: { [A]: THUMB_A, [B]: null } })).toEqual([])
  })

  it('serves only ready thumbnails of current photos', () => {
    expect(readyAddressThumbs({ ...row, pic_thumbs: { [A]: THUMB_A, [B]: null, old: 'thumb-old' } })).toEqual({ [A]: THUMB_A })
    expect(readyAddressThumbs(row)).toBeUndefined()
  })

  it('stores a 640 px wide webp next to the photo', async () => {
    getMock.mockResolvedValue(await sharp({ create: { width: 1400, height: 1050, channels: 3, background: '#3a7' } }).webp().toBuffer())
    queryMock.mockResolvedValue({ rowCount: 1 })
    await generateAddressThumb(7, A)
    const [key, body] = putMock.mock.calls[0] as [string, Buffer]
    expect(key).toBe('photos/adresses/7/thumb-a.webp')
    const meta = await sharp(body).metadata()
    expect([meta.width, meta.height]).toEqual([640, 480])
    expect(queryMock.mock.calls[0]![1]).toEqual([A, THUMB_A, 7])
    expect(deleteMock).not.toHaveBeenCalled()
  })

  it('photo removed meanwhile: the thumbnail is discarded', async () => {
    getMock.mockResolvedValue(await sharp({ create: { width: 800, height: 600, channels: 3, background: '#000' } }).png().toBuffer())
    queryMock.mockResolvedValue({ rowCount: 0 })
    await generateAddressThumb(7, A)
    expect(deleteMock).toHaveBeenCalledWith('photos/adresses/7/thumb-a.webp')
  })

  it('missing file: noted as processed; storage unreachable: nothing recorded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    queryMock.mockResolvedValue({ rowCount: 1 })
    getMock.mockRejectedValueOnce(Object.assign(new Error('absent'), { name: 'NoSuchKey' }))
    await generateAddressThumb(7, A)
    expect(queryMock.mock.calls[0]![1]).toEqual([A, null, 7])
    queryMock.mockClear()
    getMock.mockRejectedValueOnce(new Error('timeout'))
    await expect(generateAddressThumb(7, A)).rejects.toThrow('timeout')
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('deletes a photo together with its thumbnail', async () => {
    await deleteAddressPic(A)
    expect(deleteByUrlMock).toHaveBeenCalledWith(A)
    expect(deleteMock).toHaveBeenCalledWith('photos/adresses/7/thumb-a.webp')
  })
})
