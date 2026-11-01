import type { IPhoto } from '@/interfaces/IPhoto'
import { describe, expect, it } from 'vitest'
import { groupPhotosByFolder, photoFolderOf } from './photoFolder'

const photo = (id: number, publicId: string, albumFolder?: string) =>
  ({ id, publicId, ...(albumFolder && { albumFolder }) }) as IPhoto

describe('photo folder', () => {
  it('prefers the album sent by the server (moved photos keep their old file path)', () => {
    expect(photoFolderOf(photo(1, 'photos/voyages/rome/a.webp'))).toBe('rome')
    expect(photoFolderOf(photo(1, 'photos/voyages/rome/a.webp', 'naples'))).toBe('naples')
  })

  it('groups photos by album, or all in the given album', () => {
    const photos = [
      photo(1, 'photos/voyages/rome/a.webp'),
      photo(2, 'photos/voyages/naples/b.webp'),
      photo(3, 'photos/voyages/rome/c.webp', 'rome')
    ]
    const groups = groupPhotosByFolder(photos)
    expect([...groups.keys()]).toEqual(['rome', 'naples'])
    expect(groups.get('rome')!.map((p) => p.id)).toEqual([1, 3])
    expect([...groupPhotosByFolder(photos, 'venise').keys()]).toEqual(['venise'])
  })
})
