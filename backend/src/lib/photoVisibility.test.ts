import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))

const {
  albumPhotoCeiling,
  albumVisibilityKey,
  allowedPhotoVisibilities,
  applyAlbumVisibilityToPhotos,
  applyPhotoVisibilityToAlbums,
  clampPhotoVisibility,
  canBeAlbumCover,
  canSeePhoto,
  isPhotoVisibility,
  photoLevelSql,
  profilePhotoScope,
  publicPhotoSql,
  refreshAlbumCover,
  uploadVisibility,
  visiblePhotoSql
} = await import('./photoVisibility.js')

const OWNER = 1
const FOLLOWER = 2
const STRANGER = 3
const MEMBER = 4

const ctx = (viewerId: number | null, opts: { insider?: boolean; follows?: number[] } = {}) => ({
  viewerId,
  isInsider: opts.insider ?? false,
  followedIds: new Set(opts.follows ?? [])
})

const photo = (visibility: string, user_id: number | null = OWNER) => ({ visibility, user_id })

describe('canSeePhoto — qui voit quoi', () => {
  it('public : tout le monde (qui voit l’album)', () => {
    expect(canSeePhoto(photo('public'), ctx(null))).toBe(true)
    expect(canSeePhoto(photo('public'), ctx(STRANGER))).toBe(true)
  })

  it('abonnés : l’auteur, ses abonnés et les initiés de l’album, jamais un inconnu ni un anonyme', () => {
    expect(canSeePhoto(photo('followers'), ctx(OWNER))).toBe(true)
    expect(canSeePhoto(photo('followers'), ctx(FOLLOWER, { follows: [OWNER] }))).toBe(true)
    expect(canSeePhoto(photo('followers'), ctx(MEMBER, { insider: true }))).toBe(true)
    expect(canSeePhoto(photo('followers'), ctx(STRANGER, { follows: [99] }))).toBe(false)
    expect(canSeePhoto(photo('followers'), ctx(null))).toBe(false)
  })

  it('privé : son auteur uniquement — ni abonné, ni membre, ni créateur de l’album partagé', () => {
    expect(canSeePhoto(photo('private'), ctx(OWNER))).toBe(true)
    expect(canSeePhoto(photo('private'), ctx(FOLLOWER, { follows: [OWNER] }))).toBe(false)
    expect(canSeePhoto(photo('private'), ctx(MEMBER, { insider: true }))).toBe(false)
    expect(canSeePhoto(photo('private'), ctx(null))).toBe(false)
  })

  it('valeur historique inconnue (friends…) traitée comme privée', () => {
    expect(canSeePhoto(photo('friends'), ctx(FOLLOWER, { follows: [OWNER], insider: true }))).toBe(false)
    expect(canSeePhoto(photo('friends'), ctx(OWNER))).toBe(true)
  })
})

describe('isPhotoVisibility', () => {
  it('n’accepte que public / followers / private', () => {
    expect(['public', 'followers', 'private'].every(isPhotoVisibility)).toBe(true)
    expect(isPhotoVisibility('friends')).toBe(false)
    expect(isPhotoVisibility(undefined)).toBe(false)
  })
})

describe('clauses SQL', () => {
  it('anonyme : photo publique seulement, album public seulement', () => {
    expect(photoLevelSql('p', 'v', null)).toBe(`(p.visibility = 'public')`)
    expect(visiblePhotoSql('p', 'v', null)).toContain(`v.visibility = 'public'`)
    expect(visiblePhotoSql('p', 'v', null)).not.toContain('follows')
  })

  it('vue communautaire : photo publique ET album public', () => {
    expect(publicPhotoSql('p', 'v')).toBe(`(p.visibility = 'public' AND v.visibility = 'public')`)
  })

  it('connecté : la photo privée n’est ouverte qu’à son auteur (aucune autre branche ne la laisse passer)', () => {
    const sql = photoLevelSql('p', 'v', '$2')
    expect(sql).toContain('p.user_id = $2')
    expect(sql).toContain(`p.visibility = 'followers' AND`)
    expect(sql).not.toContain(`'private'`)
  })

  it('profil : le propriétaire voit tout, les autres passent par album + photo', () => {
    expect(profilePhotoScope(OWNER, OWNER)).toEqual({ where: 'p.user_id = $1', params: [OWNER] })
    const visitor = profilePhotoScope(OWNER, STRANGER)
    expect(visitor.params).toEqual([OWNER, STRANGER])
    expect(visitor.where).toContain(visiblePhotoSql('p', 'v', '$2'))
    const anonymous = profilePhotoScope(OWNER, null)
    expect(anonymous.params).toEqual([OWNER])
    expect(anonymous.where).toContain(visiblePhotoSql('p', 'v', null))
  })
})

