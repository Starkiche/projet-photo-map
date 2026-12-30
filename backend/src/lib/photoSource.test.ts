import { describe, expect, it, vi } from 'vitest'

vi.mock('./storage.js', () => ({ copyR2Object: vi.fn(), putR2Object: vi.fn(), signedR2GetUrl: vi.fn() }))

const { downloadableSource, sourceExtension, sourceKeysOf } = await import('./photoSource.js')

const row = {
  title: 'IMG_1234.HEIC',
  source_key: 'photos/voyages/japon/originals/a.heic',
  source_name: 'IMG_1234.HEIC',
  source_size: '4194304',
  edited_key: null
}

describe('photoSource', () => {
  it('offers the original file under its original name and size', () => {
    expect(downloadableSource(row)).toEqual({ key: row.source_key, fileName: 'IMG_1234.HEIC', size: 4194304 })
  })

  it('offers the full-size edited version first, as a JPEG', () => {
    expect(downloadableSource({ ...row, edited_key: 'photos/voyages/japon/originals/e.jpg' })).toEqual({
      key: 'photos/voyages/japon/originals/e.jpg',
      fileName: 'IMG_1234 (retouchée).jpg',
      size: null
    })
  })

  it('has nothing to offer for a photo uploaded before originals were kept', () => {
    expect(downloadableSource({ ...row, source_key: null, source_name: null, source_size: null })).toBeNull()
  })

  it('adds the stored extension when the name has none, and strips forbidden characters', () => {
    expect(downloadableSource({ ...row, source_name: 'Vacances: plage/soir' })?.fileName).toBe('Vacances_ plage_soir.heic')
  })

  it('takes the extension from the name, else from the type', () => {
    expect(sourceExtension('DSC01.JPG', 'image/jpeg')).toBe('jpg')
    expect(sourceExtension('photo', 'image/heic')).toBe('heic')
    expect(sourceExtension('photo', 'application/x-unknown')).toBe('bin')
  })

  it('lists the files to delete with the photo', () => {
    expect(sourceKeysOf({ source_key: 'a', edited_key: null })).toEqual(['a'])
    expect(sourceKeysOf({ source_key: 'a', edited_key: 'b' })).toEqual(['a', 'b'])
    expect(sourceKeysOf({ source_key: 'a', edited_key: null, grid_thumb_key: 'g', row_thumb_key: 'r' })).toEqual(['a', 'g', 'r'])
    expect(sourceKeysOf({})).toEqual([])
  })
})
