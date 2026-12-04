import { beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.fn()
const canView = vi.fn()
const copyEntityPhotoOnR2 = vi.fn()

vi.mock('../db.js', () => ({ default: { query } }))
vi.mock('../lib/ownership.js', () => ({
  canMutate: vi.fn(),
  canView,
  currentUserId: vi.fn(),
  feedVisibilityScope: vi.fn(),
  resolveUserIdByUsername: vi.fn(),
  visibilityScope: vi.fn()
}))
vi.mock('../lib/storage.js', () => ({
  copyEntityPhotoOnR2,
  deleteR2Folder: vi.fn(),
  deleteR2ObjectByUrl: vi.fn(),
  uploadEntityPhotoToR2: vi.fn()
}))

const { copySourcePhotos } = await import('./addresses.js')

const sourceRow = {
  id: 7,
  typeOfAdress: '[]',
  pointsForts: '[]',
  additionalPicsSrc: JSON.stringify(['https://r2/photos/adresses/7/b.webp', 'https://r2/photos/adresses/7/c.webp']),
  mainPicSrc: 'https://r2/photos/adresses/7/a.webp'
}
const req = {} as never

describe('copySourcePhotos (« Ajouter à mes adresses »)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    query.mockResolvedValue({ rows: [sourceRow] })
    canView.mockResolvedValue(true)
    copyEntityPhotoOnR2.mockImplementation(async (url: string, folder: string) => `copie:${folder}:${url.split('/').pop()}`)
  })

  it('copie les photos gardées de la source, dans le dossier de la nouvelle adresse', async () => {
    const result = await copySourcePhotos(
      req,
      { addressId: 7, mainPicSrc: sourceRow.mainPicSrc, additionalPicsSrc: ['https://r2/photos/adresses/7/c.webp'] },
      'adresses/42'
    )
    expect(result).toEqual({ mainPicSrc: 'copie:adresses/42:a.webp', additionalPicsSrc: ['copie:adresses/42:c.webp'] })
  })

  it("ignore les photos qui n'appartiennent pas à l'adresse source", async () => {
    const result = await copySourcePhotos(
      req,
      { addressId: 7, mainPicSrc: 'https://r2/photos/voyages/x/privee.webp', additionalPicsSrc: ['https://r2/photos/autre.webp'] },
      'adresses/42'
    )
    expect(result).toEqual({ mainPicSrc: '', additionalPicsSrc: [] })
    expect(copyEntityPhotoOnR2).not.toHaveBeenCalled()
  })

  it('rien si le visiteur ne peut pas voir la source', async () => {
    canView.mockResolvedValue(false)
    const result = await copySourcePhotos(req, { addressId: 7, mainPicSrc: sourceRow.mainPicSrc }, 'adresses/42')
    expect(result).toEqual({ mainPicSrc: '', additionalPicsSrc: [] })
  })

  it('rien sans source, et une copie ratée est sautée', async () => {
    expect(await copySourcePhotos(req, undefined, 'adresses/42')).toEqual({ mainPicSrc: '', additionalPicsSrc: [] })
    copyEntityPhotoOnR2.mockRejectedValueOnce(new Error('R2 indisponible'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = await copySourcePhotos(
      req,
      { addressId: 7, mainPicSrc: sourceRow.mainPicSrc, additionalPicsSrc: ['https://r2/photos/adresses/7/b.webp'] },
      'adresses/42'
    )
    expect(result).toEqual({ mainPicSrc: '', additionalPicsSrc: ['copie:adresses/42:b.webp'] })
  })
})