describe('applyPhotoVisibilityToAlbums — compteur et couverture des albums listés', () => {
  beforeEach(() => queryMock.mockReset())
  const req = (userId?: number) => ({ userId: userId === undefined ? undefined : String(userId) }) as unknown as AuthRequest

  it('propriétaire : rien n’est recalculé', async () => {
    const albums = [{ id: 1, folder: 'a', user_id: OWNER, picture: 'cover', photo_count: '5' }]
    await applyPhotoVisibilityToAlbums(albums, req(OWNER))
    expect(queryMock).not.toHaveBeenCalled()
    expect(albums[0]!.photo_count).toBe('5')
  })

  it('aucune photo restreinte dans ces albums : rien ne change', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] })
    const albums = [{ id: 1, folder: 'a', user_id: OWNER, picture: 'cover', photo_count: '5' }]
    await applyPhotoVisibilityToAlbums(albums, req(STRANGER))
    expect(queryMock).toHaveBeenCalledTimes(1)
    expect(albums[0]).toMatchObject({ picture: 'cover', photo_count: '5' })
  })

  it('photos masquées : compteur réduit, couverture privée remplacée par la 1re photo visible', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ voyage_folder: 'a' }] }) // albums avec photos restreintes
      .mockResolvedValueOnce({ rows: [{ folder: 'a', count: '3' }] }) // photos visibles
      .mockResolvedValueOnce({ rows: [] }) // la couverture n'est pas visible
      .mockResolvedValueOnce({ rows: [{ folder: 'a', url: 'visible-1' }] }) // 1re photo visible
      .mockResolvedValueOnce({ rows: [{ '?column?': 1 }] }) // la couverture est bien une photo de l'album
    const albums = [
      { id: 1, folder: 'a', user_id: OWNER, picture: 'private-cover', photo_count: '5', cover_thumb: 't', cover_thumb_src: 'private-cover' }
    ]
    await applyPhotoVisibilityToAlbums(albums, req(STRANGER))
    expect(albums[0]).toMatchObject({ photo_count: 3, picture: 'visible-1', cover_thumb: null, cover_thumb_src: null })
  })

  it('anonyme : requêtes sans paramètre visiteur', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ voyage_folder: 'a' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ folder: 'a', url: 'cover' }] })
      .mockResolvedValueOnce({ rows: [] })
    const albums = [{ id: 1, folder: 'a', user_id: OWNER, picture: 'cover', photo_count: '2' }]
    await applyPhotoVisibilityToAlbums(albums, req())
    const [sql, params] = queryMock.mock.calls[1]!
    expect(params).toEqual([['a']])
    expect(sql).toContain(`(p.visibility = 'public')`)
    expect(albums[0]).toMatchObject({ photo_count: 0, picture: 'cover' })
  })
})

describe("l'album contraint la visibilité de ses photos", () => {
  beforeEach(() => queryMock.mockReset())

  it('choix possibles : public → 3, abonnés → abonnés / privé, privé → privé seulement', () => {
    expect(allowedPhotoVisibilities('public')).toEqual(['public', 'followers', 'private'])
    expect(allowedPhotoVisibilities('followers')).toEqual(['followers', 'private'])
    expect(allowedPhotoVisibilities('private')).toEqual(['private'])
    expect(allowedPhotoVisibilities('friends')).toEqual(['private'])
  })

  it('nouvelle photo / photo transférée : ramenée au plafond de l’album', () => {
    expect(albumPhotoCeiling('public')).toBe('public')
    expect(albumPhotoCeiling('followers')).toBe('followers')
    expect(albumPhotoCeiling('private')).toBe('private')
    expect(clampPhotoVisibility('public', 'followers')).toBe('followers')
    expect(clampPhotoVisibility('private', 'followers')).toBe('private')
    expect(clampPhotoVisibility('followers', 'public')).toBe('followers')
    expect(clampPhotoVisibility('public', 'private')).toBe('private')
  })

  it('album fermé (public → abonnés) : seulement l’alignement des photos trop ouvertes', async () => {
    queryMock.mockResolvedValue({ rows: [] })
    await applyAlbumVisibilityToPhotos('japon', 'public', 'followers', true)
    expect(queryMock).toHaveBeenCalledTimes(1)
    const [sql, params] = queryMock.mock.calls[0]!
    expect(sql).toContain("WHEN $1 = 'followers' THEN (CASE WHEN visibility = 'public' THEN 'followers'")
    expect(params).toEqual(['followers', 'japon'])
  })

  it('album ouvert sans demande : les photos gardent leur visibilité', async () => {
    queryMock.mockResolvedValue({ rows: [] })
    await applyAlbumVisibilityToPhotos('japon', 'followers', 'public', false)
    expect(queryMock).toHaveBeenCalledTimes(1)
    expect(queryMock.mock.calls[0]![1]).toEqual(['public', 'japon'])
  })

  it('album ouvert avec demande : les photos de l’ancien palier prennent le nouveau', async () => {
    queryMock.mockResolvedValue({ rows: [] })
    await applyAlbumVisibilityToPhotos('japon', 'followers', 'public', true)
    expect(queryMock.mock.calls[0]).toEqual([
      'UPDATE photos SET visibility = $1 WHERE voyage_folder = $2 AND visibility = $3',
      ['public', 'japon', 'followers']
    ])
    queryMock.mockClear()
    await applyAlbumVisibilityToPhotos('japon', 'private', 'followers', true)
    const [sql, params] = queryMock.mock.calls[0]!
    expect(sql).toContain("visibility NOT IN ('public', 'followers')")
    expect(params).toEqual(['followers', 'japon'])
  })
})

