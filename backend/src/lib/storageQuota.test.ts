import { beforeEach, describe, expect, it, vi } from 'vitest'

const usageMock = vi.fn()
const sizeMock = vi.fn()
vi.mock('./storage.js', () => ({
  getUserPhotosUsageMb: (...a: unknown[]) => usageMock(...a),
  r2ObjectSize: (...a: unknown[]) => sizeMock(...a)
}))
const planMock = vi.fn()
vi.mock('./plans.js', () => ({ getPlanLimits: (...a: unknown[]) => planMock(...a) }))

const { addressPicBytes, checkEditStorageQuota, checkUserStorageQuota, storedPhotoBytes } = await import('./storageQuota.js')
const MB = 1024 * 1024

describe('quota de stockage', () => {
  beforeEach(() => {
    usageMock.mockReset().mockResolvedValue(10 * 1024 - 5)
    planMock.mockReset().mockResolvedValue({ storageMb: 10 * 1024 })
    sizeMock.mockReset()
  })

  it('accepte jusqu’à la limite, refuse au-delà', async () => {
    expect(await checkUserStorageQuota(7, 5 * MB)).toBeNull()
    expect(await checkUserStorageQuota(7, 6 * MB)).toMatchObject({ reason: 'storage_quota_exceeded' })
  })

  it('suit l’offre du compte', async () => {
    planMock.mockResolvedValue({ storageMb: 50 * 1024 })
    expect(await checkUserStorageQuota(7, 6 * MB)).toBeNull()
  })

  it('retouche : ne compte que la place en plus', async () => {
    sizeMock.mockResolvedValue(4 * MB)
    expect(await checkEditStorageQuota(7, 8 * MB, ['ancienne', null])).toBeNull()
    expect(await checkEditStorageQuota(7, 10 * MB, ['ancienne'])).not.toBeNull()
  })

  it('retouche qui n’alourdit pas le compte : acceptée même au-dessus du quota', async () => {
    usageMock.mockResolvedValue(20 * 1024)
    sizeMock.mockResolvedValue(4 * MB)
    expect(await checkEditStorageQuota(7, 3 * MB, ['ancienne'])).toBeNull()
  })

  it('place d’une photo : mesurée (0 compris), sinon taille envoyée', () => {
    expect(storedPhotoBytes({ r2_bytes: '1234', size: 5 })).toBe(1234)
    expect(storedPhotoBytes({ r2_bytes: '0', size: 5 })).toBe(0)
    expect(storedPhotoBytes({ r2_bytes: null, size: 5 })).toBe(5 * MB)
  })

  it('photo d’adresse : réduite avant stockage, 1 Mo au plus', () => {
    expect(addressPicBytes(8 * MB)).toBe(MB)
    expect(addressPicBytes(1000)).toBe(1000)
    expect(addressPicBytes()).toBe(MB)
  })
})