describe('album partagé : photos toujours publiques', () => {
  it('nouvelle photo, transfert et choix possibles', () => {
    expect(albumVisibilityKey({ visibility: 'followers', is_shared: true })).toBe('shared')
    expect(albumVisibilityKey({ visibility: 'followers', is_shared: false })).toBe('followers')
    expect(albumPhotoCeiling('shared')).toBe('public')
    expect(clampPhotoVisibility('private', 'shared')).toBe('public')
    expect(allowedPhotoVisibilities('shared')).toEqual(['public'])
  })
})

describe('uploadVisibility', () => {
  it("garde la visibilité choisie quand l'album l'autorise", () => {
    expect(uploadVisibility('private', 'public')).toBe('private')
    expect(uploadVisibility('followers', 'public')).toBe('followers')
  })
  it("la ramène au plafond de l'album", () => {
    expect(uploadVisibility('public', 'private')).toBe('private')
    expect(uploadVisibility('public', 'followers')).toBe('followers')
    expect(uploadVisibility('private', 'shared')).toBe('public')
  })
  it("prend celle de l'album sans choix valide", () => {
    expect(uploadVisibility(undefined, 'followers')).toBe('followers')
    expect(uploadVisibility('n importe quoi', 'public')).toBe('public')
  })
})

describe('couverture : une photo aussi ouverte que son album', () => {
  it('album public : photo publique seulement', () => {
    expect(canBeAlbumCover('public', 'public')).toBe(true)
    expect(canBeAlbumCover('followers', 'public')).toBe(false)
    expect(canBeAlbumCover('private', 'public')).toBe(false)
  })
  it('album abonnés : pas de photo privée ; album privé : toutes', () => {
    expect(canBeAlbumCover('followers', 'followers')).toBe(true)
    expect(canBeAlbumCover('private', 'followers')).toBe(false)
    expect(canBeAlbumCover('private', 'private')).toBe(true)
    expect(canBeAlbumCover('friends', 'private')).toBe(true)
  })

  beforeEach(() => queryMock.mockReset())

  it('remplace une couverture « abonnés » d’un album public par la première photo publique', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 9, picture: '', visibility: 'public', is_shared: false }] })
      .mockResolvedValueOnce({
        rows: [
          { id: 1, url: 'a.webp', full: null, visibility: 'followers' },
          { id: 2, url: 'b.webp', full: null, visibility: 'public' }
        ]
      })
      .mockResolvedValue({ rows: [] })
    expect(await refreshAlbumCover('japon')).toBe('b.webp')
    expect(queryMock).toHaveBeenCalledWith('UPDATE voyages SET picture = $1 WHERE id = $2', ['b.webp', 9])
    expect(queryMock.mock.calls[3]![1]).toEqual([2, 'japon'])
  })

  it('garde la couverture actuelle si elle reste possible', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 9, picture: 'b.webp', visibility: 'public', is_shared: false }] })
      .mockResolvedValueOnce({
        rows: [
          { id: 1, url: 'a.webp', full: null, visibility: 'public' },
          { id: 2, url: 'b.webp', full: null, visibility: 'public' }
        ]
      })
      .mockResolvedValue({ rows: [] })
    expect(await refreshAlbumCover('japon')).toBe('b.webp')
    expect(queryMock).not.toHaveBeenCalledWith('UPDATE voyages SET picture = $1 WHERE id = $2', expect.anything())
  })

  it('album public sans photo publique : pas de couverture', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 9, picture: 'a.webp', visibility: 'public', is_shared: false }] })
      .mockResolvedValueOnce({ rows: [{ id: 1, url: 'a.webp', full: null, visibility: 'followers' }] })
      .mockResolvedValue({ rows: [] })
    expect(await refreshAlbumCover('japon')).toBe('')
    expect(queryMock).toHaveBeenCalledWith('UPDATE voyages SET picture = $1 WHERE id = $2', ['', 9])
  })
})
